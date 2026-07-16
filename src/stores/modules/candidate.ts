import { defineStore } from 'pinia'
import { safeStorage } from '@/utils/safe-storage'

export interface Intention {
  id: string
  name: string
  contact: string
  remark: string
  jobIds: string[]
  createdAt: number
}

/**
 * uuid 生成：crypto.randomUUID 只在安全上下文（HTTPS）存在，
 * 老旧 WebView/HTTP 下回退随机串，避免 router.beforeEach 抛错白屏
 */
function uuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
    return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

/**
 * 候选人侧状态：匿名 visitorId + 意向单（已选岗位 id 列表）+ 已提交意向。
 * visitorId 与意向单持久化到 localStorage，无需注册登录。
 * 后端就绪后：favorites 同步到 POST/DELETE /api/favorites，
 * submit 改为 POST /api/intentions。
 */
const useCandidateStore = defineStore('candidate', () => {
  const visitorId = ref<string>('')
  const favorites = ref<string[]>([])
  const intentions = ref<Intention[]>([])

  function ensureVisitorId(): string {
    if (!visitorId.value)
      visitorId.value = uuid()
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

  /**
   * 清理意向单里已失效的岗位 id（如下架岗位），避免幽灵条目永远残留在 localStorage。
   * 注意：当前岗位为静态数据；将来岗位改为接口异步加载后，需在岗位数据就绪后再调用。
   */
  function pruneFavorites(validIds: string[]) {
    const valid = new Set(validIds)
    favorites.value = favorites.value.filter(id => valid.has(id))
  }

  function submit(payload: { name: string, contact: string, remark: string }): Intention {
    ensureVisitorId()
    const intention: Intention = {
      id: uuid(),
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

  // 多标签页同步：其他标签页修改意向单/visitorId 后实时同步
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key !== 'candidate')
        return
      // 其他标签页清空 localStorage：意向单与访客身份同步重置，保持一致
      if (!e.newValue) {
        favorites.value = []
        visitorId.value = ''
        return
      }
      try {
        const data = JSON.parse(e.newValue)
        if (Array.isArray(data.favorites) && data.favorites.every((id: unknown) => typeof id === 'string'))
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
    pruneFavorites,
    submit,
  }
}, {
  // 隐私：intentions 含姓名/联系方式，不持久化，仅存内存
  persist: {
    pick: ['visitorId', 'favorites'],
    // 隐私模式等 localStorage 抛错场景兜底为内存态，避免水合/写入异常白屏
    storage: safeStorage,
    // 水合后类型守卫：localStorage 被手工写入类型错误的合法 JSON 时
    // （如 {"favorites":"abc"}），不校验会导致 .filter/.includes 抛错整站白屏
    afterHydrate(ctx) {
      const s = ctx.store as unknown as { favorites: unknown, visitorId: unknown }
      if (!Array.isArray(s.favorites) || s.favorites.some(id => typeof id !== 'string'))
        s.favorites = []
      if (typeof s.visitorId !== 'string')
        s.visitorId = ''
    },
  },
})

export default useCandidateStore
