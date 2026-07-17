<script setup lang="ts">
import { rootRouteList } from '@/config/routes'
import { useCandidateStore, useJobsStore } from '@/stores'

const active = ref(0)
const route = useRoute()
const candidate = useCandidateStore()
const jobsStore = useJobsStore()

const show = computed(() => {
  if (route.name && rootRouteList.includes(route.name)) {
    return true
  }
  return false
})

/** 角标只统计仍然存在的岗位 */
const validFavoritesCount = computed(() =>
  candidate.favorites.filter(id => jobsStore.getJobById(id)).length,
)
</script>

<template>
  <van-tabbar v-if="show" v-model="active" route placeholder safe-area-inset-bottom>
    <van-tabbar-item replace to="/">
      {{ $t('tabbar.home') }}
      <template #icon>
        <div class="i-carbon:home" aria-hidden="true" />
      </template>
    </van-tabbar-item>
    <van-tabbar-item
      replace
      to="/favorites"
      :badge="validFavoritesCount || undefined"
    >
      {{ $t('tabbar.favorites') }}
      <template #icon>
        <div class="i-carbon:shopping-cart" aria-hidden="true" />
      </template>
    </van-tabbar-item>
  </van-tabbar>
</template>
