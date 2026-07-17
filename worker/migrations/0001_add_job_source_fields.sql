-- Migration: 为 jobs 表增加猎头发布相关字段
ALTER TABLE jobs ADD COLUMN created_by   TEXT DEFAULT 'admin';
ALTER TABLE jobs ADD COLUMN source       TEXT DEFAULT 'manual';
ALTER TABLE jobs ADD COLUMN raw_text     TEXT DEFAULT '';
ALTER TABLE jobs ADD COLUMN parse_status TEXT DEFAULT 'edited';

CREATE INDEX IF NOT EXISTS idx_jobs_created_by ON jobs (created_by);
