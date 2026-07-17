<script setup lang="ts">
import type { AxiosError } from 'axios'
import { showDialog } from 'vant'
import { createJob, deleteJob, fetchAdminJobs, updateJob } from '@/api/job'
import type { Job, JobInput } from '@/api/job'
import { parseJdFile, parseJdText } from '@/api/parse'
import { toast } from '@/utils/announce'

// token 仅存 sessionStorage：关闭标签页即失效
const token = ref(sessionStorage.getItem('recruiter_token') || '')
const authed = ref(false)
const loading = ref(false)
const activeTab = ref(0)

// AI 粘贴
const jdText = ref('')
const parsing = ref(false)

// 文档上传
const fileInput = ref<HTMLInputElement | null>(null)
const selectedFile = ref<File | null>(null)

// 解析结果表单
const emptyJobForm: JobInput = {
  title: '',
  dept: '',
  location: '',
  salary: '',
  tags: [],
  jd: '',
  requirements: '',
  biz: '',
  team: '',
  company: '',
  status: 'open',
  source: 'manual',
  raw_text: '',
  parse_status: 'edited',
}
const jobForm = ref<JobInput>({ ...emptyJobForm })
const isEdit = ref(false)
const editingId = ref('')
const formDialogVisible = ref(false)

// 已发布列表
const jobsList = ref<Job[]>([])
const listLoading = ref(false)

function isUnauthorized(e: unknown): boolean {
  return (e as AxiosError).response?.status === 401
}

function handleAuthError(e: unknown) {
  if (isUnauthorized(e)) {
    authed.value = false
    sessionStorage.removeItem('recruiter_token')
    toast('密码错误')
  }
  else {
    toast('操作失败，请重试')
  }
}

async function loadData() {
  try {
    await loadJobs()
    authed.value = true
    sessionStorage.setItem('recruiter_token', token.value)
  }
  catch (e) {
    handleAuthError(e)
  }
  finally {
    loading.value = false
  }
}

function onLogin() {
  token.value = token.value.trim()
  if (!token.value) {
    toast('请输入猎头密码')
    return
  }
  loading.value = true
  loadData()
}

function onLogout() {
  sessionStorage.removeItem('recruiter_token')
  token.value = ''
  authed.value = false
  jobsList.value = []
}

async function loadJobs() {
  listLoading.value = true
  try {
    const res = await fetchAdminJobs(token.value)
    if (res.ok)
      jobsList.value = res.list || []
  }
  catch (e) {
    handleAuthError(e)
  }
  finally {
    listLoading.value = false
  }
}

function resetForm(source: JobInput['source'] = 'manual') {
  jobForm.value = { ...emptyJobForm, source, parse_status: source === 'manual' ? 'edited' : 'parsed' }
  isEdit.value = false
  editingId.value = ''
}

async function parseText() {
  const text = jdText.value.trim()
  if (!text) {
    toast('请粘贴 JD 文本')
    return
  }
  parsing.value = true
  try {
    const res = await parseJdText(text, token.value)
    resetForm(res.source)
    jobForm.value = {
      ...jobForm.value,
      ...res.data,
      raw_text: res.rawText,
      parse_status: 'parsed',
    }
    formDialogVisible.value = true
    jdText.value = ''
  }
  catch (e) {
    handleAuthError(e)
  }
  finally {
    parsing.value = false
  }
}

function onFileChange(e: Event) {
  const target = e.target as HTMLInputElement
  selectedFile.value = target.files?.[0] || null
}

async function parseDocument() {
  if (!selectedFile.value) {
    toast('请选择文件')
    return
  }
  parsing.value = true
  try {
    const res = await parseJdFile(selectedFile.value, token.value)
    resetForm(res.source)
    jobForm.value = {
      ...jobForm.value,
      ...res.data,
      raw_text: res.rawText,
      parse_status: 'parsed',
    }
    formDialogVisible.value = true
    selectedFile.value = null
    if (fileInput.value)
      fileInput.value.value = ''
  }
  catch (e) {
    handleAuthError(e)
  }
  finally {
    parsing.value = false
  }
}

async function onPublish() {
  const payload: JobInput = {
    ...jobForm.value,
    title: jobForm.value.title.trim(),
    dept: jobForm.value.dept.trim(),
    parse_status: 'edited',
  }
  if (!payload.title || !payload.dept) {
    toast('岗位名称和部门不能为空')
    return
  }
  try {
    if (isEdit.value) {
      await updateJob(token.value, editingId.value, payload)
      toast('已更新')
    }
    else {
      await createJob(token.value, payload)
      toast('已发布')
    }
    formDialogVisible.value = false
    resetForm()
    activeTab.value = 2
    await loadJobs()
  }
  catch (e) {
    handleAuthError(e)
  }
}

function openEditJob(job: Job) {
  isEdit.value = true
  editingId.value = job.id
  jobForm.value = {
    title: job.title,
    dept: job.dept,
    location: job.location,
    salary: job.salary,
    tags: [...job.tags],
    jd: job.jd,
    requirements: job.requirements,
    biz: job.biz,
    team: job.team,
    company: job.company,
    status: job.status,
    source: job.source,
    raw_text: job.raw_text,
    parse_status: job.parse_status,
  }
  formDialogVisible.value = true
}

async function onToggleJobStatus(job: Job) {
  const next = job.status === 'open' ? 'paused' : 'open'
  try {
    await updateJob(token.value, job.id, { ...job, status: next })
    toast(next === 'open' ? '已上架' : '已下架')
    await loadJobs()
  }
  catch (e) {
    handleAuthError(e)
  }
}

