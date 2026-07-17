import request from '@/utils/request'

export interface Job {
  id: string
  title: string
  dept: string
  location: string
  salary: string
  tags: string[]
  jd: string
  requirements: string
  biz: string
  team: string
  company: string
  status: 'open' | 'paused'
  created_by: 'admin' | 'recruiter'
  source: 'manual' | 'ai_text' | 'doc_pdf' | 'doc_docx' | 'doc_txt'
  raw_text: string
  parse_status: 'pending' | 'parsed' | 'edited' | 'failed'
  created_at: number
  updated_at: number
}

export type JobInput = Omit<Job, 'id' | 'created_by' | 'created_at' | 'updated_at'>

/** 候选端：获取在招岗位列表 */
export async function fetchJobs(): Promise<{ ok: boolean, list: Job[], error?: string }> {
  return request.get('/jobs')
}

/** 管理端：获取全部岗位（含已暂停） */
export async function fetchAdminJobs(token: string, created_by?: string): Promise<{ ok: boolean, list: Job[], error?: string }> {
  return request.get('/admin/jobs', {
    headers: { Authorization: `Bearer ${token}` },
    params: created_by ? { created_by } : undefined,
  })
}

/** 管理端：获取单条岗位 */
export async function fetchAdminJob(token: string, id: string): Promise<{ ok: boolean, job: Job, error?: string }> {
  return request.get(`/admin/jobs/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
}

/** 管理端：创建岗位 */
export async function createJob(token: string, data: JobInput): Promise<{ ok: boolean, id?: string, error?: string }> {
  return request.post('/admin/jobs', data, {
    headers: { Authorization: `Bearer ${token}` },
  })
}

/** 管理端：更新岗位 */
export async function updateJob(token: string, id: string, data: JobInput): Promise<{ ok: boolean, id?: string, error?: string }> {
  return request.put(`/admin/jobs/${encodeURIComponent(id)}`, data, {
    headers: { Authorization: `Bearer ${token}` },
  })
}

/** 管理端：删除岗位 */
export async function deleteJob(token: string, id: string): Promise<{ ok: boolean, error?: string }> {
  return request.delete(`/admin/jobs/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
}
