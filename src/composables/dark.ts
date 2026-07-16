// useDark/useToggle/usePreferredDark 由 @vueuse/core 自动导入
// 自定义 storage：隐私模式 localStorage 抛错时兜底为内存态，避免 App 挂载白屏
import { safeStorage } from '@/utils/safe-storage'

export const isDark = useDark({ storage: safeStorage })
export const toggleDark = useToggle(isDark)
export const preferredDark = usePreferredDark()
