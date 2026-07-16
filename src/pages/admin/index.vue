<script setup lang="ts">
import type { IntentionRecord, LogRecord } from '@/api/intention'
import type { AxiosError } from 'axios'
import { showToast } from 'vant'
import { fetchIntentions, fetchStats } from '@/api/intention'

// token 仅存 sessionStorage：关闭标签页即失效
const token = ref(sessionStorage.getItem('admin_token') || '')
const authed = ref(false)
const loading = ref(false)
const refreshing = ref(false)

const list = ref<IntentionRecord[]>([])
const stats = ref<{ total: number, last24h: number }>({ total: 0, last24h: 0 })
const logs = ref<LogRecord[]>([])
const activeTab = ref(0)

/** 联系方式默认脱敏展示，点击可切换明文（防止投屏/截图泄露） */
const revealed = ref<Set<string>>(new Set())

function maskContact(contact: string): string {
  if (/^1[3-9]\d{9}$/.test(contact))
    return `${contact.slice(0, 3)}****${contact.slice(7)}`
  if (contact.length <= 4)
    return `${contact[0] || ''}***`
  return `${contact.slice(0, 2)}***${contact.slice(-1)}`
}

function toggleReveal(id: string) {
  if (revealed.value.has(id))
    revealed.value.delete(id)
  else
    revealed.value.add(id)
}

function parseJobs(json: string): { ok: boolean, jobs: Array<{ id: string, title: string, salary?: string }> } {
  try {
    const arr = JSON.parse(json)
    return Array.isArray(arr) ? { ok: true, jobs: arr } : { ok: false, jobs: [] }
  }
  catch {
    return { ok: false, jobs: [] }
  }
}

function formatTime(ts: number): string {
  const d = new Date(ts)
  const p = (n: number) => String(n).padStart(2, '0')
  const base = `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
  // 跨年记录补年份，避免无法区分
  return d.getFullYear() === new Date().getFullYear() ? base : `${d.getFullYear()}-${base}`
}

function isUnauthorized(e: unknown): boolean {
  return (e as AxiosError).response?.status === 401
}

function handleLoadError(e: unknown) {
  if (isUnauthorized(e)) {
    // 密码错误：清 token，退回登录
    authed.value = false
    sessionStorage.removeItem('admin_token')
    showToast('密码错误')
  }
  else {
    // 网络/服务器异常：保留 token 与页面，允许下拉重试
    showToast('加载失败，请下拉刷新重试')
  }
}

const listLoading = ref(false)
const finished = ref(false)

/** 分页加载（van-list 滚动触发；:immediate-check=false，首页由 loadData 显式触发） */
async function loadMore() {
  try {
    const res = await fetchIntentions(token.value, list.value.length)
    list.value.push(...res.list)
    finished.value = !res.hasMore
  }
  catch (e) {
    // 出错置为完成态，避免 van-list 触底死循环重试；用户可下拉刷新重载
    finished.value = true
    handleLoadError(e)
  }
  finally {
    listLoading.value = false
  }
}

async function loadData() {
  try {
    const statsRes = await fetchStats(token.value)
    stats.value = { total: statsRes.total, last24h: statsRes.last24h }
    logs.value = statsRes.logs
    authed.value = true
    sessionStorage.setItem('admin_token', token.value)
    // 登录/刷新成功：重置列表并显式拉第一页
    list.value = []
    finished.value = false
    await loadMore()
  }
  catch (e) {
    handleLoadError(e)
  }
  finally {
    loading.value = false
    refreshing.value = false
  }
}

function onLogout() {
  sessionStorage.removeItem('admin_token')
  token.value = ''
  authed.value = false
  list.value = []
  logs.value = []
}

async function onLogin() {
  token.value = token.value.trim()
  if (!token.value) {
    showToast('请输入管理密码')
    return
  }
  loading.value = true
  await loadData()
}

function onRefresh() {
  loadData()
}

if (token.value)
  loadData()
</script>

<template>
  <!-- 登录 -->
  <div v-if="!authed" class="login-wrap">
    <van-cell-group inset title="管理登录">
      <van-field
        v-model="token"
        type="password"
        label="密码"
        placeholder="请输入管理密码"
        @keyup.enter="onLogin"
      />
    </van-cell-group>
    <div class="login-btn">
      <van-button round block type="primary" :loading="loading" @click="onLogin">
        登录
      </van-button>
    </div>
  </div>

  <!-- 数据看板 -->
  <template v-else>
    <van-cell-group inset class="stats-row">
      <van-cell title="累计意向" :value="String(stats.total)" />
      <van-cell title="近 24 小时" :value="String(stats.last24h)">
        <template #right-icon>
          <van-button size="mini" plain type="default" class="logout-btn" @click="onLogout">
            退出
          </van-button>
        </template>
      </van-cell>
    </van-cell-group>

    <van-tabs v-model:active="activeTab" sticky>
      <van-tab title="意向列表">
        <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
          <van-empty v-if="!list.length && finished" description="暂无提交" />
          <van-list
            v-model:loading="listLoading"
            :finished="finished"
            finished-text="没有更多了"
            :immediate-check="false"
            @load="loadMore"
          >
            <van-cell-group
              v-for="item in list"
              :key="item.id"
              inset
              class="intention-card"
            >
              <van-cell :title="item.name" :value="formatTime(item.created_at)" />
              <van-cell
                title="联系方式"
                :value="revealed.has(item.id) ? item.contact : maskContact(item.contact)"
                is-link
                @click="toggleReveal(item.id)"
              />
              <van-cell v-if="item.remark" title="留言" :value="item.remark" />
              <div class="jobs-wrap">
                <template v-if="parseJobs(item.jobs_json).ok">
                  <van-tag
                    v-for="job in parseJobs(item.jobs_json).jobs"
                    :key="job.id"
                    type="primary"
                    class="job-tag"
                  >
                    {{ job.title }} {{ job.salary || '' }}
                  </van-tag>
                </template>
                <van-tag v-else type="warning" class="job-tag">
                  岗位数据异常
                </van-tag>
              </div>
            </van-cell-group>
          </van-list>
        </van-pull-refresh>
      </van-tab>

      <van-tab title="日志">
        <van-cell-group inset class="log-group">
          <van-empty v-if="!logs.length" description="暂无日志" />
          <van-cell
            v-for="(log, i) in logs"
            :key="i"
            :title="log.detail"
            :value="formatTime(log.created_at)"
            :label="log.type"
          />
        </van-cell-group>
      </van-tab>
    </van-tabs>
  </template>
</template>

<style scoped>
.login-wrap {
  padding-top: 40px;
}

.login-btn {
  margin: 20px 16px;
}

.logout-btn {
  margin-left: 8px;
}

.stats-row {
  margin-bottom: 12px;
}

.intention-card {
  margin-top: 10px;
}

.jobs-wrap {
  padding: 8px 16px 12px;
}

.job-tag {
  margin: 4px 6px 0 0;
}

.log-group {
  margin-top: 10px;
}
</style>

<route lang="json5">
{
  name: 'Admin',
}
</route>
