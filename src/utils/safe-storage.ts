/**
 * localStorage 安全封装：iOS Safari 隐私模式 / 部分 Android WebView 禁用存储时
 * 读写会抛 SecurityError，直接调用会导致入口白屏。统一在此兜底（读取返回 null，写入静默失败）。
 */
export const safeStorage: Storage = {
  get length() {
    try {
      return localStorage.length
    }
    catch {
      return 0
    }
  },
  clear() {
    try {
      localStorage.clear()
    }
    catch { /* 存储不可用时忽略 */ }
  },
  getItem(key: string): string | null {
    try {
      return localStorage.getItem(key)
    }
    catch {
      return null
    }
  },
  key(index: number): string | null {
    try {
      return localStorage.key(index)
    }
    catch {
      return null
    }
  },
  removeItem(key: string) {
    try {
      localStorage.removeItem(key)
    }
    catch { /* 存储不可用时忽略 */ }
  },
  setItem(key: string, value: string) {
    try {
      localStorage.setItem(key, value)
    }
    catch { /* 存储不可用时忽略：意向单仅保留在内存，刷新后丢失但功能可用 */ }
  },
}
