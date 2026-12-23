<!-- 代码生成向导：批量添加预设字段弹窗（左侧分组锚点 + 右侧分组列表 + 搜索过滤 + 整组勾选） -->
<template>
  <ElDialog v-model="dialogVisible" title="批量添加预设字段" width="860px" align-center>
    <div class="batch-preset-toolbar">
      <ElInput v-model="batchKeyword" size="small" clearable placeholder="搜索：名称 / 字段 / 说明" class="batch-preset-search">
        <template #prefix>
          <ArtSvgIcon icon="ri:search-line" />
        </template>
      </ElInput>
      <ElCheckbox :model-value="batchAllChecked" :indeterminate="batchIndeterminate" @change="toggleBatchAll">全选
      </ElCheckbox>
      <span class="batch-preset-toolbar__count">已选 {{ batchSelected.length }} 项</span>
    </div>
    <div class="batch-preset-body">
      <nav class="batch-preset-nav">
        <div v-for="group in filteredPresetGroups" :key="group.value" class="batch-preset-nav__item"
          :class="{ 'is-active': activeGroupValue === group.value }" @click="scrollToGroup(group.value)">
          <span class="batch-preset-nav__label">{{ group.label }}</span>
          <span class="batch-preset-nav__count">{{ group.items.length }}</span>
        </div>
        <div v-if="filteredPresetGroups.length === 0" class="batch-preset-nav__empty">无匹配分组</div>
      </nav>
      <div ref="batchBodyRef" class="batch-preset-list" @scroll="syncActiveGroupOnScroll">
        <section v-for="group in filteredPresetGroups" :key="group.value" class="batch-preset-group"
          :data-group="group.value">
          <div class="batch-preset-group__header">
            <ElCheckbox class="batch-preset-group__check" :model-value="groupAllChecked(group)"
              :indeterminate="groupIndeterminate(group)" @change="(val) => toggleGroup(group, val)">{{ group.label }}
            </ElCheckbox>
            <span class="batch-preset-group__count">{{ group.items.length }} 项</span>
          </div>
          <ElCheckboxGroup v-model="batchSelected" class="batch-preset-grid">
            <ElCheckbox v-for="item in group.items" :key="item.value" :value="item.value" class="batch-preset-item">
              <span class="batch-preset-item__title">{{ item.label }}</span>
              <span class="batch-preset-item__desc">{{ item.desc }}</span>
            </ElCheckbox>
          </ElCheckboxGroup>
        </section>
        <ElEmpty v-if="filteredPresetGroups.length === 0" description="没有匹配的预设字段" :image-size="72" />
      </div>
    </div>
    <template #footer>
      <ElButton @click="dialogVisible = false">取消</ElButton>
      <ElButton type="primary" @click="confirmBatchPreset">添加</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import ArtSvgIcon from '@/components/core/base/art-svg-icon/index.vue'
import {
  BASE_FIELD_ROWS,
  FIELD_PRESETS,
  GROUPED_FIELD_PRESETS,
  type PresetGroupView
} from './codegen-shared'

defineOptions({ name: 'CodegenBatchPresetDialog' })

const props = defineProps<{
  visible: boolean
  /** 主键字段名（批量添加时避开重名） */
  pkName: string
  /** 数据类型：树状时避开 parentId / sort */
  menuType?: string
  /** 已有业务字段名（生成不重复字段名） */
  usedNames: string[]
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'confirm', fields: Api.DevCodegen.FieldConfig[]): void
}>()

const dialogVisible = computed({
  get: () => props.visible,
  set: (v: boolean) => emit('update:visible', v)
})

const batchKeyword = ref('')
const batchSelected = ref<string[]>([])
const batchBodyRef = ref<HTMLElement>()
/** 当前高亮的分组锚点 */
const activeGroupValue = ref('')

/** 弹窗打开时重置搜索与勾选，并回到列表顶部 */
watch(
  () => props.visible,
  (v) => {
    if (v) {
      batchKeyword.value = ''
      batchSelected.value = []
      nextTick(() => {
        if (batchBodyRef.value) batchBodyRef.value.scrollTop = 0
      })
    }
  }
)

