<script setup lang="ts">
import { getJob } from '@/data/jobs'
import { useCandidateStore } from '@/stores'

const candidate = useCandidateStore()

const favoriteJobs = computed(() =>
  candidate.favorites.map(id => getJob(id)).filter(Boolean),
)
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
  color: #ee0a24;
  font-size: 13px;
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
