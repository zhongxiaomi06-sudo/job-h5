import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import process from 'node:process'
import { unheadVueComposablesImports } from '@unhead/vue'
import vue from '@vitejs/plugin-vue'
import UnoCSS from 'unocss/vite'
import AutoImport from 'unplugin-auto-import/vite'
import { VantResolver } from '@vant/auto-import-resolver'
import Components from 'unplugin-vue-components/vite'
import { VueRouterAutoImports } from 'vue-router/unplugin'
import VueRouter from 'vue-router/vite'
import { mockDevServerPlugin } from 'vite-plugin-mock-dev-server'
import { VitePWA } from 'vite-plugin-pwa'
import Sitemap from 'vite-plugin-sitemap'
import VueDevTools from 'vite-plugin-vue-devtools'
import VueI18nPlugin from '@intlify/unplugin-vue-i18n/vite'
import { loadEnv } from 'vite'
import { createViteVConsole } from './vconsole'

const VUE_COMPONENT_INCLUDE = [/\.vue$/, /\.vue\?vue/]
const AUTO_IMPORT_INCLUDE = [
  /\.[tj]sx?$/,
  /\.vue$/,
  /\.vue\?vue/,
]

export function createVitePlugins(mode: string) {
  const env = loadEnv(mode, process.cwd())

  return [
    VueRouter({
      extensions: ['.vue'],
      routesFolder: 'src/pages',
      dts: 'src/types/route-map.d.ts',
    }),

    vue(),

    // https://github.com/jbaubree/vite-plugin-sitemap
    Sitemap({
      outDir: env.VITE_APP_OUT_DIR || 'dist',
    }),

    // https://github.com/pengzhanbo/vite-plugin-mock-dev-server
    mockDevServerPlugin(),

    // https://github.com/antfu/unplugin-vue-components
    Components({
      extensions: ['vue'],
      resolvers: [VantResolver()],
      include: VUE_COMPONENT_INCLUDE,
      dts: 'src/types/components.d.ts',
    }),

    // https://github.com/antfu/unplugin-auto-import
    AutoImport({
      include: AUTO_IMPORT_INCLUDE,
      imports: [
        'vue',
        '@vueuse/core',
        VueRouterAutoImports,
        {
          'vue-router/auto': ['useLink'],
          '@/utils/i18n': ['i18n', 'locale'],
          'vue-i18n': ['useI18n'],
        },
        unheadVueComposablesImports,
      ],
      dts: 'src/types/auto-imports.d.ts',
      dirs: [
        'src/composables',
      ],
      resolvers: [VantResolver()],
    }),

    // https://github.com/intlify/bundle-tools/tree/main/packages/unplugin-vue-i18n
    VueI18nPlugin({
      // locale messages resource pre-compile option
      include: resolve(dirname(fileURLToPath(import.meta.url)), '../../src/locales/**'),
    }),

    // https://github.com/antfu/unocss
    // see uno.config.ts for config
    UnoCSS(),

    // https://github.com/vadxq/vite-plugin-vconsole
    createViteVConsole(mode),

    // https://github.com/vuejs/devtools-next
    VueDevTools(),

    // https://github.com/antfu/vite-plugin-pwa
    VitePWA({
      registerType: 'autoUpdate',
      // 必须为 'script'：injectRegister 默认 'auto' 时插件会强制 skipWaiting/clientsClaim=true
      // （覆盖用户配置），新 SW 立即接管清掉旧 precache，会话中旧页面请求懒加载 chunk 即 404 白屏
      injectRegister: 'script',
      includeAssets: ['favicon.svg', 'safari-pinned-tab.svg'],
      workbox: {
        // 显式关闭 skipWaiting/clientsClaim（vite-plugin-pwa 默认开启）：
        // 新 SW 立即接管会清掉旧 precache，会话中的旧页面再请求懒加载 chunk
        // （路由/语言包，文件名带 hash）即 404 白屏。关闭后旧 SW 服务旧页面
        // 直到标签页关闭，下次冷启动换新版本
        skipWaiting: false,
        clientsClaim: false,
        // 缺失的静态 chunk 不走 SPA 回退（避免离线时拿到 HTML 而非 reject 导致白屏）
        navigateFallbackDenylist: [/^\/assets\//],
        // API 请求显式声明不走缓存（防御未来 workbox 默认策略变化）
        runtimeCaching: [
          {
            // 岗位列表允许离线展示，先读缓存再回源更新
            urlPattern: /^https:\/\/job-h5-api\.zhongxiaomi06\.workers\.dev\/api\/jobs$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'job-h5-jobs',
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 1, maxAgeSeconds: 7 * 86400 },
            },
          },
          {
            // 提交/管理接口必须实时，禁止缓存
            urlPattern: /^https:\/\/job-h5-api\.zhongxiaomi06\.workers\.dev\/(api\/intentions|api\/admin)/,
            handler: 'NetworkOnly',
          },
        ],
      },
      manifest: {
        name: '在招岗位',
        short_name: '在招岗位',
        description: '随时浏览在招岗位，把感兴趣的职位加入意向单，一键提交给猎头',
        lang: 'zh-CN',
        theme_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
    }),
  ]
}
