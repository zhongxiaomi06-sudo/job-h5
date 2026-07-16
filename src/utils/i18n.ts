import { createI18n } from 'vue-i18n'
import enUS from 'vant/es/locale/lang/en-US'
import zhCN from 'vant/es/locale/lang/zh-CN'
import koKR from 'vant/es/locale/lang/ko-KR'
import { Locale } from 'vant'
import type { PickerColumn } from 'vant'
import { safeStorage } from '@/utils/safe-storage'

const FALLBACK_LOCALE = 'zh-CN'

const vantLocales = {
  'zh-CN': zhCN,
  'en-US': enUS,
  'ko-KR': koKR,
}

export const languageColumns: PickerColumn = [
  { text: '简体中文', value: 'zh-CN' },
  { text: 'English', value: 'en-US' },
  { text: '한국어', value: 'ko-KR' },
]

export const i18n = setupI18n()
type I18n = typeof i18n

export const locale = computed({
  get() {
    return i18n.global.locale.value
  },
  set(language: string) {
    setLang(language, i18n)
  },
})

function setupI18n() {
  const locale = getI18nLocale()
  const i18n = createI18n({
    locale,
    legacy: false,
  })
  setLang(locale, i18n)
  return i18n
}

async function setLang(lang: string, i18n: I18n) {
  if (!await loadLocaleMsg(lang, i18n))
    return

  document.querySelector('html').setAttribute('lang', lang)
  safeStorage.setItem('language', lang)
  i18n.global.locale.value = lang

  // 设置 vant 组件语言包
  Locale.use(lang, vantLocales[lang])
}

// 加载本地语言包；失败（如发版后旧 hash chunk 404）返回 false，调用方保持当前语言
async function loadLocaleMsg(locale: string, i18n: I18n): Promise<boolean> {
  try {
    const messages = await import(`../locales/${locale}.json`)
    i18n.global.setLocaleMessage(locale, messages.default)
    return true
  }
  catch {
    return false
  }
}

// 获取当前语言对应的语言包名称
// 产品与岗位内容均为中文，不跟随浏览器语言切换（避免外文案骨架+中文内容的混搭）；
// 仅接受显式设置过的语言（localStorage），否则一律 zh-CN
function getI18nLocale() {
  const storedLocale = safeStorage.getItem('language')

  const langs = languageColumns.map(v => v.value as string)

  // 存在当前语言的语言包 或 存在当前语言的任意地区的语言包
  const foundLocale = storedLocale
    ? langs.find(v => v === storedLocale || v.indexOf(storedLocale) === 0)
    : undefined

  // 若未找到，则使用 默认语言包
  const locale = foundLocale || FALLBACK_LOCALE

  return locale
}
