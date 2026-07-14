export interface Job {
  id: string
  title: string
  dept: string
  location: string
  salary: string
  tags: string[]
  /** 岗位职责（Markdown） */
  jd: string
  /** 任职要求（Markdown） */
  requirements: string
  /** 业务方向 */
  biz: string
  /** 团队背景 */
  team: string
  /** 公司介绍 */
  company: string
  status: 'open' | 'paused'
}

/**
 * Mock 岗位数据。
 * 后端就绪后替换为 GET /api/jobs 请求，结构保持不变。
 */
export const jobs: Job[] = [
  {
    id: 'fe-senior',
    title: '高级前端工程师',
    dept: '技术部',
    location: '北京 · 望京',
    salary: '30-50K · 14薪',
    tags: ['Vue3', 'TypeScript', '5年以上'],
    status: 'open',
    jd: `- 负责核心业务线的 H5 / 小程序 / PC 前端架构设计与开发
- 推动前端工程化体系建设，提升团队研发效率
- 参与产品需求评审，从技术角度给出可行性建议
- 指导初中级工程师，进行 Code Review`,
    requirements: `- 5 年以上前端开发经验，精通 Vue3 生态
- 熟悉 TypeScript、Vite、Pinia 等现代前端技术栈
- 有移动端 H5 / 微信生态开发经验者优先
- 良好的沟通能力和团队协作精神`,
    biz: '所属业务为公司核心增长业务，直接面向 C 端千万级用户，迭代节奏快、技术挑战大。',
    team: '团队 15 人，成员来自一线大厂，技术氛围浓厚，每周有技术分享，鼓励尝试新技术。',
    company: '我们是一家快速成长的科技公司，已完成 C 轮融资，致力于用技术提升行业效率。',
  },
  {
    id: 'be-java',
    title: 'Java 后端开发工程师',
    dept: '技术部',
    location: '北京 · 望京',
    salary: '25-45K · 14薪',
    tags: ['Java', 'Spring Cloud', '3年以上'],
    status: 'open',
    jd: `- 负责后端服务的架构设计与开发
- 参与微服务治理、性能优化与稳定性建设
- 编写高质量、可维护的代码与技术文档`,
    requirements: `- 3 年以上 Java 开发经验，熟悉 Spring Boot / Spring Cloud
- 熟悉 MySQL、Redis、消息队列等常用中间件
- 有高并发系统设计经验者优先`,
    biz: '支撑公司全业务线的中台服务，日调用量过亿。',
    team: '后端团队 20 人，崇尚简洁设计，Code Review 文化成熟。',
    company: '我们是一家快速成长的科技公司，已完成 C 轮融资，致力于用技术提升行业效率。',
  },
  {
    id: 'pm-senior',
    title: '高级产品经理',
    dept: '产品部',
    location: '北京 · 海淀',
    salary: '30-50K · 14薪',
    tags: ['B端', 'SaaS', '5年以上'],
    status: 'open',
    jd: `- 负责 SaaS 产品线的规划与迭代
- 深入客户场景，挖掘真实需求并转化为产品方案
- 协调研发、设计、运营资源推动项目落地`,
    requirements: `- 5 年以上 B 端产品经验，有 SaaS 行业背景
- 优秀的需求分析与文档撰写能力
- 数据驱动，有从 0 到 1 产品经验者优先`,
    biz: '公司战略级产品线，服务数百家企业客户，ARR 高速增长。',
    team: '产品团队 8 人，扁平化管理，直接向 VP 汇报。',
    company: '我们是一家快速成长的科技公司，已完成 C 轮融资，致力于用技术提升行业效率。',
  },
  {
    id: 'ops-sre',
    title: 'SRE 运维工程师',
    dept: '技术部',
    location: '北京 · 望京',
    salary: '25-40K · 14薪',
    tags: ['K8s', '可观测性', '3年以上'],
    status: 'open',
    jd: `- 负责生产环境的稳定性保障与容量规划
- 建设可观测性体系（监控、告警、链路追踪）
- 推动自动化运维与混沌工程实践`,
    requirements: `- 3 年以上运维 / SRE 经验，熟悉 Kubernetes
- 熟悉 Prometheus、Grafana、ELK 等可观测性工具
- 有大规模集群管理经验者优先`,
    biz: '保障全公司业务系统 99.99% 可用性。',
    team: '基础架构团队 6 人，技术深度导向。',
    company: '我们是一家快速成长的科技公司，已完成 C 轮融资，致力于用技术提升行业效率。',
  },
  {
    id: 'design-ui',
    title: 'UI/UX 设计师',
    dept: '设计部',
    location: '北京 · 朝阳',
    salary: '20-35K · 14薪',
    tags: ['Figma', '设计系统', '3年以上'],
    status: 'open',
    jd: `- 负责移动端与 PC 端产品的 UI/UX 设计
- 建设和维护设计系统，提升设计一致性
- 参与用户研究，用数据验证设计效果`,
    requirements: `- 3 年以上互联网产品设计经验
- 精通 Figma，有完整的设计系统建设经验
- 有 B 端产品设计经验者优先`,
    biz: '覆盖公司全部产品线的设计工作。',
    team: '设计团队 5 人，注重设计品质与用户体验。',
    company: '我们是一家快速成长的科技公司，已完成 C 轮融资，致力于用技术提升行业效率。',
  },
  {
    id: 'data-analyst',
    title: '数据分析师',
    dept: '数据部',
    location: '北京 · 海淀',
    salary: '20-35K · 14薪',
    tags: ['SQL', 'Python', '3年以上'],
    status: 'open',
    jd: `- 搭建业务数据指标体系与报表
- 进行专题分析，输出可落地的业务建议
- 支持 A/B 实验设计与效果评估`,
    requirements: `- 3 年以上数据分析经验，精通 SQL
- 熟悉 Python 数据分析栈（pandas 等）
- 有增长分析经验者优先`,
    biz: '数据驱动公司核心决策。',
    team: '数据团队 10 人，与业务深度融合。',
    company: '我们是一家快速成长的科技公司，已完成 C 轮融资，致力于用技术提升行业效率。',
  },
]

export function getJob(id: string): Job | undefined {
  return jobs.find(j => j.id === id)
}

export const departments = Array.from(new Set(jobs.map(j => j.dept)))
