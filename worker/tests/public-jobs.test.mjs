import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import worker from '../src/index.ts'

test('使用实际表结构，只查询开放岗位', async t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'))
  for (const status of ['open', 'paused']) {
    db.prepare(`INSERT INTO jobs (id,title,dept,status,created_at,updated_at,raw_text,created_by)
                VALUES (?, 'QA', '研发', ?, 1, 1, 'private material', 'private creator')`).run(status, status)
  }
  const DB = {
    prepare: sql => ({ bind: (...args) => ({ all: async () => ({ results: db.prepare(sql).all(...args) }) }) }),
  }
  const res = await worker.fetch(new Request('https://example.test/api/jobs'), { DB })
  const body = await res.json()
  assert.deepEqual(body.list.map(job => job.id), ['open'])
  assert.doesNotMatch(JSON.stringify(body), /raw_text|created_by|parse_status|source|private/)
})

test('公开职位限定开放岗位和候选字段，丢弃导入材料及嵌套对象', async () => {
  const row = {
    id: 'example', title: 'QA', dept: '研发', status: 'open', tags_json: '["QA",{"raw_text":"private"}]',
    raw_text: 'private', created_by: 'private', source: 'doc_pdf', parse_status: 'parsed', extra: 'private',
  }
  const DB = {
    prepare(sql) {
      assert.doesNotMatch(sql, /\*|raw_text|created_by|source|parse_status/i)
      assert.match(sql, /WHERE status = \?/)
      return {
        bind(status) {
          assert.equal(status, 'open')
          return { all: async () => ({ results: [row] }) }
        },
      }
    },
  }
  const res = await worker.fetch(new Request('https://example.test/api/jobs'), { DB })
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.deepEqual(body.list, [{
    id: 'example', title: 'QA', dept: '研发', location: '', salary: '', tags: ['QA'], jd: '',
    requirements: '', biz: '', team: '', company: '', status: 'open',
  }])
  assert.doesNotMatch(JSON.stringify(body), /private/)
})
