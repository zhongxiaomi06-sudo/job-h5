<script setup lang="ts">
import type { JobInput } from '@/api/job'

const props = defineProps<{
  modelValue: JobInput
}>()

const emit = defineEmits<{
  'update:modelValue': [JobInput]
  'submit': []
}>()

const form = computed({
  get: () => props.modelValue,
  set: (v: JobInput) => emit('update:modelValue', v),
})

function parseTagsInput(raw: string): string[] {
  return raw
    .split(/[,，]/)
    .map(t => t.trim())
    .filter(Boolean)
    .slice(0, 10)
}

function tagsInputFromForm(): string {
  return (form.value.tags || []).join('，')
}

function onSubmit() {
  emit('submit')
}
</script>

<template>
  <van-form @submit="onSubmit">
    <van-field
      v-model="form.title"
      label="岗位名称"
      placeholder="高级前端工程师"
      required
      :rules="[{ required: true, message: '请填写岗位名称' }]"
    />
    <van-field
      v-model="form.dept"
      label="部门"
      placeholder="技术部"
      required
      :rules="[{ required: true, message: '请填写部门' }]"
    />
    <van-field v-model="form.location" label="工作地点" placeholder="北京 · 望京" />
    <van-field v-model="form.salary" label="薪资" placeholder="30-50K · 14薪" />
    <van-field
      :model-value="tagsInputFromForm()"
      label="标签"
      placeholder="用逗号分隔，最多 10 个"
      @update:model-value="v => form.tags = parseTagsInput(v)"
    />
    <van-field
      v-model="form.jd"
      label="岗位职责"
      type="textarea"
      rows="3"
      autosize
      placeholder="支持 Markdown"
    />
    <van-field
      v-model="form.requirements"
      label="任职要求"
      type="textarea"
      rows="3"
      autosize
      placeholder="支持 Markdown"
    />
    <van-field
      v-model="form.biz"
      label="业务方向"
      type="textarea"
      rows="2"
      autosize
    />
    <van-field
      v-model="form.team"
      label="团队背景"
      type="textarea"
      rows="2"
      autosize
    />
    <van-field
      v-model="form.company"
      label="公司介绍"
      type="textarea"
      rows="2"
      autosize
    />
    <van-field name="status" label="状态">
      <template #input>
        <van-radio-group v-model="form.status" direction="horizontal">
          <van-radio name="open">
            招聘中
          </van-radio>
          <van-radio name="paused">
            已下架
          </van-radio>
        </van-radio-group>
      </template>
    </van-field>
    <slot />
  </van-form>
</template>

<style scoped>
:deep(.van-field__label) {
  width: 5.5em;
}
</style>
