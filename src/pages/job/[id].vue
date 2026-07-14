<script setup lang="ts">
import MarkdownIt from 'markdown-it'
import { showToast } from 'vant'
import { getJob } from '@/data/jobs'
import { useCandidateStore } from '@/stores'

const route = useRoute()
const router = useRouter()
const candidate = useCandidateStore()
const md = new MarkdownIt({ breaks: true })

const jobId = String((route.params as Record<string, string>).id || '')
const job = computed(() => getJob(jobId))

/** 角标只统计仍然存在的岗位（避免下架岗位残留导致角标与列表不符） */
const validFavoritesCount = computed(() =>
  candidate.favorites.filter(id => getJob(id)).length,
)

if (!job.value)
  router.replace('/404')

function render(text: string): string {
  return md.render(text)
}

function onToggleFavorite() {
  if (!job.value)
    return
  const added = candidate.toggleFavorite(job.value.id)
  showToast(added ? '已加入收藏' : '已取消收藏')
}

/** 提交意向：未收藏时自动收藏本岗位，减少一步操作 */
function onSubmitClick() {
  if (!job.value)
    return
  if (!candidate.isFavorite(job.value.id)) {
    candidate.toggleFavorite(job.value.id)
    showToast('已自动收藏本岗位')
  }
  router.push('/submit')
}
</script>

<template>
  <template v-if="job">
    <div class="job-header">
      <h1 class="job-title">
        {{ job.title }}
      </h1>
      <div class="job-salary">
        {{ job.salary }}
      </div>
      <div class="job-meta">
        {{ job.dept }} · {{ job.location }}
      </div>
      <div class="job-tags">
        <van-tag v-for="tag in job.tags" :key="tag" plain type="primary" class="job-tag">
          {{ tag }}
        </van-tag>
      </div>
    </div>

    <van-notice-bar
      v-if="job.status === 'paused'"
      left-icon="warning-o"
      color="#ed6a0c"
      background="#fffbe8"
      text="该岗位已停止招聘，仅供参考"
      wrapable
    />

    <van-cell-group v-if="job.jd" inset title="岗位职责" class="section">
      <div class="md-body" v-html="render(job.jd)" />
    </van-cell-group>

    <van-cell-group v-if="job.requirements" inset title="任职要求" class="section">
      <div class="md-body" v-html="render(job.requirements)" />
    </van-cell-group>

    <van-cell-group v-if="job.biz" inset title="业务方向" class="section">
      <div class="text-body">
        {{ job.biz }}
      </div>
    </van-cell-group>

    <van-cell-group v-if="job.team" inset title="团队背景" class="section">
      <div class="text-body">
        {{ job.team }}
      </div>
    </van-cell-group>

    <van-cell-group v-if="job.company" inset title="公司介绍" class="section">
      <div class="text-body">
        {{ job.company }}
      </div>
    </van-cell-group>

    <van-action-bar v-if="job.status === 'open'" placeholder safe-area-inset-bottom>
      <van-action-bar-icon
        :icon="candidate.isFavorite(job.id) ? 'like' : 'like-o'"
        :color="candidate.isFavorite(job.id) ? '#ee0a24' : undefined"
        :text="candidate.isFavorite(job.id) ? '已收藏' : '收藏'"
        @click="onToggleFavorite"
      />
      <van-action-bar-icon icon="star-o" text="收藏列表" :badge="validFavoritesCount || undefined" to="/favorites" />
      <van-action-bar-button
        type="danger"
        text="提交意向"
        @click="onSubmitClick"
      />
    </van-action-bar>
  </template>
</template>

<style scoped>
.job-header {
  padding: 8px 4px 4px;
}

.job-title {
  font-size: 20px;
  font-weight: 700;
  margin: 0 0 6px;
}

.job-salary {
  color: #ee0a24;
  font-size: 17px;
  font-weight: 600;
  margin-bottom: 6px;
}

.job-meta {
  color: var(--van-text-color-2);
  font-size: 13px;
  margin-bottom: 8px;
}

.job-tag {
  margin-right: 6px;
}

.section {
  margin-top: 12px;
}

.md-body,
.text-body {
  padding: 12px 16px;
  font-size: 15px;
  line-height: 1.8;
  color: var(--van-text-color);
  word-break: break-word;
}

.md-body :deep(ul) {
  padding-left: 1.2em;
  margin: 0;
}

.md-body :deep(li) {
  margin-bottom: 6px;
}

.md-body :deep(p) {
  margin: 0 0 8px;
}

/* 防横向溢出：表格/代码块/长链接 */
.md-body :deep(table) {
  display: block;
  overflow-x: auto;
}

.md-body :deep(pre) {
  overflow-x: auto;
  white-space: pre-wrap;
}

.md-body :deep(a) {
  word-break: break-all;
}
</style>

<route lang="json5">
{
  name: 'JobDetail',
}
</route>