async function onDeleteJob(job: Job) {
  try {
    await showDialog({
      title: '确认删除',
      message: `删除后不可恢复：${job.title}`,
      showCancelButton: true,
    })
    await deleteJob(token.value, job.id)
    toast('已删除')
    await loadJobs()
  }
  catch {
    // 取消或异常不处理
  }
}

function sourceLabel(source: Job['source']): string {
  const map: Record<Job['source'], string> = {
    manual: '手动录入',
    ai_text: 'AI 文本解析',
    doc_pdf: 'PDF 解析',
    doc_docx: 'Word 解析',
    doc_txt: 'TXT 解析',
  }
  return map[source] || source
}

function formatTime(ts: number): string {
  const d = new Date(ts)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

if (token.value)
  loadData()
</script>

<template>
  <div v-if="!authed" class="login-wrap">
    <van-cell-group inset title="猎头登录">
      <van-field
        v-model="token"
        type="password"
        label="密码"
        placeholder="请输入猎头密码"
        @keyup.enter="onLogin"
      />
    </van-cell-group>
    <div class="login-btn">
      <van-button round block type="primary" :loading="loading" @click="onLogin">
        登录
      </van-button>
    </div>
  </div>

  <template v-else>
    <div class="recruiter-header">
      <span class="recruiter-title">猎头工作台</span>
      <van-button size="mini" plain type="default" @click="onLogout">
        退出
      </van-button>
    </div>

    <van-tabs v-model:active="activeTab" sticky>
      <van-tab title="AI 文本解析">
        <div class="parse-panel">
          <van-field
            v-model="jdText"
            type="textarea"
            rows="12"
            autosize
            placeholder="请将 JD 文本粘贴到这里，AI 会自动提取岗位名称、部门、薪资、任职要求等字段。"
          />
          <div class="action-bar">
            <van-button type="primary" block :loading="parsing" @click="parseText">
              {{ parsing ? '解析中...' : 'AI 解析' }}
            </van-button>
          </div>
        </div>
      </van-tab>

      <van-tab title="文档上传解析">
        <div class="parse-panel">
          <van-cell-group inset title="支持 PDF、Word（.docx）、TXT">
            <input
              ref="fileInput"
              type="file"
              accept=".pdf,.doc,.docx,.txt"
              class="file-input"
              @change="onFileChange"
            >
            <van-cell
              :title="selectedFile ? selectedFile.name : '点击选择文件'"
              :value="selectedFile ? `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB` : ''"
              is-link
              @click="fileInput?.click()"
            />
          </van-cell-group>
          <div class="action-bar">
            <van-button type="primary" block :loading="parsing" @click="parseDocument">
              {{ parsing ? '解析中...' : '上传并解析' }}
            </van-button>
          </div>
        </div>
      </van-tab>

      <van-tab title="已发布 JD">
        <div class="job-manage-header">
          <van-button type="primary" size="small" icon="plus" @click="resetForm('manual'); formDialogVisible = true">
            手动新建
          </van-button>
          <van-button size="small" icon="replay" :loading="listLoading" @click="loadJobs">
            刷新
          </van-button>
        </div>

        <van-empty v-if="!jobsList.length && !listLoading" description="还没有发布过 JD" />

        <van-cell-group v-for="job in jobsList" :key="job.id" inset class="job-card">
          <van-cell
            :title="job.title"
            :label="`${job.dept} · ${job.location}`"
            :value="job.salary"
          >
            <template #right-icon>
              <van-tag :type="job.status === 'open' ? 'success' : 'warning'">
                {{ job.status === 'open' ? '招聘中' : '已下架' }}
              </van-tag>
            </template>
          </van-cell>
          <van-cell :title="`来源：${sourceLabel(job.source)}`" :value="formatTime(job.created_at)" />
          <div class="job-actions">
            <van-button size="small" plain type="primary" @click="openEditJob(job)">
              编辑
            </van-button>
            <van-button
              size="small"
              plain
              :type="job.status === 'open' ? 'warning' : 'success'"
              @click="onToggleJobStatus(job)"
            >
              {{ job.status === 'open' ? '下架' : '上架' }}
            </van-button>
            <van-button size="small" plain type="danger" @click="onDeleteJob(job)">
              删除
            </van-button>
          </div>
        </van-cell-group>
      </van-tab>
    </van-tabs>
  </template>

  <van-dialog
    v-model:show="formDialogVisible"
    :title="isEdit ? '编辑岗位' : '发布岗位'"
    show-cancel-button
    :show-confirm-button="false"
  >
    <div class="job-form-dialog">
      <JobForm v-model="jobForm" @submit="onPublish">
        <div class="form-actions">
          <van-button type="primary" block native-type="submit">
            {{ isEdit ? '保存修改' : '立即发布' }}
          </van-button>
        </div>
      </JobForm>
    </div>
  </van-dialog>
</template>

<style scoped>
.login-wrap {
  padding-top: 40px;
}

.login-btn {
  margin: 20px 16px;
}

.recruiter-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: var(--van-background-2);
}

.recruiter-title {
  font-size: 16px;
  font-weight: 600;
}

.parse-panel {
  padding: 16px;
}

.action-bar {
  margin-top: 16px;
}

.file-input {
  display: none;
}

.job-manage-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
}

.job-card {
  margin-top: 10px;
}

.job-actions {
  display: flex;
  gap: 8px;
  padding: 8px 16px 12px;
}

.job-form-dialog {
  max-height: 60vh;
  overflow-y: auto;
  padding: 8px 4px;
}

.form-actions {
  margin: 16px;
}
</style>

<route lang="json5">
{
  name: 'Recruiter',
}
</route>
