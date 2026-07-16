export interface Env {
  DB: D1Database
  ADMIN_TOKEN: string
  IP_HASH_SALT?: string
}

const ALLOWED_ORIGINS = [
  'https://job-h5.pages.dev',
  'http://localhost:3000',
  'http://localhost:4173',
]

const MAX_BODY_BYTES = 64 * 1024
const DEDUP_WINDOW_MS = 60_000
const LOG_RETENTION_MS = 30 * 86400_000 // 日志保留 30 天
const RATE_LIMIT_PER_HOUR = 10 // 单 IP 每小时最多提交次数（防换 visitorId 灌水）
const RATE_WINDOW_MS = 3600_000
// 盐默认值的仅用于本地 dev；生产通过 `wrangler secret put IP_HASH_SALT` 注入，
// 避免源码公开后被预计算 IPv4 彩虹表反推 IP
const DEFAULT_IP_HASH_SALT = 'job-h5-rate-limit-v1:'

function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Vary': 'Origin',
  }
  // 仅白名单 Origin 返回 ACAO；非白名单的浏览器请求拿不到 ACAO，会被浏览器拦截
  if (origin && ALLOWED_ORIGINS.includes(origin))
    headers['Access-Control-Allow-Origin'] = origin
  return headers
}

function json(data: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
  })
}

async function writeLog(db: D1Database, type: string, detail: string) {
  await db.prepare('INSERT INTO logs (type, detail, created_at) VALUES (?, ?, ?)')
    .bind(type, detail.slice(0, 2000), Date.now())
    .run()
  // 1/20 概率顺手清理过期日志：避免高频写入（如遭灌水）时 DELETE 放大成本
  if (Math.random() < 0.05) {
    await db.prepare('DELETE FROM logs WHERE created_at < ?')
      .bind(Date.now() - LOG_RETENTION_MS)
      .run()
  }
}

/**
 * 限流分桶：IPv6 用户取 /64 前缀（同一用户在前缀内可任意切换后缀地址，按整段计数防绕过）；
 * 压缩形式无法可靠还原 /64 时退回完整地址（保持按单地址限流，不误伤）
 */
function ipBucket(ip: string): string {
  if (!ip.includes(':'))
    return ip
  const head = ip.split('::')[0]
  const groups = head.split(':').filter(Boolean)
  return groups.length >= 4 ? groups.slice(0, 4).join(':') : ip
}

/** 客户端 IP 哈希（SHA-256 加盐）：用于限流计数，不落原始 IP */
async function ipHash(request: Request, salt: string): Promise<string> {
  const ip = request.headers.get('CF-Connecting-IP') || ''
  if (!ip)
    return ''
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ipBucket(ip)))
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('')
}

/** 管理鉴权：严格 Bearer 格式 + 双哈希常量时间比较（防时序侧信道） */
async function isAdmin(request: Request, env: Env): Promise<boolean> {
  if (!env.ADMIN_TOKEN)
    return false
  const auth = request.headers.get('Authorization') || ''
  const m = auth.match(/^Bearer (.+)$/i)
  if (!m)
    return false
  const token = m[1].trim()
  if (token.length !== env.ADMIN_TOKEN.length)
    return false
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)),
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(env.ADMIN_TOKEN)),
  ])
  const va = new Uint8Array(a)
  const vb = new Uint8Array(b)
  let diff = 0
  for (let i = 0; i < va.length; i++)
    diff |= va[i] ^ vb[i]
  return diff === 0
}

function clamp(str: unknown, max: number): string {
  // 按 Unicode 码点截断，避免 emoji/生僻字被 UTF-16 切半产生乱码
  return typeof str === 'string' ? Array.from(str).slice(0, max).join('') : ''
}

