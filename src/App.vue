<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useCandidateStore, useJobsStore } from '@/stores'

const { t } = useI18n()

const candidateStore = useCandidateStore()
const jobsStore = useJobsStore()

// 启动时异步加载岗位数据，就绪后清理已失效的收藏 id；
// 接口异常返回空数组时跳过清理，避免误清用户意向单。
onMounted(async () => {
  await jobsStore.fetch()
  if (jobsStore.list.length)
    candidateStore.pruneFavorites(jobsStore.list.map(j => j.id))
})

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

const mode = computed(() => {
  return isDark.value ? 'dark' : 'light'
})
</script>

<template>
  <van-config-provider :theme="mode">
    <nav-bar />
    <router-view v-slot="{ Component }">
      <section class="app-wrapper">
        <component :is="Component" />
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
