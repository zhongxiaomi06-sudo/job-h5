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
