# E05 · tasks

- [x] T001 显式 SQL 列和公开映射，管理端保留完整信息。
- [x] T002 模拟数据库返回包含内部材料的示例，逐字段检查公开响应。

## 2026-12-27 验收记录

node --test worker/tests/public-jobs.test.mjs 通过 2/2。内存 SQLite 运行 worker/schema.sql，暂停岗位不返回。另用超宽示例行验证内部材料、创建者及嵌套对象未出现在响应中。未发布 Worker。
