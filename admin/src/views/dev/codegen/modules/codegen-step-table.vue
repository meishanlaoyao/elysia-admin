<!-- 代码生成向导：步骤「数据表」（新建字段设计器 / 选择已有 Schema） -->
<template>
  <div class="codegen-body">
    <!-- 来源切换：分段式选择器（仅生成 Schema 时只有新建表一种来源，整体隐藏） -->
    <div v-if="form.mode === 'full'" class="source-switch">
      <div class="source-switch__item" :class="{ 'is-active': form.source === 'new' }" @click="form.source = 'new'">
        <ArtSvgIcon icon="ri:add-box-line" />
        <span>新建表</span>
      </div>
      <div class="source-switch__item" :class="{ 'is-active': form.source === 'existing' }"
        @click="form.source = 'existing'">
        <ArtSvgIcon icon="ri:database-2-line" />
        <span>选择已有 Schema</span>
      </div>
    </div>

    <!-- 新建：字段设计器（主键可编辑；树状 / BaseSchema 公共字段以锁定行展示） -->
    <template v-if="form.source === 'new'">
      <div class="codegen-file-bar">
        <!-- Schema 模式：模块标识窄输入框，表名 / 主键实时联动 -->
        <template v-if="form.mode === 'schema'">
          <span class="codegen-file-bar__label">模块标识</span>
          <ElInput v-model="form.slug" size="small" class="codegen-file-bar__slug" placeholder="例如 business-goods" />
        </template>
        <span class="codegen-file-path">
          表：{{ snakeName }} · 主键：{{ pkDisplay }}（bigserial）
        </span>
        <div class="codegen-file-bar__actions">
          <ElButton size="small" plain class="codegen-file-bar__btn" @click="openBatchPreset">
            <ArtSvgIcon icon="ri:file-list-3-line" class="codegen-file-bar__btn-icon" />
            批量添加
          </ElButton>
          <ElButton size="small" type="primary" class="codegen-file-bar__btn" @click="addField">
            <ArtSvgIcon icon="ri:add-line" class="codegen-file-bar__btn-icon" />
            添加字段
          </ElButton>
        </div>
      </div>
      <CodegenBatchPresetDialog v-model:visible="batchVisible" :pk-name="pkDisplay" :menu-type="form.menuType"
        :used-names="usedFieldNames" @confirm="onBatchConfirm" />
      <ElTable :data="designerRows" border size="small" class="codegen-field-table" :row-class-name="designerRowClass">
        <ElTableColumn label="预设组合" min-width="150">
          <template #default="{ row }">
            <span v-if="row.locked || row.isPk" class="field-dash">—</span>
            <ElSelect v-else v-model="row.preset" size="small" clearable filterable placeholder="自定义"
              popper-class="codegen-preset-popper" @change="(val: string) => applyPreset(row, val || '')">
              <ElOptionGroup v-for="group in GROUPED_FIELD_PRESETS" :key="group.value" :label="group.label">
                <ElOption v-for="item in group.items" :key="item.value" :label="item.label" :value="item.value">
                  <div class="preset-option">
                    <span class="preset-option__title">{{ item.label }}</span>
                    <span class="preset-option__desc">{{ item.desc }}</span>
                  </div>
                </ElOption>
              </ElOptionGroup>
            </ElSelect>
          </template>
        </ElTableColumn>
        <ElTableColumn label="字段名（别名）" min-width="160">
          <template #default="{ row }">
            <div v-if="row.isPk" class="field-name-cell">
              <ElInput v-model="pkNameInput" size="small" />
              <ElTag size="small" type="warning" effect="plain">主键</ElTag>
            </div>
            <div v-else-if="row.locked" class="field-locked">
              <ArtSvgIcon icon="ri:lock-line" class="field-locked__icon" />
              <span class="field-locked__name">{{ row.name }}</span>
              <ElTag size="small" effect="plain" :type="row.tagType">{{ row.tag }}</ElTag>
            </div>
            <ElInput v-else v-model="row.name" size="small" placeholder="字段别名" />
          </template>
        </ElTableColumn>
        <ElTableColumn label="数据库列名" min-width="140">
          <template #default="{ row }">
            <span class="field-col-name">{{ rowColumnName(row) }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="中文注释" min-width="140">
          <template #default="{ row }">
            <span v-if="row.locked || row.isPk" class="field-locked__text">{{ row.label }}</span>
            <ElInput v-else v-model="row.label" size="small" placeholder="字段注释" />
          </template>
        </ElTableColumn>
        <ElTableColumn label="类型" min-width="168">
          <template #default="{ row }">
            <ElTag v-if="row.locked || row.isPk" size="small" type="info" effect="plain" class="field-type-tag">
              {{ row.typeLabel }}
            </ElTag>
            <ElSelect v-else v-model="row.type" size="small" popper-class="codegen-type-popper"
              @change="() => onTypeChange(row)">
              <ElOptionGroup v-for="group in FIELD_TYPE_GROUPS" :key="group.label" :label="group.label">
                <ElOption v-for="t in group.options" :key="t.value" :label="t.label" :value="t.value">
                  <div class="type-option">
                    <span class="type-option__name">{{ t.label }}</span>
                    <span class="type-option__hint">{{ t.hint }}</span>
                  </div>
                </ElOption>
              </ElOptionGroup>
            </ElSelect>
          </template>
        </ElTableColumn>
        <ElTableColumn label="长度/精度" min-width="148">
          <template #default="{ row }">
            <span v-if="row.locked || row.isPk" class="field-dash">—</span>
            <div v-else-if="isDecimalType(row.type)" class="field-decimal-params">
              <ElInputNumber v-model="row.precision" size="small" :min="1" :max="38" controls-position="right"
                class="field-length-input" />
              <span class="field-decimal-params__sep">,</span>
              <ElInputNumber v-model="row.scale" size="small" :min="0" :max="18" controls-position="right"
                class="field-length-input" />
            </div>
            <ElInputNumber v-else-if="isLengthType(row.type)" v-model="row.length" size="small" :min="1" :max="1024"
              controls-position="right" class="field-length-input" />
            <span v-else class="field-dash">—</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="默认值" min-width="120">
          <template #default="{ row }">
            <span v-if="row.locked || row.isPk" class="field-dash">—</span>
            <ElInput v-else v-model="row.schemaDefault" size="small" :placeholder="defaultPlaceholder(row.type)" />
          </template>
        </ElTableColumn>
        <ElTableColumn label="必填" width="60" align="center">
          <template #default="{ row }">
            <span v-if="row.locked || row.isPk" class="field-dash">—</span>
            <ElSwitch v-else v-model="row.required" size="small" />
          </template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="60" align="center">
          <template #default="{ row }">
            <ElButton v-if="!row.locked && !row.isPk" type="danger" link size="small" @click="removeField(row)">删除
            </ElButton>
            <span v-else class="field-dash">—</span>
          </template>
        </ElTableColumn>
      </ElTable>
    </template>

    <!-- 已有：选择 Schema（紧凑选择栏 + 只读字段结构预览） -->
    <template v-else>
      <div class="schema-bar">
        <span class="schema-bar__label">Schema 文件</span>
        <ElSelect v-model="form.schema" filterable placeholder="请选择 database/schema 下的文件" class="schema-bar__select"
          @change="(name: string) => emit('schema-change', name)">
          <ElOption v-for="item in schemaList" :key="item" :label="item" :value="item" />
        </ElSelect>
      </div>
      <ElTable v-if="schemaDisplayRows.length > 0" :data="schemaDisplayRows" border size="small"
        class="codegen-field-table" :row-class-name="designerRowClass">
        <ElTableColumn label="字段名" min-width="200">
          <template #default="{ row }">
            <div class="field-locked">
              <ArtSvgIcon v-if="row.locked" icon="ri:lock-line" class="field-locked__icon" />
              <span class="field-locked__name">{{ row.name }}</span>
              <ElTag v-if="row.isPk" size="small" type="warning" effect="plain">主键</ElTag>
              <ElTag v-else-if="row.locked" size="small" type="info" effect="plain">公共</ElTag>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn label="数据库列名" min-width="200">
          <template #default="{ row }">
            <span class="field-col-name">{{ toSnakeCase(row.name) }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="label" label="中文注释" min-width="200" />
        <ElTableColumn label="类型" min-width="200">
          <template #default="{ row }">
            <ElTag size="small" type="info" effect="plain" class="field-type-tag">{{ row.typeLabel }}</ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="默认值" min-width="120">
          <template #default="{ row }">
            <span v-if="row.schemaDefault" class="field-col-name">{{ row.schemaDefault }}</span>
            <span v-else class="field-dash">—</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="必填" width="60" align="center">
          <template #default="{ row }">
            <span v-if="row.required" class="field-required-text">是</span>
            <span v-else class="field-dash">—</span>
          </template>
        </ElTableColumn>
      </ElTable>
      <ElEmpty v-else :description="form.schema ? '该 Schema 暂无字段信息' : '选择 Schema 后展示字段结构'" />
    </template>
  </div>
</template>

<script setup lang="ts">
import ArtSvgIcon from '@/components/core/base/art-svg-icon/index.vue'
import CodegenBatchPresetDialog from './codegen-batch-preset-dialog.vue'
import {
  BASE_FIELD_NAMES,
  BASE_FIELD_ROWS,
  FIELD_PRESETS,
  FIELD_TYPE_GROUPS,
  GROUPED_FIELD_PRESETS,
  defaultPlaceholder,
  derivePkName,
  isDecimalType,
  isLengthType,
  toSnakeCase,
  type CodegenWizardForm,
  type DesignerRow
} from './codegen-shared'

const props = defineProps<{
  form: CodegenWizardForm
  schemaList: string[]
  schemaFields: Api.DevCodegen.SchemaFieldInfo[]
}>()

const emit = defineEmits<{
  (e: 'schema-change', name: string): void
}>()

const snakeName = computed(() => (props.form.slug || 'xxx').replace(/-/g, '_'))

const pkName = computed(() => derivePkName(props.form.slug))

/** 实际生效的主键名：管理员自定义 > slug 推导默认值 */
const pkDisplay = computed(() => props.form.tableConfig?.pkName?.trim() || pkName.value)

/** 主键名编辑：未自定义时直接插入 slug 推导的默认值（真实值而非占位提示） */
const pkNameInput = computed({
  get: () => props.form.tableConfig?.pkName?.trim() || pkName.value,
  set: (v: string) => {
    if (props.form.tableConfig) props.form.tableConfig.pkName = v.trim()
  }
})

/** 表格「数据库列名」列展示值 */
function rowColumnName(row: DesignerRow): string {
  const name = row.isPk ? pkDisplay.value : row.name
  return name ? toSnakeCase(name) : '—'
}

const flashRow = ref<DesignerRow | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | undefined

const PRESET_DEFAULT_NAMES = new Set<string>(
  FIELD_PRESETS.flatMap((item) => ('defaultName' in item ? [item.defaultName] : []))
)
const PRESET_DEFAULT_LABELS = new Set<string>(FIELD_PRESETS.map((item) => item.defaultLabel))
const PRESET_SCHEMA_DEFAULTS = new Set<string>(
  FIELD_PRESETS.flatMap((item) => ('schemaDefault' in item ? [item.schemaDefault] : []))
)

/** 选择预设组合：写入类型与参数；空字段名 / 注释或仍是预设默认值时带上新默认值，并闪一下当前行 */
function applyPreset(row: DesignerRow, presetKey: string) {
  if (!presetKey) {
    row.preset = undefined
    return
  }
  const preset = FIELD_PRESETS.find((item) => item.value === presetKey)
  if (!preset) return
  row.preset = preset.value
  row.type = preset.type
  row.length = 'length' in preset ? preset.length : undefined
  row.precision = 'precision' in preset ? preset.precision : undefined
  row.scale = 'scale' in preset ? preset.scale : undefined
  if ('defaultName' in preset && (!row.name || PRESET_DEFAULT_NAMES.has(row.name))) row.name = preset.defaultName
  if (!row.label || PRESET_DEFAULT_LABELS.has(row.label)) row.label = preset.defaultLabel
  if ('schemaDefault' in preset) row.schemaDefault = preset.schemaDefault
  else if (!row.schemaDefault || PRESET_SCHEMA_DEFAULTS.has(row.schemaDefault)) row.schemaDefault = ''
  flashRow.value = row
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => {
    flashRow.value = null
  }, 700)
}

/** 手动改类型时取消预设，并补齐该类型需要的默认参数 */
function onTypeChange(row: DesignerRow) {
  row.preset = undefined
  if (isLengthType(row.type) && !row.length) row.length = row.type === 'char' ? 1 : 255
  if (isDecimalType(row.type)) {
    if (!row.precision) row.precision = 10
    if (row.scale == null) row.scale = 2
  }
}

/** 字段设计器展示行：主键（名可编辑）+ 业务字段（可编辑）+ 树状附加 + BaseSchema 公共字段（锁定） */
const designerRows = computed<DesignerRow[]>(() => {
  const rows: DesignerRow[] = [
    { name: pkDisplay.value, label: '主键ID', typeLabel: 'bigserial', isPk: true, tag: '主键', tagType: 'warning' }
  ]
  for (const field of props.form.tableConfig?.fields ?? []) rows.push(field)
  if (props.form.menuType === 'tree') {
    rows.push(
      { name: 'parentId', label: '父级ID', typeLabel: 'bigint', locked: true, tag: '树状', tagType: 'success' },
      { name: 'sort', label: '排序', typeLabel: 'integer', locked: true, tag: '树状', tagType: 'success' }
    )
  }
  for (const base of BASE_FIELD_ROWS) rows.push({ ...base, locked: true, tag: '公共', tagType: 'info' })
  return rows
})

/** 锁定行置灰；刚应用预设的行短暂高亮 */
function designerRowClass({ row }: { row: DesignerRow }): string {
  if (row.locked) return 'designer-row--locked'
  if (flashRow.value === row) return 'designer-row--flash'
  return ''
}

/** 已有 Schema 模式：只读展示字段结构（解析字段 + BaseSchema 公共字段，主键 / 公共打标） */
const schemaDisplayRows = computed(() => {
  const rows = props.schemaFields.map((f) => ({
    name: f.name,
    label: f.label,
    typeLabel: f.drizzleType,
    schemaDefault: f.schemaDefault,
    required: f.isRequired,
    isPk: f.isPrimaryKey,
    locked: !f.isPrimaryKey && BASE_FIELD_NAMES.has(f.name)
  }))
  // Schema 文件以 ...BaseSchema 继承公共字段，解析器会跳过该行，这里补齐展示
  const names = new Set(rows.map((r) => r.name))
  for (const base of BASE_FIELD_ROWS) {
    if (!names.has(base.name)) {
      rows.push({ ...base, schemaDefault: undefined, required: false, isPk: false, locked: true })
    }
  }
  return rows
})

function addField() {
  props.form.tableConfig?.fields.push({
    name: '',
    label: '',
    type: 'varchar',
    preset: undefined,
    length: 255,
    schemaDefault: '',
    required: false
  })
}

const batchVisible = ref(false)

/** 已有业务字段名（批量添加时避免重名） */
const usedFieldNames = computed(() =>
  (props.form.tableConfig?.fields ?? []).map((item) => item.name).filter(Boolean)
)

function openBatchPreset() {
  batchVisible.value = true
}

/** 批量添加回调：追加预设生成的业务字段 */
function onBatchConfirm(fields: Api.DevCodegen.FieldConfig[]) {
  props.form.tableConfig?.fields.push(...fields)
}

/** 删除业务字段行（按行对象定位，锁定行不参与） */
function removeField(row: Api.DevCodegen.FieldConfig) {
  const idx = props.form.tableConfig?.fields.indexOf(row) ?? -1
  if (idx > -1) props.form.tableConfig?.fields.splice(idx, 1)
}
</script>

<style scoped>
.codegen-body {
  min-height: 420px;
}

.source-switch {
  display: inline-flex;
  gap: 4px;
  padding: 4px;
  margin-bottom: 14px;
  background: var(--el-fill-color-lighter);
  border-radius: 10px;
}

.source-switch__item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 18px;
  font-size: 13px;
  color: var(--el-text-color-regular);
  cursor: pointer;
  border-radius: 8px;
  transition: all 0.2s ease;
}

