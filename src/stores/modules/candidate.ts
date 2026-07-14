import { defineStore } from 'pinia'

export interface Intention {
  id: string
  name: string
  contact: string
  remark: string
  jobIds: string[]
  createdAt: number
}

/**
 * 候选人侧状态：匿名 visitorId + 收藏列表 + 已提交意向。
 * 全部持久化到 localStorage，无需注册登录。
 * 后端就绪后：favorites 同步到 POST/DELETE /api/favorites，
 * submit 改为 POST /api/intentions。
 */
const useCandidateStore = defineStore('candidate', () => {
  const visitorId = ref<string>('')
  const favorites = ref<string[]>([])
  const intentions = ref<Intention[]>([])

  function ensureVisitorId(): string {
    if (!visitorId.value)
      visitorId.value = crypto.randomUUID()
    return visitorId.value
  }

  function isFavorite(jobId: string): boolean {
    return favorites.value.includes(jobId)
  }

  function toggleFavorite(jobId: string): boolean {
    ensureVisitorId()
    const idx = favorites.value.indexOf(jobId)
    if (idx >= 0) {
      favorites.value.splice(idx, 1)
      return false
    }
    favorites.value.push(jobId)
    return true
  }

  function removeFavorite(jobId: string) {
    const idx = favorites.value.indexOf(jobId)
    if (idx >= 0)
      favorites.value.splice(idx, 1)
  }

  function submit(payload: { name: string, contact: string, remark: string }): Intention {
    ensureVisitorId()
    const intention: Intention = {
      id: crypto.randomUUID(),
      name: payload.name,
      contact: payload.contact,
      remark: payload.remark,
      jobIds: [...favorites.value],
      createdAt: Date.now(),
    }
    intentions.value.push(intention)
    // 本地记录只保留最近 50 条，避免 localStorage 无限增长
    if (intentions.value.length > 50)
      intentions.value = intentions.value.slice(-50)
    favorites.value = []
    return intention
  }

  // 多标签页同步：其他标签页修改收藏/visitorId 后实时同步
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key !== 'candidate' || !e.newValue)
        return
      try {
        const data = JSON.parse(e.newValue)
        if (Array.isArray(data.favorites))
          favorites.value = data.favorites
        if (typeof data.visitorId === 'string')
          visitorId.value = data.visitorId
      }
      catch { /* 忽略损坏数据 */ }
    })
  }

  return {
    visitorId,
    favorites,
    intentions,
    ensureVisitorId,
    isFavorite,
    toggleFavorite,
    removeFavorite,
    submit,
  }
}, {
  // 隐私：intentions 含姓名/联系方式，不持久化，仅存内存
  persist: {
    pick: ['visitorId', 'favorites'],
  },
})

export default useCandidateStore
