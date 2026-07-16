# 岗位展示 H5（候选人侧）

面向候选人的在招岗位展示平台：浏览岗位 → 加入意向单 → 一键提交给猎头。手机端优先，微信/浏览器直接打开。

## 线上地址

https://job-h5.pages.dev

## 技术栈

- Vue 3 + Vite + TypeScript + Vant 4（基座：[vue3-vant-mobile](https://github.com/easy-temps/vue3-vant-mobile)，MIT）
- Pinia + persistedstate：匿名 visitorId、意向单（已选岗位）存 localStorage，无需注册登录
- markdown-it 渲染 JD

## 页面

| 路由              | 页面                                                      |
| ----------------- | --------------------------------------------------------- |
| `/`               | 岗位列表（部门筛选、下拉刷新、加入意向单）                |
| `/job/:id`        | 岗位详情（JD/要求/业务/团队/公司 + 底部「加入意向单」栏） |
| `/favorites`      | 意向单（左滑删除、一键提交给猎头）                        |
| `/submit`         | 提交意向表单（姓名 + 手机/微信 + 留言）                   |
| `/submit/success` | 提交成功                                                  |
| `/admin`          | 管理后台（密码登录、意向列表、日志）                      |

## 当前状态：已上线

- 岗位数据：[src/data/jobs.ts](src/data/jobs.ts) 静态数据（后续可换 `GET /api/jobs`，结构不变）
- 提交意向：`POST /api/intentions`（Cloudflare Worker + D1，代码在 [worker/](worker/)），60 秒原子幂等去重、IP 限流（10 次/小时，哈希不落原始 IP）、联系方式日志脱敏
- 微信分享：默认链接分享（自定义卡片需认证公众号 + Worker 签名接口，后续迭代）
- 界面语言：中文（岗位内容面向中文候选人；en/ko 语言包保留在 src/locales/ 备用）

## 岗位数据迁移到 API 的注意事项（改异步前必读）

审计发现的「改异步第一天必爆」点，迁移时逐项处理：

1. **详情页 404 误跳**：`src/pages/job/[id].vue` 的 `watch(job)` 需加 loaded 守卫（`loaded && !job` 才跳 404），否则深链/刷新在 loading 期间必误跳
2. **pruneFavorites 误清**：`App.vue` 的调用必须移到岗位数据 fetch 成功之后，且接口返回空数组时跳过（防接口异常清空用户意向单）
3. **角标闪烁**：`TabBar.vue` / `favorites` / `submit` 的 `getJob` 过滤在 loading 期间全部落空，角标与空态需加 loaded 前置判断
4. **首页空态闪现**：`index.vue` 空态条件改为 `loaded && !list.length`，列表接 `van-skeleton`

迁移顺序：worker 加 jobs 表 + `GET /api/jobs`（带 Cache-Control）→ 前端建 jobs store（list/loading/loaded + fetchJobs + getJob getter 保持签名）→ 改 6 个消费方 → SW 对 `/api/jobs` 加 StaleWhileRevalidate（`/api/intentions` 保持 NetworkOnly）→ 回归深链/离线/弱网后删 jobs.ts。

另：岗位 JD 改后台录入后即为不可信输入，`[id].vue` 的 markdown-it 渲染前需串 DOMPurify（代码处已有安全红线注释）。

## 开发

```bash
pnpm i
pnpm dev        # http://localhost:3000
pnpm build:pro  # 产物在 dist/
```

## 部署（Cloudflare Pages，免费）

```bash
pnpm build:pro
npx wrangler pages deploy dist --project-name job-h5 --branch main
```

SPA 回退由 `public/_redirects` 提供，已包含在构建产物中。

## License

基座模板 MIT，见 [LICENSE](LICENSE)。