.source-switch__item:hover {
  color: var(--el-color-primary);
}

.source-switch__item.is-active {
  font-weight: 600;
  color: var(--el-color-primary);
  background: var(--el-bg-color);
  box-shadow: 0 1px 4px rgb(0 0 0 / 8%);
}

.schema-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.schema-bar__label {
  flex-shrink: 0;
  font-size: 13px;
  color: var(--el-text-color-regular);
}

.schema-bar__select {
  width: 380px;
}

.codegen-field-table {
  margin-top: 12px;
}

.codegen-field-table :deep(.el-table__header th) {
  font-weight: 600;
  color: var(--el-text-color-primary);
  background: var(--el-fill-color-lighter);
}

.codegen-field-table :deep(.el-table__row.designer-row--locked) {
  --el-table-tr-bg-color: var(--el-fill-color-lighter);
  --el-table-row-hover-bg-color: var(--el-fill-color-lighter);
}

.codegen-field-table :deep(.el-table__row.designer-row--flash) {
  --el-table-tr-bg-color: var(--el-color-primary-light-9);
  --el-table-row-hover-bg-color: var(--el-color-primary-light-8);
  animation: codegen-preset-flash 0.7s ease;
}

@keyframes codegen-preset-flash {
  0% {
    filter: brightness(1);
  }

  35% {
    filter: brightness(0.97);
  }

  100% {
    filter: brightness(1);
  }
}

