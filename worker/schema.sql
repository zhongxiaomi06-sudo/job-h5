-- 候选人意向提交记录
CREATE TABLE IF NOT EXISTS intentions (
  id          TEXT PRIMARY KEY,
  visitor_id  TEXT NOT NULL,
  name        TEXT NOT NULL,
  contact     TEXT NOT NULL,
  remark      TEXT DEFAULT '',
  jobs_json   TEXT NOT NULL,          -- [{id,title,salary,dept,location}]
  user_agent  TEXT DEFAULT '',
  ip_hash     TEXT DEFAULT '',        -- SHA-256(盐+IP)，限流计数用，不存原始 IP
  created_at  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_intentions_created ON intentions (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_intentions_visitor ON intentions (visitor_id);
CREATE INDEX IF NOT EXISTS idx_intentions_ip ON intentions (ip_hash, created_at);

-- 已有库迁移：ALTER TABLE intentions ADD COLUMN ip_hash TEXT NOT NULL DEFAULT '';

-- 操作日志（提交、错误等）
CREATE TABLE IF NOT EXISTS logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  type        TEXT NOT NULL,          -- submit | error
  detail      TEXT DEFAULT '',
  created_at  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_logs_created ON logs (created_at DESC);

-- 岗位（猎头通过管理端 CRUD，候选端只读 status='open' 的）
CREATE TABLE IF NOT EXISTS jobs (
  id           TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  dept         TEXT NOT NULL,
  location     TEXT DEFAULT '',
  salary       TEXT DEFAULT '',
  tags_json    TEXT DEFAULT '[]',      -- ["Vue3","TypeScript"]
  jd           TEXT DEFAULT '',        -- Markdown
  requirements TEXT DEFAULT '',        -- Markdown
  biz          TEXT DEFAULT '',
  team         TEXT DEFAULT '',
  company      TEXT DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'open',  -- open | paused
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_by   TEXT DEFAULT 'admin',   -- admin | recruiter（未来可扩展为 UUID）
  source       TEXT DEFAULT 'manual',  -- manual | ai_text | doc_pdf | doc_docx | doc_txt
  raw_text     TEXT DEFAULT '',        -- 解析前的原始 JD 文本/Markdown
  parse_status TEXT DEFAULT 'edited',  -- pending | parsed | edited | failed
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_jobs_status_sort ON jobs (status, sort_order, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_created_by ON jobs (created_by);
