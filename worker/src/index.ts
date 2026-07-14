export interface Env {
  DB: D1Database
  ADMIN_TOKEN: string
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  })
}

async function writeLog(db: D1Database, type: string, detail: string) {
  await db.prepare('INSERT INTO logs (type, detail, created_at) VALUES (?, ?, ?)')
    .bind(type, detail.slice(0, 2000), Date.now())
    .run()
}

function isAdmin(request: Request, env: Env): boolean {
  const auth = request.headers.get('Authorization') || ''
  const token = auth.replace(/^Bearer\s+/i, '')
  return !!env.ADMIN_TOKEN && token === env.ADMIN_TOKEN
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    if (request.method === 'OPTIONS')
      return new Response(null, { status: 204, headers: CORS_HEADERS })

    // 健康检查
    if (url.pathname === '/api/health')
      return json({ ok: true, ts: Date.now() })

    // 提交意向
    if (url.pathname === '/api/intentions' && request.method === 'POST') {
      try {
        const body = await request.json() as {
          visitorId?: string
          name?: string
          contact?: string
          remark?: string
          jobs?: Array<{ id: string, title: string, salary?: string, dept?: string, location?: string }>
        }

        const name = (body.name || '').trim()
        const contact = (body.contact || '').trim()
        const jobs = Array.isArray(body.jobs) ? body.jobs : []

        if (!name || !contact || !jobs.length)
          return json({ error: '姓名、联系方式和岗位不能为空' }, 400)

        if (name.length > 32 || contact.length > 64 || (body.remark || '').length > 500)
          return json({ error: '输入内容过长' }, 400)

        const id = crypto.randomUUID()
        await env.DB.prepare(
          'INSERT INTO intentions (id, visitor_id, name, contact, remark, jobs_json, user_agent, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        ).bind(
          id,
          (body.visitorId || '').slice(0, 64),
          name,
          contact,
          (body.remark || '').trim(),
          JSON.stringify(jobs.slice(0, 20)),
          (request.headers.get('User-Agent') || '').slice(0, 300),
          Date.now(),
        ).run()

        await writeLog(env.DB, 'submit', `${name}(${contact}) 提交了 ${jobs.length} 个岗位意向`)

        return json({ ok: true, id })
      }
      catch (e) {
        await writeLog(env.DB, 'error', `submit failed: ${String(e)}`)
        return json({ error: '提交失败，请稍后重试' }, 500)
      }
    }

    // 管理端：意向列表
    if (url.pathname === '/api/admin/intentions' && request.method === 'GET') {
      if (!isAdmin(request, env))
        return json({ error: '未授权' }, 401)

      const limit = Math.min(Number(url.searchParams.get('limit')) || 100, 500)
      const { results } = await env.DB.prepare(
        'SELECT id, visitor_id, name, contact, remark, jobs_json, created_at FROM intentions ORDER BY created_at DESC LIMIT ?',
      ).bind(limit).all()

      await writeLog(env.DB, 'admin_view', '查看意向列表')
      return json({ ok: true, list: results })
    }

    // 管理端：统计
    if (url.pathname === '/api/admin/stats' && request.method === 'GET') {
      if (!isAdmin(request, env))
        return json({ error: '未授权' }, 401)

      const total = await env.DB.prepare('SELECT COUNT(*) AS c FROM intentions').first<{ c: number }>()
      const today = await env.DB.prepare('SELECT COUNT(*) AS c FROM intentions WHERE created_at > ?')
        .bind(Date.now() - 86400000).first<{ c: number }>()
      const logs = await env.DB.prepare(
        'SELECT type, detail, created_at FROM logs ORDER BY created_at DESC LIMIT 50',
      ).all()

      return json({ ok: true, total: total?.c ?? 0, last24h: today?.c ?? 0, logs: logs.results })
    }

    return json({ error: 'not found' }, 404)
  },
}