/** 按关键词过滤后的分组（匹配名称 / 字段名 / 说明） */
const filteredPresetGroups = computed<PresetGroupView[]>(() => {
  const kw = batchKeyword.value.trim().toLowerCase()
  if (!kw) return GROUPED_FIELD_PRESETS
  return GROUPED_FIELD_PRESETS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) =>
        item.label.toLowerCase().includes(kw) ||
        item.value.toLowerCase().includes(kw) ||
        ('defaultName' in item ? item.defaultName : '').toLowerCase().includes(kw) ||
        item.desc.toLowerCase().includes(kw)
    )
  })).filter((group) => group.items.length > 0)
})

/** 当前可见（过滤后）的预设，全选按可见范围计算 */
const visiblePresets = computed(() => filteredPresetGroups.value.flatMap((group) => group.items))

/** 分组列表变化（如搜索过滤）时，高亮项回退到第一个分组 */
watch(
  filteredPresetGroups,
  (groups) => {
    if (!groups.some((group) => group.value === activeGroupValue.value)) {
      activeGroupValue.value = groups[0]?.value ?? ''
    }
  },
  { immediate: true }
)

/** 点击左侧锚点：右侧列表瞬间滚动到对应分组 */
function scrollToGroup(value: string) {
  activeGroupValue.value = value
  const el = batchBodyRef.value?.querySelector<HTMLElement>(`[data-group="${value}"]`)
  el?.scrollIntoView({ block: 'start' })
}

/** 右侧列表滚动时联动高亮：取顶部最近的分组 */
function syncActiveGroupOnScroll() {
  const body = batchBodyRef.value
  if (!body) return
  const bodyTop = body.getBoundingClientRect().top
  let current = ''
  for (const group of filteredPresetGroups.value) {
    const el = body.querySelector<HTMLElement>(`[data-group="${group.value}"]`)
    if (el && el.getBoundingClientRect().top - bodyTop <= 40) current = group.value
  }
  if (current) activeGroupValue.value = current
}

const batchAllChecked = computed(
  () => visiblePresets.value.length > 0 && visiblePresets.value.every((item) => batchSelected.value.includes(item.value))
)

const batchIndeterminate = computed(() => {
  const count = visiblePresets.value.filter((item) => batchSelected.value.includes(item.value)).length
  return count > 0 && count < visiblePresets.value.length
})

/** 全选：将当前可见预设整体加入 / 移出已选集合 */
function toggleBatchAll(checked: boolean | string | number) {
  const values = visiblePresets.value.map((item) => item.value)
  if (checked) {
    batchSelected.value = [...new Set([...batchSelected.value, ...values])]
  } else {
    const exclude = new Set<string>(values)
    batchSelected.value = batchSelected.value.filter((v) => !exclude.has(v))
  }
}

function groupAllChecked(group: PresetGroupView) {
  return group.items.every((item) => batchSelected.value.includes(item.value))
}

function groupIndeterminate(group: PresetGroupView) {
  const count = group.items.filter((item) => batchSelected.value.includes(item.value)).length
  return count > 0 && count < group.items.length
}

/** 分组头勾选：整组加入 / 移出已选集合 */
function toggleGroup(group: PresetGroupView, checked: boolean | string | number) {
  const values = group.items.map((item) => item.value)
  if (checked) {
    batchSelected.value = [...new Set([...batchSelected.value, ...values])]
  } else {
    const exclude = new Set<string>(values)
    batchSelected.value = batchSelected.value.filter((v) => !exclude.has(v))
  }
}

/** 主键 / 树状 / 公共字段占用的名字，批量添加时避开 */
function reservedFieldNames(): Set<string> {
  const names = new Set<string>([props.pkName, ...BASE_FIELD_ROWS.map((item) => item.name)])
  if (props.menuType === 'tree') {
    names.add('parentId')
    names.add('sort')
  }
  return names
}

/** 生成不重复的字段名：重名时追加序号，例如 name → name2 */
function uniqueFieldName(base: string, used: Set<string>): string {
  if (!used.has(base)) return base
  let i = 2
  while (used.has(`${base}${i}`)) i += 1
  return `${base}${i}`
}

