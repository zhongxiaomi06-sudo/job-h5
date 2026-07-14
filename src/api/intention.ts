import request from '@/utils/request'

export interface IntentionJob {
  id: string
  title: string
  salary?: string
  dept?: string
  location?: string
}

export interface IntentionPayload {
  visitorId: string
  name: string
  contact: string
  remark: string
  jobs: IntentionJob[]
}

export interface IntentionRecord extends IntentionPayload {
  id: string
  visitor_id: string
  jobs_json: string
  created_at: number
}

export interface LogRecord {
  type: string
  detail: string
  created_at: number
}

/** 候选人提交意向 */
export async function submitIntention(payload: IntentionPayload): Promise<{ ok: boolean, id?: string, error?: string }> {
  const res = await request.post<{ ok: boolean, id?: string, error?: string }>('/intentions', payload)
  return res
}

/** 管理端：意向列表 */
export async function fetchIntentions(token: string): Promise<{ ok: boolean, list: IntentionRecord[], error?: string }> {
  const res = await request.get('/admin/intentions', {
    headers: { Authorization: `Bearer ${token}` },
  })
  return res
}

/** 管理端：统计与日志 */
export async function fetchStats(token: string): Promise<{ ok: boolean, total: number, last24h: number, logs: LogRecord[], error?: string }> {
  const res = await request.get('/admin/stats', {
    headers: { Authorization: `Bearer ${token}` },
  })
  return res
}
