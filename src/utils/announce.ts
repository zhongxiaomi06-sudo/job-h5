import { showToast } from 'vant'

let liveEl: HTMLElement | null = null

/**
 * 屏幕阅读器播报：van-toast 没有 aria-live，SR 用户感知不到操作结果。
 * 视觉反馈仍走 showToast，同时把文案写入隐藏 live region 让 SR 朗读。
 */
function announce(text: string) {
  if (typeof document === 'undefined')
    return
  if (!liveEl) {
    liveEl = document.createElement('div')
    liveEl.setAttribute('role', 'status')
    liveEl.setAttribute('aria-live', 'polite')
    liveEl.className = 'sr-only'
    document.body.appendChild(liveEl)
  }
  // 先清空再写入：相同文案连续触发也能被 SR 感知
  liveEl.textContent = ''
  requestAnimationFrame(() => {
    if (liveEl)
      liveEl.textContent = text
  })
}

/** 替代直接调用 vant showToast：视觉 + 屏幕阅读器双通道反馈 */
export function toast(text: string) {
  showToast(text)
  announce(text)
}