.field-locked {
  display: flex;
  align-items: center;
  gap: 6px;
}

.field-name-cell {
  display: flex;
  align-items: center;
  gap: 6px;

  .el-input {
    flex: 1;
  }
}

.field-col-name {
  font-family: var(--el-font-family-mono, monospace);
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.field-locked__icon {
  flex-shrink: 0;
  font-size: 13px;
  color: var(--el-text-color-placeholder);
}

.field-locked__name {
  font-family: var(--el-font-family-mono, monospace);
  font-size: 12.5px;
  color: var(--el-text-color-regular);
}

.field-locked__text {
  font-size: 12.5px;
  color: var(--el-text-color-secondary);
}

.field-type-tag {
  font-family: var(--el-font-family-mono, monospace);
}

.field-dash {
  color: var(--el-text-color-placeholder);
}

.field-required-text {
  font-size: 12px;
  color: var(--el-text-color-regular);
}

.codegen-field-table :deep(.field-length-input.el-input-number) {
  width: 100%;
}

.field-decimal-params {
  display: flex;
  align-items: center;
  gap: 4px;
}

.field-decimal-params__sep {
  color: var(--el-text-color-placeholder);
}

.codegen-file-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  margin-bottom: 4px;
  background: var(--el-fill-color-lighter);
  border-radius: 8px;
}