/** 联系方式脱敏：手机号 138****8000，微信号保留首尾 */
function maskContact(contact: string): string {
  if (/^1[3-9]\d{9}$/.test(contact))
    return `${contact.slice(0, 3)}****${contact.slice(7)}`
  if (contact.length <= 4)
    return `${contact[0] || ''}***`
  return `${contact.slice(0, 2)}***${contact.slice(-1)}`
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const origin = request.headers.get('Origin')

    if (request.method === 'OPTIONS')
      return new Response(null, { status: 204, headers: corsHeaders(origin) })

    // 健康检查
    if (url.pathname === '/api/health')
      return json({ ok: true, ts: Date.now() }, 200, origin)

    // 提交意向
    if (url.pathname === '/api/intentions' && request.method === 'POST') {
      // body 大小限制
      const contentLength = Number(request.headers.get('content-length') || 0)
      if (contentLength > MAX_BODY_BYTES)
        return json({ error: '请求体过大' }, 413, origin)

      let body: {
        visitorId?: string
        name?: string
        contact?: string
        remark?: string
        jobs?: Array<Record<string, unknown>>
      }
      try {
        body = await request.json()
      }
      catch {
        return json({ error: '请求格式错误' }, 400, origin)
      }

      try {
        const name = clamp(body.name, 32).trim()
        const contact = clamp(body.contact, 64).trim()
        const remark = clamp(body.remark, 500).trim()
        const rawJobs = Array.isArray(body.jobs) ? body.jobs.slice(0, 20) : []
        const jobs = rawJobs.map(j => ({
          id: clamp(j.id, 64),
          title: clamp(j.title, 64),
          salary: clamp(j.salary, 32),
          dept: clamp(j.dept, 32),
          location: clamp(j.location, 32),
        })).filter(j => j.id && j.title)

        if (!name || !contact || !jobs.length)
          return json({ error: '姓名、联系方式和岗位不能为空' }, 400, origin)

        const visitorId = clamp(body.visitorId, 64)

        // 限流：单 IP 每小时最多 RATE_LIMIT_PER_HOUR 次（防换 visitorId 灌水）
        const ip = await ipHash(request, env.IP_HASH_SALT || DEFAULT_IP_HASH_SALT)
        if (ip) {
          const ipRecent = await env.DB.prepare(
            'SELECT COUNT(*) AS c FROM intentions WHERE ip_hash = ? AND created_at > ?',
          ).bind(ip, Date.now() - RATE_WINDOW_MS).first<{ c: number }>()
          if ((ipRecent?.c ?? 0) >= RATE_LIMIT_PER_HOUR)
            return json({ error: '提交过于频繁，请稍后再试' }, 429, origin)
        }

        // 幂等：INSERT ... WHERE NOT EXISTS 原子完成「查重 + 写入」，
        // 避免 SELECT-then-INSERT 并发下双写（双击/重试恰好并行）
        const id = crypto.randomUUID()
        const now = Date.now()
        const inserted = await env.DB.prepare(
          `INSERT INTO intentions (id, visitor_id, name, contact, remark, jobs_json, user_agent, ip_hash, created_at)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?
           WHERE NOT EXISTS (
             SELECT 1 FROM intentions WHERE ? <> '' AND visitor_id = ? AND created_at > ?
           )`,
        ).bind(
          id,
          visitorId,
          name,
          contact,
          remark,
          JSON.stringify(jobs),
          clamp(request.headers.get('User-Agent'), 300),
          ip,
          now,
          visitorId,
          visitorId,
          now - DEDUP_WINDOW_MS,
        ).run()

        // 未写入即命中 60 秒幂等窗口：返回已有记录 id
        if (!inserted.meta.changes) {
          const recent = await env.DB.prepare(
            'SELECT id FROM intentions WHERE visitor_id = ? AND created_at > ? ORDER BY created_at DESC LIMIT 1',
          ).bind(visitorId, now - DEDUP_WINDOW_MS).first<{ id: string }>()
          if (recent)
            return json({ ok: true, id: recent.id, deduped: true }, 200, origin)
          // 理论上不可达：NOT EXISTS 拦截说明必有匹配行；走到这里按异常处理
          throw new Error('dedup insert skipped but no recent row found')
        }

        await writeLog(env.DB, 'submit', `${name}(${maskContact(contact)}) 提交了 ${jobs.length} 个岗位意向`)

        return json({ ok: true, id }, 200, origin)
      }
      catch (e) {
        console.error('submit failed:', e) // 详细信息进 Cloudflare 日志，不落库
        await writeLog(env.DB, 'error', 'submit failed')
        return json({ error: '提交失败，请稍后重试' }, 500, origin)
      }
    }

    // 管理端：意向列表
    if (url.pathname === '/api/admin/intentions' && request.method === 'GET') {
      if (!(await isAdmin(request, env)))
        return json({ error: '未授权' }, 401, origin)

      const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 50, 1), 100)
      const offset = Math.max(Number(url.searchParams.get('offset')) || 0, 0)
      const [{ results }, total] = await Promise.all([
        env.DB.prepare(
          'SELECT id, visitor_id, name, contact, remark, jobs_json, created_at FROM intentions ORDER BY created_at DESC LIMIT ? OFFSET ?',
        ).bind(limit, offset).all(),
        env.DB.prepare('SELECT COUNT(*) AS c FROM intentions').first<{ c: number }>(),
      ])

      const count = total?.c ?? 0
      return json({ ok: true, list: results, total: count, hasMore: offset + results.length < count }, 200, origin)
    }

    // 管理端：统计
    if (url.pathname === '/api/admin/stats' && request.method === 'GET') {
      if (!(await isAdmin(request, env)))
        return json({ error: '未授权' }, 401, origin)

      const total = await env.DB.prepare('SELECT COUNT(*) AS c FROM intentions').first<{ c: number }>()
      const today = await env.DB.prepare('SELECT COUNT(*) AS c FROM intentions WHERE created_at > ?')
        .bind(Date.now() - 86400_000)
        .first<{ c: number }>()
      const logs = await env.DB.prepare(
        'SELECT type, detail, created_at FROM logs ORDER BY created_at DESC LIMIT 50',
      ).all()

      return json({ ok: true, total: total?.c ?? 0, last24h: today?.c ?? 0, logs: logs.results }, 200, origin)
    }

    return json({ error: 'not found' }, 404, origin)
  },
}
