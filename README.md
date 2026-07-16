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
- 提交意向：`POST /api/intentions`（Cloudflare Worker + D1，代码在 [worker/](worker/)），60 秒幂等去重、联系方式日志脱敏
- 微信分享：默认链接分享（自定义卡片需认证公众号 + Worker 签名接口，后续迭代）
- 界面语言：中文（岗位内容面向中文候选人；en/ko 语言包保留在 src/locales/ 备用）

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
