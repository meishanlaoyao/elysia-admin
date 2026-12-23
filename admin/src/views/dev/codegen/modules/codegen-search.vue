<template>
  <div class="codegen-search">
    <ArtSearchBar ref="searchBarRef" v-model="formData" :items="formItems" :rules="rules" @reset="handleReset"
      @search="handleSearch" />
  </div>
</template>

<script setup lang="ts">
interface Props {
  modelValue: Record<string, any>
}
interface Emits {
  (e: 'update:modelValue', value: Record<string, any>): void
  (e: 'search', params: Record<string, any>): void
  (e: 'reset'): void
}
const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const searchBarRef = ref()
const formData = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
})

const rules = {}

const formItems = computed(() => [
  {
    label: '模块标识',
    key: 'slug',
    type: 'input',
    placeholder: '请输入模块标识',
    clearable: true
  },
  {
    label: '中文名',
    key: 'tag',
    type: 'input',
    placeholder: '请输入模块中文名',
    clearable: true
  },
  {
    label: '生成模式',
    key: 'mode',
    type: 'select',
    props: {
      placeholder: '请选择生成模式',
      clearable: true,
      options: [
        { label: '完整生成', value: 'full' },
        { label: '仅Schema', value: 'schema' }
      ]
    }
  },
  {
    label: '数据类型',
    key: 'menuType',
    type: 'select',
    props: {
      placeholder: '请选择数据类型',
      clearable: true,
      options: [
        { label: '列表', value: 'list' },
        { label: '树状', value: 'tree' }
      ]
    }
  }
])

function handleReset() {
  emit('reset')
}

async function handleSearch() {
  await searchBarRef.value.validate()
  emit('search', formData.value)
}
</script>

<style scoped lang="scss">
.codegen-search {
  :deep(.el-form-item__label) {
    color: var(--art-gray-600);
    font-weight: 500;
  }
}
</style>