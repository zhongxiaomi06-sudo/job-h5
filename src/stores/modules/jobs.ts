import { defineStore } from 'pinia'
import { fetchJobs } from '@/api/job'
import type { Job } from '@/api/job'

const useJobsStore = defineStore('jobs', () => {
  const list = ref<Job[]>([])
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref<string | null>(null)

  const openJobs = computed(() => list.value.filter(j => j.status === 'open'))
  const departments = computed(() => Array.from(new Set(list.value.map(j => j.dept))))

  async function fetch() {
    if (loading.value)
      return
    loading.value = true
    error.value = null
    try {
      const res = await fetchJobs()
      if (res.ok) {
        list.value = res.list || []
      }
      else {
        error.value = res.error || '加载失败'
      }
    }
    catch (e) {
      error.value = e instanceof Error ? e.message : '网络异常'
    }
    finally {
      loading.value = false
      loaded.value = true
    }
  }

  function getJobById(id: string): Job | undefined {
    return list.value.find(j => j.id === id)
  }

  function refresh() {
    return fetch()
  }

  return {
    list,
    loading,
    loaded,
    error,
    openJobs,
    departments,
    fetch,
    getJobById,
    refresh,
  }
})

export default useJobsStore
