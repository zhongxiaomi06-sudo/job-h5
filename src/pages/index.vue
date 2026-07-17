<script setup lang="ts">
import { useCandidateStore, useJobsStore } from '@/stores'
import { toast } from '@/utils/announce'

const router = useRouter()
const candidate = useCandidateStore()
const jobsStore = useJobsStore()

const dept = ref('全部')
const keyword = ref('')
const refreshing = ref(false)

// 微信 iOS 下拉会触发系统横幅，与下拉刷新手势冲突；数据来自接口，微信内仍禁用原生刷新
const isWeChat = /MicroMessenger/i.test(navigator.userAgent)

const deptOptions = computed(() => [
  { text: '全部部门', value: '全部' },
  ...jobsStore.departments.map(d => ({ text: d, value: d })),
])

const list = computed(() => {
  const open = jobsStore.openJobs
  const byDept = dept.value === '全部' ? open : open.filter(j => j.dept === dept.value)
  const kw = keyword.value.trim().toLowerCase()
  if (!kw)
    return byDept
  return byDept.filter(j =>
    j.title.toLowerCase().includes(kw)
    || j.dept.toLowerCase().includes(kw)
    || j.location.toLowerCase().includes(kw)
    || j.tags.some(tag => tag.toLowerCase().includes(kw)),
  )
})

async function onRefresh() {
  await jobsStore.refresh()
  refreshing.value = false
}

function goDetail(id: string) {
  router.push(`/job/${id}`)
}

function onToggleIntention(id: string) {
  const added = candidate.toggleFavorite(id)
  toast(added ? '已加入意向单' : '已移出意向单')
}
</script>

<template>
  <van-search
    v-model="keyword"
    placeholder="搜索岗位名称 / 部门 / 地点 / 标签"
    shape="round"
    clearable
    clear-icon="clear"
  />
  <van-dropdown-menu active-color="#1989fa">
    <van-dropdown-item v-model="dept" :options="deptOptions" />
  </van-dropdown-menu>

  <van-pull-refresh v-model="refreshing" :disabled="isWeChat" @refresh="onRefresh">
    <van-skeleton v-if="jobsStore.loading && !jobsStore.loaded" title :row="3" class="job-skeleton" />
    <div v-else-if="list.length" class="job-list">
      <van-card
        v-for="job in list"
        :key="job.id"
        class="job-card"
        role="button"
        tabindex="0"
        :aria-label="`${job.title}，${job.salary}，${job.dept}，${job.location}`"
        @click="goDetail(job.id)"
        @keydown.enter.prevent="goDetail(job.id)"
        @keydown.space.prevent="goDetail(job.id)"
      >
        <template #title>
          <div class="job-title">
            <span>{{ job.title }}</span>
            <span class="job-salary">{{ job.salary }}</span>
          </div>
        </template>
        <template #desc>
          <div class="job-meta">
            {{ job.dept }} · {{ job.location }}
          </div>
          <div class="job-tags">
            <van-tag
              v-for="tag in job.tags"
              :key="tag"
              plain
              type="primary"
              class="job-tag"
            >
              {{ tag }}
            </van-tag>
          </div>
        </template>
        <template #footer>
          <van-button
            size="small"
            :type="candidate.isFavorite(job.id) ? 'warning' : 'default'"
            :icon="candidate.isFavorite(job.id) ? 'passed' : 'cart-o'"
            @click.stop="onToggleIntention(job.id)"
          >
            {{ candidate.isFavorite(job.id) ? '已加入' : '加入意向单' }}
          </van-button>
        </template>
      </van-card>
    </div>

    <van-empty v-else description="暂无在招岗位" />
  </van-pull-refresh>
</template>

<style scoped>
.job-skeleton {
  margin-top: 12px;
}

.job-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.job-card {
  border-radius: 10px;
  background: var(--van-background-2);
}

.job-title {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: 16px;
  font-weight: 600;
}

/* 长标题省略号截断，避免挤压薪资导致整行溢出 */
.job-title > span:first-child {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.job-salary {
  /* 14px 小字白底需 ≥4.5:1 对比度（WCAG AA），#ee0a24 仅 4.0:1 */
  color: #c8161e;
  font-size: 14px;
  white-space: nowrap;
  margin-left: 8px;
}

.job-meta {
  color: var(--van-text-color-2);
  font-size: 13px;
  margin: 4px 0 6px;
}

.job-tag {
  margin-right: 6px;
}
</style>

<route lang="json5">
{
  name: 'Home',
}
</route>
