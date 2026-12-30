export interface Env {
  DB: D1Database
  AI: Ai
  ADMIN_TOKEN: string
  RECRUITER_TOKEN: string
  LLM_API_URL?: string
  LLM_API_KEY?: string
  IP_HASH_SALT?: string
}

const ALLOWED_ORIGINS = [
  'https://job-h5.pages.dev',
  'http://localhost:3000',
  'http://localhost:4173',
]

const MAX_BODY_BYTES = 64 * 1024
const MAX_PARSE_BODY_BYTES = 5 * 1024 * 1024 // 解析接口允许上传最大 5MB
const DEDUP_WINDOW_MS = 60_000
const LOG_RETENTION_MS = 30 * 86400_000 // 日志保留 30 天
const RATE_LIMIT_PER_HOUR = 10 // 单 IP 每小时最多提交次数（防换 visitorId 灌水）
const RATE_WINDOW_MS = 3600_000
// 盐默认值的仅用于本地 dev；生产通过 `wrangler secret put IP_HASH_SALT` 注入，
// 避免源码公开后被预计算 IPv4 彩虹表反推 IP
const DEFAULT_IP_HASH_SALT = 'job-h5-rate-limit-v1:'

/** Workers AI 最小类型：文档转 Markdown + 模型推理 */
interface Ai {
  toMarkdown: (inputs: Array<{ name: string, blob: Blob }>) => Promise<Array<{ name: string, data: string }>>
  run: (model: string, options: Record<string, unknown>) => Promise<any>
}

/** 岗位来源 */
type JobSource = 'manual' | 'ai_text' | 'doc_pdf' | 'doc_docx' | 'doc_txt'

function rowToPublicJob(row: Record<string, unknown>) {
  let tags: string[] = []
  try {
    const parsed: unknown = JSON.parse(String(row.tags_json || '[]'))
    if (Array.isArray(parsed))
      tags = parsed.filter((tag): tag is string => typeof tag === 'string')
  }
  catch {
    tags = []
  }
  return {
    id: String(row.id),
    title: String(row.title),
    dept: String(row.dept),
    location: String(row.location || ''),
    salary: String(row.salary || ''),
    tags,
    jd: String(row.jd || ''),
    requirements: String(row.requirements || ''),
    biz: String(row.biz || ''),
    team: String(row.team || ''),
    company: String(row.company || ''),
    status: String(row.status || 'paused') as 'open' | 'paused',
  }
}

function rowToJob(row: Record<string, unknown>) {
  return {
    ...rowToPublicJob(row),
    created_by: String(row.created_by || 'admin'),
    source: String(row.source || 'manual') as JobSource,
    raw_text: String(row.raw_text || ''),
    parse_status: String(row.parse_status || 'edited') as 'pending' | 'parsed' | 'edited' | 'failed',
  }
}

function isAllowedOrigin(origin: string): boolean {
  if (ALLOWED_ORIGINS.includes(origin))
    return true
  // Cloudflare Pages 每次部署会产生独立子域（如 87f2f348.job-h5.pages.dev）
  return /^https:\/\/[a-z0-9-]+\.job-h5\.pages\.dev$/.test(origin)
}

function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Vary': 'Origin',
  }
  // 仅白名单 Origin 返回 ACAO；非白名单的浏览器请求拿不到 ACAO，会被浏览器拦截
  if (origin && isAllowedOrigin(origin))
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

/** 常量时间比较两段字符串的 SHA-256 摘要（防时序侧信道） */
async function constantTimeCompare(a: string, b: string): Promise<boolean> {
  if (a.length !== b.length)
    return false
  const [da, db] = await Promise.all([
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(a)),
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(b)),
  ])
  const va = new Uint8Array(da)
  const vb = new Uint8Array(db)
  let diff = 0
  for (let i = 0; i < va.length; i++)
    diff |= va[i] ^ vb[i]
  return diff === 0
}

