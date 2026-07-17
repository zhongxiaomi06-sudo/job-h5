CREATE TABLE IF NOT EXISTS jobs (
  id           TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  dept         TEXT NOT NULL,
  location     TEXT DEFAULT '',
  salary       TEXT DEFAULT '',
  tags_json    TEXT DEFAULT '[]',
  jd           TEXT DEFAULT '',
  requirements TEXT DEFAULT '',
  biz          TEXT DEFAULT '',
  team         TEXT DEFAULT '',
  company      TEXT DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'open',
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_jobs_status_sort ON jobs (status, sort_order, created_at DESC);

INSERT OR REPLACE INTO jobs (id, title, dept, location, salary, tags_json, jd, requirements, biz, team, company, status, sort_order, created_at, updated_at) VALUES
('fe-senior','高级前端工程师','技术部','北京 · 望京','30-50K · 14薪','["Vue3","TypeScript","5年以上"]','- 负责核心业务线的 H5 / 小程序 / PC 前端架构设计与开发
- 推动前端工程化体系建设，提升团队研发效率
- 参与产品需求评审，从技术角度给出可行性建议
- 指导初中级工程师，进行 Code Review','- 5 年以上前端开发经验，精通 Vue3 生态
- 熟悉 TypeScript、Vite、Pinia 等现代前端技术栈
- 有移动端 H5 / 微信生态开发经验者优先
- 良好的沟通能力和团队协作精神','所属业务为公司核心增长业务，直接面向 C 端千万级用户，迭代节奏快、技术挑战大。','团队 15 人，成员来自一线大厂，技术氛围浓厚，每周有技术分享，鼓励尝试新技术。','我们是一家快速成长的科技公司，已完成 C 轮融资，致力于用技术提升行业效率。','open',100,1752700000000,1752700000000),
('be-java','Java 后端开发工程师','技术部','北京 · 望京','25-45K · 14薪','["Java","Spring Cloud","3年以上"]','- 负责后端服务的架构设计与开发
- 参与微服务治理、性能优化与稳定性建设
- 编写高质量、可维护的代码与技术文档','- 3 年以上 Java 开发经验，熟悉 Spring Boot / Spring Cloud
- 熟悉 MySQL、Redis、消息队列等常用中间件
- 有高并发系统设计经验者优先','支撑公司全业务线的中台服务，日调用量过亿。','后端团队 20 人，崇尚简洁设计，Code Review 文化成熟。','我们是一家快速成长的科技公司，已完成 C 轮融资，致力于用技术提升行业效率。','open',90,1752700000000,1752700000000),
('pm-senior','高级产品经理','产品部','北京 · 海淀','30-50K · 14薪','["B端","SaaS","5年以上"]','- 负责 SaaS 产品线的规划与迭代
- 深入客户场景，挖掘真实需求并转化为产品方案
- 协调研发、设计、运营资源推动项目落地','- 5 年以上 B 端产品经验，有 SaaS 行业背景
- 优秀的需求分析与文档撰写能力
- 数据驱动，有从 0 到 1 产品经验者优先','公司战略级产品线，服务数百家企业客户，ARR 高速增长。','产品团队 8 人，扁平化管理，直接向 VP 汇报。','我们是一家快速成长的科技公司，已完成 C 轮融资，致力于用技术提升行业效率。','open',80,1752700000000,1752700000000),
('ops-sre','SRE 运维工程师','技术部','北京 · 望京','25-40K · 14薪','["K8s","可观测性","3年以上"]','- 负责生产环境的稳定性保障与容量规划
- 建设可观测性体系（监控、告警、链路追踪）
- 推动自动化运维与混沌工程实践','- 3 年以上运维 / SRE 经验，熟悉 Kubernetes
- 熟悉 Prometheus、Grafana、ELK 等可观测性工具
- 有大规模集群管理经验者优先','保障全公司业务系统 99.99% 可用性。','基础架构团队 6 人，技术深度导向。','我们是一家快速成长的科技公司，已完成 C 轮融资，致力于用技术提升行业效率。','open',70,1752700000000,1752700000000),
('design-ui','UI/UX 设计师','设计部','北京 · 朝阳','20-35K · 14薪','["Figma","设计系统","3年以上"]','- 负责移动端与 PC 端产品的 UI/UX 设计
- 建设和维护设计系统，提升设计一致性
- 参与用户研究，用数据验证设计效果','- 3 年以上互联网产品设计经验
- 精通 Figma，有完整的设计系统建设经验
- 有 B 端产品设计经验者优先','覆盖公司全部产品线的设计工作。','设计团队 5 人，注重设计品质与用户体验。','我们是一家快速成长的科技公司，已完成 C 轮融资，致力于用技术提升行业效率。','open',60,1752700000000,1752700000000),
('data-analyst','数据分析师','数据部','北京 · 海淀','20-35K · 14薪','["SQL","Python","3年以上"]','- 搭建业务数据指标体系与报表
- 进行专题分析，输出可落地的业务建议
- 支持 A/B 实验设计与效果评估','- 3 年以上数据分析经验，精通 SQL
- 熟悉 Python 数据分析栈（pandas 等）
- 有增长分析经验者优先','数据驱动公司核心决策。','数据团队 10 人，与业务深度融合。','我们是一家快速成长的科技公司，已完成 C 轮融资，致力于用技术提升行业效率。','open',50,1752700000000,1752700000000);
