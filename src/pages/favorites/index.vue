<script setup lang="ts">
import { useCandidateStore, useJobsStore } from '@/stores'
import { toast } from '@/utils/announce'

const candidate = useCandidateStore()
const jobsStore = useJobsStore()

const favoriteJobs = computed(() =>
  candidate.favorites.map(id => jobsStore.getJobById(id)).filter(Boolean),
)

/** 滑动删除的可见替代路径（WCAG 2.5.1）：屏幕阅读器/键盘/运动障碍用户无法依赖滑动手势 */
function onRemove(id: string) {
  candidate.removeFavorite(id)
  toast('已移出意向单')
}
</script>

<template>
  <van-empty v-if="!favoriteJobs.length" description="意向单还是空的，去首页挑挑岗位吧">
    <van-button round type="primary" to="/">
      浏览岗位
    </van-button>
  </van-empty>

  <template v-else>
    <div class="fav-list">
      <van-swipe-cell v-for="job in favoriteJobs" :key="job!.id">
        <van-cell
          :title="job!.title"
          :label="`${job!.dept} · ${job!.location}`"
          is-link
          :to="`/job/${job!.id}`"
        >
          <template #value>
            <span class="fav-salary">{{ job!.salary }}</span>
            <van-icon
              name="delete-o"
              class="fav-delete"
              role="button"
              tabindex="0"
              :aria-label="`删除 ${job!.title}`"
              @click.stop="onRemove(job!.id)"
              @keydown.enter.stop.prevent="onRemove(job!.id)"
              @keydown.space.stop.prevent="onRemove(job!.id)"
            />
          </template>
        </van-cell>
        <template #right>
          <van-button
            square
            type="danger"
            text="删除"
            class="delete-btn"
            @click="onRemove(job!.id)"
          />
        </template>
      </van-swipe-cell>
    </div>

    <div class="submit-wrap">
      <van-button round block type="danger" to="/submit">
        一键提交给猎头（{{ favoriteJobs.length }} 个岗位）
      </van-button>
    </div>
  </template>
</template>

<style scoped>
.fav-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.fav-salary {
  /* 13px 小字白底需 ≥4.5:1 对比度（WCAG AA），#ee0a24 仅 4.0:1 */
  color: #c8161e;
  font-size: 13px;
}

.fav-delete {
  margin-left: 8px;
  color: var(--van-text-color-2);
  cursor: pointer;
}

.delete-btn {
  height: 100%;
}

.submit-wrap {
  margin: 20px 0 8px;
}
</style>

<route lang="json5">
{
  name: 'Favorites',
}
</route>