/** 管理/猎头鉴权：返回角色或 null */
async function getAuthRole(request: Request, env: Env): Promise<'admin' | 'recruiter' | null> {
  const auth = request.headers.get('Authorization') || ''
  const m = auth.match(/^Bearer (.+)$/i)
  if (!m)
    return null
  const token = m[1].trim()

  if (env.ADMIN_TOKEN && token.length === env.ADMIN_TOKEN.length && await constantTimeCompare(token, env.ADMIN_TOKEN))
    return 'admin'
  if (env.RECRUITER_TOKEN && token.length === env.RECRUITER_TOKEN.length && await constantTimeCompare(token, env.RECRUITER_TOKEN))
    return 'recruiter'
  return null
}

/** JD 结构化字段 */
interface ParsedJd {
  title: string
  dept: string
  location?: string
  salary?: string
  tags?: string[]
  jd?: string
  requirements?: string
  biz?: string
  team?: string
  company?: string
}

const JD_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    dept: { type: 'string' },
    location: { type: 'string' },
    salary: { type: 'string' },
    tags: { type: 'array', items: { type: 'string' } },
    jd: { type: 'string' },
    requirements: { type: 'string' },
    biz: { type: 'string' },
    team: { type: 'string' },
    company: { type: 'string' },
  },
  required: ['title', 'dept'],
} as const

const SYSTEM_PROMPT = `你是一位招聘 JD 结构化专家。请从用户提供的 JD 文本中提取以下字段，并以 JSON 格式返回。
字段说明：
- title: 岗位名称（必填）
- dept: 部门（必填）
- location: 工作地点
- salary: 薪资范围
- tags: 技能标签数组，如 ["Vue3", "TypeScript"]
- jd: 岗位职责（Markdown 列表）
- requirements: 任职要求（Markdown 列表）
- biz: 业务方向
- team: 团队背景
- company: 公司介绍

请只返回合法 JSON，不要包含解释、markdown 代码块或其他内容。如果某字段无法从文本中推断，返回空字符串或空数组。`

/** 从上传文件中提取文本：TXT 直接读取，PDF/DOCX 用 Workers AI toMarkdown */
async function extractTextFromFile(file: File, env: Env): Promise<{ source: JobSource, rawText: string }> {
  const type = file.type
  const name = file.name.toLowerCase()

  if (type === 'text/plain' || name.endsWith('.txt')) {
    return { source: 'doc_txt', rawText: await file.text() }
  }

  if (type === 'application/pdf' || name.endsWith('.pdf')) {
    const result = await env.AI.toMarkdown([{ name: file.name, blob: file }])
    return { source: 'doc_pdf', rawText: result[0]?.data || '' }
  }

  if (type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || name.endsWith('.docx')) {
    const result = await env.AI.toMarkdown([{ name: file.name, blob: file }])
    return { source: 'doc_docx', rawText: result[0]?.data || '' }
  }

  throw new Error(`不支持的文件类型：${type || name}`)
}

/** 使用 Workers AI 或外部 LLM 从文本中提取结构化 JD */
async function extractJdFields(rawText: string, env: Env): Promise<ParsedJd> {
  const userPrompt = `请从以下 JD 文本中提取结构化字段：\n\n${rawText.slice(0, 12000)}`

  // 优先 Workers AI
  if (env.AI) {
    try {
      const res = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'jd_extraction',
            schema: JD_SCHEMA,
          },
        },
      })
      const content = typeof res?.response === 'string' ? res.response : JSON.stringify(res?.response)
      return sanitizeParsedJd(JSON.parse(content))
    }
    catch (e) {
      console.error('Workers AI parse failed:', e)
      // fallback 到外部 LLM
    }
  }

  // 外部 LLM fallback
  if (!env.LLM_API_URL || !env.LLM_API_KEY)
    throw new Error('AI 解析不可用：未配置 Workers AI 且未设置 LLM_API_URL/LLM_API_KEY')

  const res = await fetch(env.LLM_API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${env.LLM_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
    }),
  })
  if (!res.ok)
    throw new Error(`LLM 请求失败：${res.status} ${await res.text()}`)

  const data = await res.json() as any
  const content = data.choices?.[0]?.message?.content || data.response
  return sanitizeParsedJd(JSON.parse(content))
}