/** 由预设生成一条业务字段配置 */
function fieldFromPreset(preset: (typeof FIELD_PRESETS)[number], used: Set<string>): Api.DevCodegen.FieldConfig {
  const baseName = 'defaultName' in preset ? preset.defaultName : preset.value
  const name = uniqueFieldName(baseName, used)
  used.add(name)
  return {
    name,
    label: preset.defaultLabel,
    type: preset.type,
    preset: preset.value,
    length: 'length' in preset ? preset.length : undefined,
    precision: 'precision' in preset ? preset.precision : undefined,
    scale: 'scale' in preset ? preset.scale : undefined,
    schemaDefault: 'schemaDefault' in preset ? preset.schemaDefault : '',
    required: false
  }
}

/** 确认添加：按勾选预设生成字段并抛出；与锁定字段重名的项跳过并提示 */
function confirmBatchPreset() {
  if (batchSelected.value.length === 0) {
    ElMessage.warning('请至少选择一个预设字段')
    return
  }
  const reserved = reservedFieldNames()
  const used = new Set<string>([...reserved, ...props.usedNames])
  const skipped: string[] = []
  const fields: Api.DevCodegen.FieldConfig[] = []
  for (const key of batchSelected.value) {
    const preset = FIELD_PRESETS.find((item) => item.value === key)
    if (!preset) continue
    const baseName = 'defaultName' in preset ? preset.defaultName : preset.value
    if (reserved.has(baseName)) {
      skipped.push(preset.label)
      continue
    }
    fields.push(fieldFromPreset(preset, used))
  }
  if (fields.length > 0) emit('confirm', fields)
  dialogVisible.value = false
  if (skipped.length > 0) ElMessage.warning(`已跳过与锁定字段重名的预设：${skipped.join('、')}`)
}
</script>

<style scoped>
.batch-preset-toolbar {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-bottom: 12px;
  margin-top: 20px;
}

.batch-preset-search {
  width: 260px;
}

.batch-preset-toolbar__count {
  margin-left: auto;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.batch-preset-body {
  display: flex;
  gap: 12px;
  max-height: 480px;
}

/* 左侧分组锚点导航 */
.batch-preset-nav {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: 132px;
  padding: 4px 8px 4px 0;
  overflow: auto;
  border-right: 1px solid var(--el-border-color-lighter);
}

.batch-preset-nav__item {
  display: flex;
  gap: 4px;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px;
  font-size: 13px;
  color: var(--el-text-color-regular);
  cursor: pointer;
  border-radius: 4px;
  transition: background-color 0.2s, color 0.2s;
}

.batch-preset-nav__item:hover {
  background: var(--el-fill-color-light);
}

.batch-preset-nav__item.is-active {
  font-weight: 600;
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}

.batch-preset-nav__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.batch-preset-nav__count {
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 400;
  color: var(--el-text-color-placeholder);
}

.batch-preset-nav__empty {
  padding: 6px 8px;
  font-size: 12px;
  color: var(--el-text-color-placeholder);
}

/* 右侧分组列表（独立滚动） */
.batch-preset-list {
  flex: 1;
  min-width: 0;
  overflow: auto;
}

.batch-preset-group {
  /* 锚点定位时为吸顶的分组头留出空间 */
  scroll-margin-top: 40px;
  margin-bottom: 4px;
}

.batch-preset-group__header {
  position: sticky;
  top: 0;
  /* 高于 Element Plus 复选框自带的 z-index:1（--el-index-normal），避免滚动时字段项复选框穿透吸顶头 */
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 2px 0 6px;
  margin-bottom: 8px;
  background: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.batch-preset-group__check {
  height: 24px;

  :deep(.el-checkbox__label) {
    font-size: 13px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }
}

.batch-preset-group__count {
  font-size: 12px;
  color: var(--el-text-color-placeholder);
}

.batch-preset-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 12px;
  padding-bottom: 10px;
}

.batch-preset-item {
  display: flex;
  align-items: flex-start;
  height: auto;
  margin-right: 0;
  white-space: normal;
}

.batch-preset-item :deep(.el-checkbox__label) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  line-height: 1.35;
  white-space: normal;
}

.batch-preset-item__title {
  font-size: 13px;
  color: var(--el-text-color-primary);
}

.batch-preset-item__desc {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
