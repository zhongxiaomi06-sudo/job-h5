<script setup lang="ts">
import type { AxiosError } from 'axios'
import { submitIntention } from '@/api/intention'
import { getJob } from '@/data/jobs'
import { useCandidateStore } from '@/stores'
import { toast } from '@/utils/announce'

const router = useRouter()
const candidate = useCandidateStore()

const name = ref('')
const contact = ref('')
const remark = ref('')
const submitting = ref(false)
// 提交成功后置位：favorites 被清空时避免空态在跳转成功页前闪一帧
const submitted = ref(false)

const favoriteJobs = computed(() =>
  candidate.favorites.map(id => getJob(id)).filter(Boolean),
)

// 手机号（11 位）或微信号（字母开头 6-20 位，可含数字/下划线/减号）
const contactPattern = /^(1[3-9]\d{9}|[a-z][\w-]{5,19})$/i

// 与后端 worker/src/index.ts 的 jobs.slice(0, 20) 上限保持一致，超限提前拦截
const MAX_JOBS_PER_SUBMIT = 20

async function onSubmit() {
  if (!favoriteJobs.value.length) {
    toast('请先把岗位加入意向单')
    return
  }
  if (favoriteJobs.value.length > MAX_JOBS_PER_SUBMIT) {
    toast(`单次最多提交 ${MAX_JOBS_PER_SUBMIT} 个岗位，请先移除部分岗位`)
    return
  }
  submitting.value = true
  try {
    const res = await submitIntention({
      visitorId: candidate.visitorId,
      name: name.value.trim(),
      contact: contact.value.trim(),
      remark: remark.value.trim(),
      jobs: favoriteJobs.value.map(j => ({
        id: j!.id,
        title: j!.title,
        salary: j!.salary,
        dept: j!.dept,
        location: j!.location,
      })),
    })
    if (!res.ok)
      throw new Error(res.error || '提交失败')

    candidate.submit({
      name: name.value.trim(),
      contact: contact.value.trim(),
      remark: remark.value.trim(),
    })
    submitted.value = true
    router.replace('/submit/success')
  }
  catch (e) {
    const err = e as AxiosError<{ error?: string }>
    if (err.code === 'ECONNABORTED') {
      // 超时：请求可能已到达服务端（服务端 60 秒幂等窗口保护，重试不会重复入库）
      toast('网络较慢：若已提交请勿重复操作，重试是安全的')
    }
    else {
      const msg = err.response?.data?.error || '网络异常，请重试'
      toast(`提交失败：${msg}`)
    }
  }
  finally {
    submitting.value = false
  }
}

// 意向单为空时渲染空态（见模板），不做强制跳转，避免返回键场景闪跳
</script>

<template>
  <div class="submit-page">
    <van-empty v-if="!favoriteJobs.length && !submitted" description="还没有选择岗位">
      <van-button round type="primary" to="/">
        去浏览岗位
      </van-button>
    </van-empty>

    <template v-else-if="favoriteJobs.length">
      <van-notice-bar
        left-icon="info-o"
        text="提交后，猎头将收到你感兴趣的全部岗位并与你联系"
        wrapable
      />

      <van-cell-group inset title="已选岗位" class="block">
        <van-cell
          v-for="job in favoriteJobs"
          :key="job!.id"
          :title="job!.title"
          :value="job!.salary"
        />
      </van-cell-group>

      <van-form class="block" @submit="onSubmit">
        <van-cell-group inset title="联系方式">
          <van-field
            v-model="name"
            name="name"
            label="姓名"
            placeholder="怎么称呼你"
            maxlength="32"
            required
            :rules="[{ required: true, message: '请填写姓名' }]"
          />
          <van-field
            v-model="contact"
            name="contact"
            label="手机/微信"
            placeholder="手机号或微信号"
            required
            :rules="[
              { required: true, message: '请填写手机号或微信号' },
              { pattern: contactPattern, message: '格式不正确' },
            ]"
          />
          <van-field
            v-model="remark"
            name="remark"
            label="留言"
            type="textarea"
            rows="2"
            autosize
            placeholder="选填：期望薪资、可到岗时间等"
          />
        </van-cell-group>

        <div class="submit-btn-wrap">
          <van-button
            round
            block
            type="danger"
            native-type="submit"
            :loading="submitting"
          >
            提交意向（{{ favoriteJobs.length }} 个岗位）
          </van-button>
          <p class="privacy-note">
            提交即同意我们收集你的姓名与联系方式，仅用于招聘联系
          </p>
        </div>
      </van-form>
    </template>
  </div>
</template>

<style scoped>
.block {
  margin-top: 12px;
}

.submit-btn-wrap {
  margin: 20px 16px;
}

.privacy-note {
  margin: 10px 4px 0;
  font-size: 12px;
  color: var(--van-text-color-3);
  text-align: center;
}
</style>

<route lang="json5">
{
  name: 'Submit',
}
</route>
