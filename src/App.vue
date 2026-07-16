<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { jobs } from '@/data/jobs'
import { useCandidateStore, useRouteCacheStore } from '@/stores'

const { t } = useI18n()

// 启动时清掉意向单里已失效的岗位 id（当前岗位为静态数据；
// 改接口异步加载后必须在数据就绪后再调用，且接口异常返回空数组时跳过——否则会误清用户意向单）
const candidateStore = useCandidateStore()
candidateStore.pruneFavorites(jobs.map(j => j.id))

useHead({
  title: () => t('app.name'),
  meta: [
    {
      name: 'description',
      content: () => t('app.description'),
    },
    {
      name: 'theme-color',
      content: () => isDark.value ? '#0B0A0A' : '#ffffff',
    },
  ],
  link: [
    {
      rel: 'icon',
      type: 'image/svg+xml',
      href: () => preferredDark.value ? '/favicon-dark.svg' : '/favicon.svg',
    },
  ],
})

const routeCacheStore = useRouteCacheStore()

const keepAliveRouteNames = computed(() => {
  return routeCacheStore.routeCaches
})

const mode = computed(() => {
  return isDark.value ? 'dark' : 'light'
})
</script>

<template>
  <van-config-provider :theme="mode">
    <nav-bar />
    <router-view v-slot="{ Component }">
      <section class="app-wrapper">
        <keep-alive :include="keepAliveRouteNames">
          <component :is="Component" />
        </keep-alive>
      </section>
    </router-view>
    <tab-bar />
  </van-config-provider>
</template>

<style scoped>
.app-wrapper {
  width: 100%;
  position: relative;
  padding: 16px;
}
</style>
