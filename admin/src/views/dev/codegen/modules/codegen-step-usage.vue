<!-- 代码生成向导：步骤「字段用途」 -->
<template>
  <div class="codegen-body">
    <ElAlert v-if="businessFields.length === 0" type="warning" :closable="false" show-icon title="请先在上一步完成数据表配置。" />
    <ElTable v-else :data="businessFields" border size="small" class="codegen-field-table">
      <ElTableColumn label="字段" min-width="140">
        <template #default="{ row }">
          <div class="field-name-cell">
            <span>{{ row.name }}</span>
            <ElTag v-if="row.kind === 'pk'" size="small" type="warning" effect="plain">主键</ElTag>
            <ElTag v-else-if="row.kind === 'tree'" size="small" type="success" effect="plain">树状</ElTag>
            <ElTag v-else-if="row.kind === 'base'" size="small" type="info" effect="plain">公共</ElTag>
          </div>
        </template>
      </ElTableColumn>
      <ElTableColumn prop="label" label="注释" min-width="140" />
      <ElTableColumn label="表单控件" min-width="170">
        <template #default="{ row }">
          <div class="inline-cell">
            <ElSelect v-model="usageState[row.name].control" size="small" class="grow"
              :disabled="row.formLocked || (!usageState[row.name].create && !usageState[row.name].edit)"
              @change="(val: string) => onControlChange(row.name, val)">
              <ElOption v-for="item in FORM_CONTROL_OPTIONS" :key="item.value" :label="item.label"
                :value="item.value" />
            </ElSelect>
            <ElInputNumber v-if="usageState[row.name].control === 'upload' && isMultiUploadField(row)"
              v-model="usageState[row.name].uploadLimit" size="small" :min="1" :max="20" controls-position="right"
              class="upload-limit"
              :disabled="row.formLocked || (!usageState[row.name].create && !usageState[row.name].edit)" />
          </div>
        </template>
      </ElTableColumn>
      <ElTableColumn label="搜索" min-width="150">
        <template #default="{ row }">
          <ElSelect :model-value="searchModeOf(row)" size="small"
            :disabled="!row.searchSupported || usageState[row.name].control === 'upload'"
            @update:model-value="(val: string) => onSearchModeChange(row, val)">
            <ElOption label="不搜索" value="off" />
            <ElOption v-for="item in SEARCH_MODE_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
          </ElSelect>
        </template>
      </ElTableColumn>
      <ElTableColumn label="表格" min-width="80" align="center">
        <template #default="{ row }">
          <ElSwitch v-model="usageState[row.name].table" size="small" />
        </template>
      </ElTableColumn>
      <ElTableColumn label="新增" min-width="80" align="center">
        <template #default="{ row }">
          <ElSwitch v-model="usageState[row.name].create" size="small" :disabled="row.formLocked" />
        </template>
      </ElTableColumn>
      <ElTableColumn label="编辑" min-width="80" align="center">
        <template #default="{ row }">
          <ElSwitch v-model="usageState[row.name].edit" size="small" :disabled="row.formLocked" />
        </template>
      </ElTableColumn>
      <ElTableColumn label="默认值" min-width="140">
        <template #default="{ row }">
          <ElInput v-model="usageState[row.name].formDefault" size="small" :placeholder="defaultPlaceholder(row.type)"
            :disabled="row.formLocked || !usageState[row.name].create" />
        </template>
      </ElTableColumn>
      <ElTableColumn label="绑定字典" min-width="140">
        <template #default="{ row }">
          <ElSelect v-model="usageState[row.name].dict" size="small" clearable filterable placeholder="不绑定"
            :disabled="row.formLocked || row.kind === 'base'" @change="(val: string) => onDictChange(row.name, val)">
            <ElOption v-for="item in dictTypes" :key="item.dictType" :label="`${item.dictName}（${item.dictType}）`"
              :value="item.dictType" />
          </ElSelect>
        </template>
      </ElTableColumn>
    </ElTable>
  </div>
</template>

<script setup lang="ts">
import {
  defaultPlaceholder,
  FORM_CONTROL_OPTIONS,
  isMultiUploadField,
  type BusinessFieldRow,
  type UsageToggle
} from './codegen-shared'

/** 搜索列下拉选项：「off = 不搜索」，selectMultiple 为 UI 层合并项（映射到 searchControl=select + searchMultiple） */
const SEARCH_MODE_OPTIONS = [
  { value: 'input', label: '输入框' },
  { value: 'select', label: '下拉选择' },
  { value: 'selectMultiple', label: '下拉多选' },
  { value: 'date', label: '日期选择' },
  { value: 'daterange', label: '日期范围' }
] as const

const props = defineProps<{
  businessFields: BusinessFieldRow[]
  usageState: Record<string, UsageToggle>
  dictTypes: Api.DevCodegen.DictTypeOption[]
}>()

/** 读取：usageState → 搜索列下拉当前值；上传控件固定不搜索 */
function searchModeOf(row: BusinessFieldRow): string {
  const state = props.usageState[row.name]
  if (!state || !state.search || state.control === 'upload') return 'off'
  if (state.searchControl === 'select' && state.searchMultiple) return 'selectMultiple'
  return state.searchControl
}

/** 表单控件切到上传时关闭搜索 */
function onControlChange(name: string, val: string) {
  const state = props.usageState[name]
  if (!state || val !== 'upload') return
  state.search = false
}

/** 写入：搜索列下拉选择 → usageState（off 关闭搜索，其余开启并写入控件类型） */
function onSearchModeChange(row: BusinessFieldRow, val: string) {
  const state = props.usageState[row.name]
  if (!state) return
  if (val === 'off') {
    state.search = false
    return
  }
  state.search = true
  if (val === 'selectMultiple') {
    state.searchControl = 'select'
    state.searchMultiple = true
  } else {
    state.searchControl = val
    if (val !== 'select') state.searchMultiple = false
  }
}

function onDictChange(name: string, dict: string) {
  const state = props.usageState[name]
  if (!state || !dict) return
  state.control = 'select'
  state.searchControl = 'select'
}
</script>

<style scoped>
.codegen-body {
  min-height: 420px;
}

.codegen-field-table {
  margin-top: 12px;
  width: 100%;
}

.codegen-field-table :deep(.el-table__header th) {
  font-weight: 600;
  color: var(--el-text-color-primary);
  background: var(--el-fill-color-lighter);
}

.codegen-field-table :deep(.el-table__header),
.codegen-field-table :deep(.el-table__body) {
  table-layout: fixed;
  width: 100% !important;
}

.field-name-cell,
.inline-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}

.inline-cell .grow {
  flex: 1;
  min-width: 0;
}

.upload-limit {
  width: 76px;
  flex-shrink: 0;
}
</style>
