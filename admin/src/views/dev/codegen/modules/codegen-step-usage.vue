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
      <ElTableColumn label="表单控件" min-width="140">
        <template #default="{ row }">
          <div class="stack-cell">
            <ElSelect v-model="usageState[row.name].control" size="small"
              :disabled="row.formLocked || (!usageState[row.name].create && !usageState[row.name].edit)">
              <ElOption v-for="item in FORM_CONTROL_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
            </ElSelect>
            <ElInputNumber v-if="usageState[row.name].control === 'upload'" v-model="usageState[row.name].uploadLimit"
              size="small" :min="1" :max="20" controls-position="right" class="upload-limit"
              :disabled="row.formLocked || (!usageState[row.name].create && !usageState[row.name].edit)" />
          </div>
        </template>
      </ElTableColumn>
      <ElTableColumn label="搜索" min-width="140" align="center">
        <template #default="{ row }">
          <div class="stack-cell">
            <ElSwitch v-model="usageState[row.name].search" size="small" :disabled="!row.searchSupported" />
            <ElSelect v-if="row.searchSupported && usageState[row.name].search"
              v-model="usageState[row.name].searchControl" size="small">
              <ElOption v-for="item in SEARCH_CONTROL_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
            </ElSelect>
            <ElCheckbox v-if="row.searchSupported && usageState[row.name].search && usageState[row.name].searchControl === 'select'"
              v-model="usageState[row.name].searchMultiple" size="small">多选</ElCheckbox>
          </div>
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
            :disabled="row.formLocked || row.kind === 'base'"
            @change="(val: string) => onDictChange(row.name, val)">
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
  SEARCH_CONTROL_OPTIONS,
  type BusinessFieldRow,
  type UsageToggle
} from './codegen-shared'

const props = defineProps<{
  businessFields: BusinessFieldRow[]
  usageState: Record<string, UsageToggle>
  dictTypes: Api.DevCodegen.DictTypeOption[]
}>()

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
.stack-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}

.stack-cell {
  flex-direction: column;
  align-items: stretch;
}

.upload-limit {
  width: 100%;
}
</style>
