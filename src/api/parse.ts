import request from '@/utils/request'

export interface ParsedJd {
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

export interface ParseJdResponse {
  ok: boolean
  source: 'ai_text' | 'doc_pdf' | 'doc_docx' | 'doc_txt'
  rawText: string
  data: ParsedJd
}

/** 粘贴文本解析 JD */
export async function parseJdText(text: string, token: string): Promise<ParseJdResponse> {
  return request.post('/parse-jd', { text }, {
    headers: { Authorization: `Bearer ${token}` },
    timeout: 60000,
  })
}

/** 上传文档解析 JD */
export async function parseJdFile(file: File, token: string): Promise<ParseJdResponse> {
  const form = new FormData()
  form.append('file', file)
  return request.post('/parse-jd', form, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    timeout: 60000,
  })
}