.codegen-file-path {
  flex: 1;
  overflow: hidden;
  font-family: var(--el-font-family-mono, monospace);
  font-size: 12px;
  color: var(--el-text-color-secondary);
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Schema 模式：模块标识窄输入框（固定 200px，禁止拉伸） */
.codegen-file-bar__label {
  flex-shrink: 0;
  font-size: 13px;
  color: var(--el-text-color-regular);
}

.codegen-file-bar__slug {
  flex: 0 0 200px;
  width: 200px;
}

.codegen-file-bar__actions {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
}

.codegen-file-bar__btn {
  font-weight: 500;
}

.codegen-file-bar__btn-icon {
  margin-right: 4px;
  font-size: 14px;
}
</style>

<style lang="scss">
/* 覆盖全局 .el-select-dropdown__item { height/line-height: 34px !important }，否则描述会被裁掉 */
.el-select__popper.codegen-preset-popper:not(.el-tree-select__popper),
.el-select__popper.codegen-type-popper:not(.el-tree-select__popper) {
  .el-select-dropdown__list .el-select-dropdown__item {
    height: auto !important;
    padding: 8px 12px !important;
    overflow: visible !important;
    line-height: 1.35 !important;
    white-space: normal !important;
  }
}

.codegen-preset-popper {
  min-width: 280px !important;

  .preset-option {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .preset-option__title {
    display: block;
    font-size: 13px;
    line-height: 1.35;
    color: var(--el-text-color-primary);
  }

  .preset-option__desc {
    display: block;
    overflow: hidden;
    font-size: 12px;
    line-height: 1.35;
    color: var(--el-text-color-secondary);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.codegen-type-popper {
  min-width: 260px !important;

  .type-option {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    min-width: 0;
  }

  .type-option__name {
    font-size: 13px;
    line-height: 1.35;
    color: var(--el-text-color-primary);
  }

  .type-option__hint {
    overflow: hidden;
    font-size: 12px;
    line-height: 1.35;
    color: var(--el-text-color-secondary);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>