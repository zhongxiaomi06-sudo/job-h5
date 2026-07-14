<script setup lang="ts">
import { getJob } from '@/data/jobs'
import { useCandidateStore } from '@/stores'

const candidate = useCandidateStore()

const favoriteJobs = computed(() =>
  candidate.favorites.map(id => getJob(id)).filter(Boolean),
)
</script>

<template>
  <van-empty v-if="!favoriteJobs.length" description="还没有收藏岗位，去首页看看吧">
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
          </template>
        </van-cell>
        <template #right>
          <van-button
            square
            type="danger"
            text="删除"
            class="delete-btn"
            @click="candidate.removeFavorite(job!.id)"
          />
        </template>
      </van-swipe-cell>
    </div>

    <van-submit-bar
      :price="0"
      button-text="提交意向"
      button-type="danger"
      :loading="false"
      safe-area-inset-bottom
      @submit="$router.push('/submit')"
    >
      <template #default>
        <span class="fav-count">已选 {{ favoriteJobs.length }} 个岗位</span>
      </template>
    </van-submit-bar>
  </template>
</template>

<style scoped>
.fav-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.fav-salary {
  color: #ee0a24;
  font-size: 13px;
}

.delete-btn {
  height: 100%;
}

.fav-count {
  font-size: 14px;
  color: var(--van-text-color-2);
}
</style>

<route lang="json5">
{
  name: 'Favorites',
}
</route>