function sanitizeParsedJd(parsed: Record<string, unknown>): ParsedJd {
  return {
    title: clamp(parsed.title, 64).trim() || '未命名岗位',
    dept: clamp(parsed.dept, 32).trim() || '未分类',
    location: clamp(parsed.location, 64),
    salary: clamp(parsed.salary, 32),
    tags: Array.isArray(parsed.tags) ? parsed.tags.map(t => clamp(String(t), 32)).filter(Boolean).slice(0, 10) : [],
    jd: clamp(parsed.jd, 5000),
    requirements: clamp(parsed.requirements, 5000),
    biz: clamp(parsed.biz, 1000),
    team: clamp(parsed.team, 1000),
    company: clamp(parsed.company, 1000),
  }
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
    if (url.pathname === '/api/health' && request.method === 'GET')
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
      if ((await getAuthRole(request, env)) !== 'admin')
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
      if ((await getAuthRole(request, env)) !== 'admin')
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

    // 岗位列表（候选端公开，仅返回 open）
    if (url.pathname === '/api/jobs' && request.method === 'GET') {
      const { results } = await env.DB.prepare(
        `SELECT id, title, dept, location, salary, tags_json, jd, requirements, biz, team, company, status
         FROM jobs WHERE status = ? ORDER BY sort_order DESC, created_at DESC`,
      ).bind('open').all()
      const list = (results || []).map(rowToPublicJob)
      return json({ ok: true, list }, 200, origin)
    }

    // 管理端：岗位列表（含 paused，admin 看全部，recruiter 只看自己发布的）
    if (url.pathname === '/api/admin/jobs' && request.method === 'GET') {
      const role = await getAuthRole(request, env)
      if (!role)
        return json({ error: '未授权' }, 401, origin)

      let results: Record<string, unknown>[] = []
      if (role === 'admin') {
        const filter = url.searchParams.get('created_by')
        if (filter) {
          const res = await env.DB.prepare(
            'SELECT * FROM jobs WHERE created_by = ? ORDER BY sort_order DESC, created_at DESC',
          ).bind(filter).all()
          results = res.results || []
        }
        else {
          const res = await env.DB.prepare(
            'SELECT * FROM jobs ORDER BY sort_order DESC, created_at DESC',
          ).all()
          results = res.results || []
        }
      }
      else {
        const res = await env.DB.prepare(
          'SELECT * FROM jobs WHERE created_by = ? ORDER BY sort_order DESC, created_at DESC',
        ).bind('recruiter').all()
        results = res.results || []
      }
      return json({ ok: true, list: results.map(rowToJob) }, 200, origin)
    }

    // 管理端：单条岗位查询
    if (url.pathname.startsWith('/api/admin/jobs/') && request.method === 'GET') {
      const role = await getAuthRole(request, env)
      if (!role)
        return json({ error: '未授权' }, 401, origin)

      const id = decodeURIComponent(url.pathname.slice('/api/admin/jobs/'.length))
      if (!id)
        return json({ error: '缺少岗位 id' }, 400, origin)

      const row = await env.DB.prepare('SELECT * FROM jobs WHERE id = ?').bind(id).first<Record<string, unknown>>()
      if (!row)
        return json({ error: '岗位不存在' }, 404, origin)

      const job = rowToJob(row)
      if (role === 'recruiter' && job.created_by !== 'recruiter')
        return json({ error: '未授权' }, 401, origin)

      return json({ ok: true, job }, 200, origin)
    }

    // 管理端：创建岗位
    if (url.pathname === '/api/admin/jobs' && request.method === 'POST') {
      const role = await getAuthRole(request, env)
      if (!role)
        return json({ error: '未授权' }, 401, origin)

      let body: Record<string, unknown>
      try {
        body = await request.json() as Record<string, unknown>
      }
      catch {
        return json({ error: '请求格式错误' }, 400, origin)
      }

      const id = String(body.id || '').trim() || crypto.randomUUID()
      const title = clamp(body.title, 64).trim()
      const dept = clamp(body.dept, 32).trim()
      if (!title || !dept)
        return json({ error: '岗位名称和部门不能为空' }, 400, origin)

      const status = body.status === 'paused' ? 'paused' : 'open'
      const now = Date.now()
      const sort = Number(body.sort_order) || 0
      const created_by = role
      const source = (clamp(body.source, 32) as JobSource) || 'manual'
      const raw_text = clamp(body.raw_text, 20000)
      const parse_status = (clamp(body.parse_status, 16) as 'pending' | 'parsed' | 'edited' | 'failed') || 'edited'

      await env.DB.prepare(
        `INSERT INTO jobs (id, title, dept, location, salary, tags_json, jd, requirements, biz, team, company, status, sort_order, created_by, source, raw_text, parse_status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        id,
        title,
        dept,
        clamp(body.location, 64),
        clamp(body.salary, 32),
        JSON.stringify(Array.isArray(body.tags) ? body.tags.map((t: unknown) => clamp(String(t), 32)).filter(Boolean).slice(0, 10) : []),
        clamp(body.jd, 5000),
        clamp(body.requirements, 5000),
        clamp(body.biz, 1000),
        clamp(body.team, 1000),
        clamp(body.company, 1000),
        status,
        sort,
        created_by,
        source,
        raw_text,
        parse_status,
        now,
        now,
      ).run()

      await writeLog(env.DB, 'job_create', `${title}(${id}) by ${created_by}, source=${source}`)
      return json({ ok: true, id }, 200, origin)
    }

    // 管理端：更新岗位
    if (url.pathname.startsWith('/api/admin/jobs/') && request.method === 'PUT') {
      const role = await getAuthRole(request, env)
      if (!role)
        return json({ error: '未授权' }, 401, origin)

      const id = decodeURIComponent(url.pathname.slice('/api/admin/jobs/'.length))
      if (!id)
        return json({ error: '缺少岗位 id' }, 400, origin)

      // 校验归属权
      const existing = await env.DB.prepare('SELECT created_by FROM jobs WHERE id = ?').bind(id).first<{ created_by: string }>()
      if (!existing)
        return json({ error: '岗位不存在' }, 404, origin)
      if (role === 'recruiter' && existing.created_by !== 'recruiter')
        return json({ error: '未授权' }, 401, origin)

      let body: Record<string, unknown>
      try {
        body = await request.json() as Record<string, unknown>
      }
      catch {
        return json({ error: '请求格式错误' }, 400, origin)
      }

      const title = clamp(body.title, 64).trim()
      const dept = clamp(body.dept, 32).trim()
      if (!title || !dept)
        return json({ error: '岗位名称和部门不能为空' }, 400, origin)

      const status = body.status === 'paused' ? 'paused' : 'open'
      const sort = Number(body.sort_order) || 0
      const source = (clamp(body.source, 32) as JobSource) || 'manual'
      const raw_text = clamp(body.raw_text, 20000)
      const parse_status = (clamp(body.parse_status, 16) as 'pending' | 'parsed' | 'edited' | 'failed') || 'edited'

      await env.DB.prepare(
        `UPDATE jobs SET title=?, dept=?, location=?, salary=?, tags_json=?, jd=?, requirements=?, biz=?, team=?, company=?, status=?, sort_order=?, source=?, raw_text=?, parse_status=?, updated_at=?
         WHERE id=?`,
      ).bind(
        title,
        dept,
        clamp(body.location, 64),
        clamp(body.salary, 32),
        JSON.stringify(Array.isArray(body.tags) ? body.tags.map((t: unknown) => clamp(String(t), 32)).filter(Boolean).slice(0, 10) : []),
        clamp(body.jd, 5000),
        clamp(body.requirements, 5000),
        clamp(body.biz, 1000),
        clamp(body.team, 1000),
        clamp(body.company, 1000),
        status,
        sort,
        source,
        raw_text,
        parse_status,
        Date.now(),
        id,
      ).run()

      await writeLog(env.DB, 'job_update', `${title}(${id}) by ${role}, source=${source}`)
      return json({ ok: true, id }, 200, origin)
    }

    // 管理端：删除岗位
    if (url.pathname.startsWith('/api/admin/jobs/') && request.method === 'DELETE') {
      const role = await getAuthRole(request, env)
      if (!role)
        return json({ error: '未授权' }, 401, origin)

      const id = decodeURIComponent(url.pathname.slice('/api/admin/jobs/'.length))
      if (!id)
        return json({ error: '缺少岗位 id' }, 400, origin)

      // 校验归属权
      const existing = await env.DB.prepare('SELECT created_by, title FROM jobs WHERE id = ?').bind(id).first<{ created_by: string, title: string }>()
      if (!existing)
        return json({ error: '岗位不存在' }, 404, origin)
      if (role === 'recruiter' && existing.created_by !== 'recruiter')
        return json({ error: '未授权' }, 401, origin)

      const deleted = await env.DB.prepare('DELETE FROM jobs WHERE id = ?').bind(id).run()
      if (!deleted.meta.changes)
        return json({ error: '岗位不存在' }, 404, origin)

      await writeLog(env.DB, 'job_delete', `${existing.title}(${id}) by ${role}`)
      return json({ ok: true }, 200, origin)
    }

    // JD 解析：支持粘贴文本（JSON）或上传文件（multipart）
    if (url.pathname === '/api/parse-jd' && request.method === 'POST') {
      const role = await getAuthRole(request, env)
      if (!role)
        return json({ error: '未授权' }, 401, origin)

      const contentType = request.headers.get('Content-Type') || ''
      let source: JobSource = 'ai_text'
      let rawText = ''

      try {
        if (contentType.includes('multipart/form-data')) {
          const form = await request.formData()
          const file = form.get('file')
          if (!(file instanceof File))
            return json({ error: '请上传文件' }, 400, origin)
          if (file.size > MAX_PARSE_BODY_BYTES)
            return json({ error: '文件过大，最大支持 5MB' }, 413, origin)

          const extracted = await extractTextFromFile(file, env)
          source = extracted.source
          rawText = extracted.rawText
        }
        else {
          const contentLength = Number(request.headers.get('content-length') || 0)
          if (contentLength > MAX_PARSE_BODY_BYTES)
            return json({ error: '请求体过大' }, 413, origin)

          let body: { text?: string }
          try {
            body = await request.json()
          }
          catch {
            return json({ error: '请求格式错误' }, 400, origin)
          }
          rawText = clamp(body.text, 20000).trim()
          if (!rawText)
            return json({ error: 'JD 文本不能为空' }, 400, origin)
          source = 'ai_text'
        }

        if (!rawText.trim())
          return json({ error: '未能从输入中提取到文本' }, 400, origin)

        const data = await extractJdFields(rawText, env)
        await writeLog(env.DB, 'jd_parse', `source=${source}, title=${data.title}`)
        return json({ ok: true, source, rawText, data }, 200, origin)
      }
      catch (e) {
        console.error('parse-jd failed:', e)
        await writeLog(env.DB, 'error', `parse-jd failed: ${e instanceof Error ? e.message : String(e)}`)
        return json({ error: e instanceof Error ? e.message : '解析失败，请稍后重试' }, 500, origin)
      }
    }

    return json({ error: 'not found' }, 404, origin)
  },
}
