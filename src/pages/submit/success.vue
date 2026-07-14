<script setup lang="ts">
const router = useRouter()
</script>

<template>
  <div class="success-page">
    <van-icon name="checked" color="#07c160" size="72" />
    <h2 class="success-title">
      提交成功
    </h2>
    <p class="success-desc">
      猎头已收到你的意向岗位，会尽快与你联系，请保持手机畅通
    </p>
    <van-button round type="primary" block @click="router.replace('/')">
      继续浏览岗位
    </van-button>
  </div>
</template>

<style scoped>
.success-page {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 64px 32px 0;
  text-align: center;
}

.success-title {
  margin: 16px 0 8px;
  font-size: 20px;
}

.success-desc {
  color: var(--van-text-color-2);
  font-size: 14px;
  line-height: 1.6;
  margin: 0 0 32px;
}
</style>

<route lang="json5">
{
  name: 'Success',
}
</route>
