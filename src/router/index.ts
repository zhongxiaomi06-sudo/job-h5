import { createRouter, createWebHistory } from 'vue-router'
import { handleHotUpdate, routes } from 'vue-router/auto-routes'

import NProgress from 'nprogress'
import 'nprogress/nprogress.css'

import type { EnhancedRouteLocation } from './types'
import { useCandidateStore } from '@/stores'

import setPageTitle from '@/utils/set-page-title'

NProgress.configure({ showSpinner: true, parent: '#app' })

const router = createRouter({
  history: createWebHistory(import.meta.env.VITE_APP_PUBLIC_PATH),
  routes,
})

// This will update routes at runtime without reloading the page
if (import.meta.hot)
  handleHotUpdate(router)

// 发版后旧页面请求已淘汰的 hash chunk（懒加载页面/语言包）会 404，
// 此时刷新页面让 SW 提供新版本，避免路由导航失败白屏
router.onError((error) => {
  if (/loading chunk|dynamically imported module|failed to fetch/i.test(error.message))
    window.location.reload()
})

router.beforeEach((to: EnhancedRouteLocation) => {
  NProgress.start()

  const candidate = useCandidateStore()

  // Set page title
  setPageTitle(to.name)

  // 匿名访客 ID（意向单/提交意向用，无需登录）
  candidate.ensureVisitorId()
})

router.afterEach(() => {
  NProgress.done()
  // 焦点管理：切页后焦点移到页面标题，屏幕阅读器/键盘用户无需从头 Tab
  nextTick(() => {
    const el = document.querySelector<HTMLElement>('.van-nav-bar__title')
    if (el) {
      el.setAttribute('tabindex', '-1')
      // nav-bar 标题 div 补 heading 语义：切页后屏幕阅读器播报为"一级标题 + 页面名"
      el.setAttribute('role', 'heading')
      el.setAttribute('aria-level', '1')
      el.focus({ preventScroll: true })
    }
  })
})

export default router
