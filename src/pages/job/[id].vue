<script setup lang="ts">
import DOMPurify from 'dompurify'
import MarkdownIt from 'markdown-it'
import { useCandidateStore, useJobsStore } from '@/stores'
import { toast } from '@/utils/announce'

const route = useRoute()
const router = useRouter()
const candidate = useCandidateStore()
const jobsStore = useJobsStore()

// 安全红线：禁止开启 html:true、禁止引入未审计的 markdown-it 插件——
// JD 改为后台录入后即为不可信输入，v-html 渲染依赖默认配置的 HTML 转义。
// 接入后台录入后已串接 DOMPurify.sanitize 做纵深防御。
const md = new MarkdownIt({ breaks: true })

// 响应式取参：防止未来同组件参数跳转（如 /job/a → /job/b）时拿到旧 id
const jobId = computed(() => String((route.params as Record<string, string>).id || ''))
const job = computed(() => jobsStore.getJobById(jobId.value))

// 岗位不存在跳 404：必须等接口加载完成后再判断，否则深链/刷新在 loading 期间必误跳 404
watch(job, (j) => {
  if (jobsStore.loaded && !j)
    router.replace('/404')
}, { immediate: true })

/** 角标只统计仍然存在的岗位（避免下架岗位残留导致角标与列表不符） */
const validFavoritesCount = computed(() =>
  candidate.favorites.filter(id => jobsStore.getJobById(id)).length,
)

function render(text: string): string {
  return DOMPurify.sanitize(md.render(text))
}

/** 加入意向单（类比电商加入购物车）；已加入则点击跳转意向单页 */
function onAddToShortlist() {
  if (!job.value)
    return
  if (candidate.isFavorite(job.value.id)) {
    router.push('/favorites')
    return
  }
  candidate.toggleFavorite(job.value.id)
  toast('已加入意向单')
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
      class="paused-notice"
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
      <van-action-bar-icon icon="cart-o" text="意向单" :badge="validFavoritesCount || undefined" to="/favorites" />
      <van-action-bar-button
        :type="candidate.isFavorite(job.id) ? 'warning' : 'danger'"
        :text="candidate.isFavorite(job.id) ? '已加入，查看意向单' : '加入意向单'"
        @click="onAddToShortlist"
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
  /* 17px 600 未达大字阈值（≥18.5px bold），仍需 4.5:1 对比度，#ee0a24 仅 4.0:1 */
  color: #c8161e;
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
