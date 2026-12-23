<!-- 代码生成向导弹窗：新增 / 编辑 / 预览 三种模式复用；各步骤拆分至 codegen-step-*.vue，预览交付拆分至 codegen-preview-dialog.vue -->
<template>
  <ElDialog v-model="dialogVisible" :title="dialogTitle" width="1480px" top="6vh" :close-on-click-modal="false">
    <!-- 步骤条（自定义：圆点 + 连接线，已完成步骤可点击回跳；Schema 模式自动隐藏菜单配置） -->
    <div class="codegen-steps">
      <template v-for="(s, i) in wizardSteps" :key="s.key">
        <div class="step-item" :class="stepState(i)" @click="goStep(i)">
          <span class="step-item__dot">
            <ArtSvgIcon v-if="i < step" icon="ri:check-line" />
            <template v-else>{{ i + 1 }}</template>
          </span>
          <span class="step-item__label">{{ s.title }}</span>
        </div>
        <div v-if="i < wizardSteps.length - 1" class="step-line" :class="{ 'is-done': i < step }" />
      </template>
    </div>

    <div v-loading="initializing" class="codegen-body-wrap">
      <CodegenStepMode v-show="currentStep === 'mode'" :form="form" />
      <CodegenStepMenu v-show="currentStep === 'menu'" ref="menuStepRef" :form="form" :meta="meta" />
      <CodegenStepTable v-show="currentStep === 'table'" :form="form" :schema-list="schemaList"
        :schema-fields="schemaFields" @schema-change="loadSchemaFields" />
      <CodegenStepUsage v-show="currentStep === 'usage'" :business-fields="businessFields" :usage-state="usageState"
        :dict-types="meta.dictTypes" />
    </div>

    <template #footer>
      <div class="codegen-footer">
        <span class="codegen-footer__step">第 {{ step + 1 }} / {{ wizardSteps.length }} 步</span>
        <div class="codegen-footer__btns">
          <ElButton :disabled="step === 0" @click="step -= 1">上一步</ElButton>
          <ElButton v-if="step < wizardSteps.length - 1" type="primary" @click="handleNext">下一步</ElButton>
          <ElButton v-else type="primary" @click="openPreview">生成预览</ElButton>
        </div>
      </div>
    </template>
  </ElDialog>

  <!-- 预览交付弹窗（独立于向导，可反复生成 / 下载 / 写入） -->
  <CodegenPreviewDialog v-model:visible="previewVisible" :payload="previewPayload" @success="emit('success')" />
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus'
import ArtSvgIcon from '@/components/core/base/art-svg-icon/index.vue'
import { fetchGetCodegenSchemas, fetchGetCodegenSchema, fetchGetCodegenMeta, fetchGetCodegenRecord } from '@/api/dev/codegen'
import CodegenPreviewDialog from './codegen-preview-dialog.vue'
import CodegenStepMode from './codegen-step-mode.vue'
import CodegenStepMenu from './codegen-step-menu.vue'
import CodegenStepTable from './codegen-step-table.vue'
import CodegenStepUsage from './codegen-step-usage.vue'
import {
  ALL_STEPS,
  buildBusinessFields,
  defaultFormControl,
  defaultSearchControl,
  defaultUploadLimit,
  defaultUsageToggle,
  derivePkName,
  validateDefaultValue,
  validateDesigner,
  type CodegenWizardForm,
  type StepKey,
  type UsageToggle
} from './codegen-shared'

interface Props {
  visible: boolean
  type: 'add' | 'edit' | 'preview'
  record?: Api.DevCodegen.RecordItem
}

interface Emits {
  (e: 'update:visible', value: boolean): void
  (e: 'success'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const dialogVisible = computed({
  get: () => props.visible,
  set: (v: boolean) => emit('update:visible', v)
})
const dialogTitle = computed(() => {
  if (props.type === 'add') return '新增生成'
  if (props.type === 'edit') return `编辑配置：${props.record?.slug ?? ''}`
  return `预览：${props.record?.slug ?? ''}`
})

/** 仅生成 Schema 时无需菜单配置，步骤条动态剔除该步骤 */
const wizardSteps = computed(() =>
  form.mode === 'full' ? ALL_STEPS : ALL_STEPS.filter((s) => s.key !== 'menu')
)

/** 当前步骤 key（step 为 wizardSteps 的索引） */
const currentStep = computed<StepKey | ''>(() => wizardSteps.value[step.value]?.key ?? '')

/** 步骤状态 class */
function stepState(i: number) {
  return {
    'is-done': i < step.value,
    'is-active': i === step.value,
    'is-pending': i > step.value
  }
}

/** 点击已完成的步骤可回跳（仅允许向后） */
function goStep(i: number) {
  if (i < step.value) step.value = i
}

const initializing = ref(false)
const step = ref(0)
const schemaList = ref<string[]>([])
const schemaFields = ref<Api.DevCodegen.SchemaFieldInfo[]>([])
const meta = reactive<Api.DevCodegen.Meta>({ parentMenus: [], dictTypes: [], roles: [] })
const menuStepRef = ref<{ validate: () => Promise<void> }>()
const metaLoaded = ref(false)

/** 预览交付弹窗（独立组件） */
const previewVisible = ref(false)
const previewPayload = ref<Api.DevCodegen.GenerateParams>()

const form = reactive<CodegenWizardForm>({
  mode: 'full',
  slug: '',
  tag: '',
  schema: undefined,
  tableConfig: { fields: [], pkName: '' },
  menuType: 'list',
  parentPath: '',
  icon: 'ri:file-list-3-line',
  roleCodes: [],
  dictFields: {},
  source: 'new'
})

const usageState = reactive<Record<string, UsageToggle>>({})

/** 业务字段（含树状锁定字段），供步骤3使用 */
const businessFields = computed(() => buildBusinessFields(form, schemaFields.value))

function syncUsage() {
  const names = new Set(businessFields.value.map((f) => f.name))
  for (const key of Object.keys(usageState)) {
    if (!names.has(key)) delete usageState[key]
  }
  for (const field of businessFields.value) {
    if (!usageState[field.name]) usageState[field.name] = defaultUsageToggle(field)
    const state = usageState[field.name]
    if (!state) continue
    if (!field.searchSupported) state.search = false
    if (field.formLocked) {
      state.create = false
      state.edit = false
    }
    if (!state.formDefault && field.schemaDefault?.trim()) {
      state.formDefault = field.schemaDefault.trim()
    }
    if (!state.control) state.control = defaultFormControl(field, state.dict)
    if (!state.searchControl) state.searchControl = defaultSearchControl(field, state.dict)
    if (state.searchMultiple == null) state.searchMultiple = false
    if (!state.uploadLimit) state.uploadLimit = defaultUploadLimit(field)
  }
}

watch(businessFields, syncUsage, { immediate: true })

async function loadSchemaFields(name: string) {
  if (!name) return
  try {
    const detail = await fetchGetCodegenSchema(name)
    schemaFields.value = detail.fields
    form.slug = name.replace(/_/g, '-')
  } catch {
    schemaFields.value = []
  }
}

function buildPayload(): Api.DevCodegen.GenerateParams {
  const usage: Api.DevCodegen.UsageConfig = {
    search: [],
    table: [],
    create: [],
    edit: [],
    defaults: {},
    controls: {},
    searchControls: {},
    searchMultiple: {},
    uploadLimits: {}
  }
  const dictFields: Record<string, string> = {}
  for (const field of businessFields.value) {
    const state = usageState[field.name]
    if (!state) continue
    if (state.search) usage.search.push(field.name)
    if (state.table) usage.table.push(field.name)
    if (state.create) usage.create.push(field.name)
    if (state.edit) usage.edit.push(field.name)
    if (state.dict) dictFields[field.name] = state.dict
    const formDefault = state.formDefault.trim()
    if (formDefault && usage.defaults) usage.defaults[field.name] = formDefault
    if (state.control && usage.controls) usage.controls[field.name] = state.control
    if (state.search && state.searchControl && usage.searchControls) usage.searchControls[field.name] = state.searchControl
    if (state.search && state.searchControl === 'select' && usage.searchMultiple) usage.searchMultiple[field.name] = !!state.searchMultiple
    if (state.control === 'upload' && usage.uploadLimits) usage.uploadLimits[field.name] = state.uploadLimit || 1
  }
  return {
    mode: form.mode,
    slug: form.slug,
    tag: form.mode === 'full' ? form.tag : undefined,
    schema: form.source === 'existing' ? form.schema : undefined,
    tableConfig: form.source === 'new' && form.tableConfig
      ? {
        ...form.tableConfig,
        pkName: form.tableConfig.pkName?.trim() || derivePkName(form.slug)
      }
      : undefined,
    menuType: form.mode === 'full' ? form.menuType : undefined,
    parentPath: form.mode === 'full' ? form.parentPath : undefined,
    icon: form.mode === 'full' ? form.icon : undefined,
    roleCodes: form.mode === 'full' ? form.roleCodes : undefined,
    usage,
    dictFields
  }
}

async function handleNext() {
  if (currentStep.value === 'menu') {
    try {
      await menuStepRef.value?.validate()
    } catch {
      ElMessage.warning('请先完善菜单配置')
      return
    }
  }
  if (currentStep.value === 'table') {
    if (form.source === 'new') {
      const error = validateDesigner(form.tableConfig)
      if (error) {
        ElMessage.warning(error)
        return
      }
      if (form.tableConfig && !form.tableConfig.pkName?.trim()) {
        form.tableConfig.pkName = derivePkName(form.slug)
      }
    } else if (!form.schema) {
      ElMessage.warning('请选择已有 Schema')
      return
    }
  }
  step.value = Math.min(step.value + 1, wizardSteps.value.length - 1)
}

/** 最后一步：构建参数并打开独立的预览交付弹窗 */
function validateUsageDefaults(): string | null {
  for (const field of businessFields.value) {
    const state = usageState[field.name]
    if (!state?.formDefault) continue
    const error = validateDefaultValue(field.type, state.formDefault, field.name, '表单默认值')
    if (error) return error
  }
  return null
}

function openPreview() {
  const error = validateUsageDefaults()
  if (error) {
    ElMessage.warning(error)
    return
  }
  previewPayload.value = buildPayload()
  previewVisible.value = true
}

/** 首次打开时加载元数据（菜单 / 角色 / 字典 / Schema 列表） */
async function ensureMeta() {
  if (metaLoaded.value) return
  const [schemas, metaData] = await Promise.all([
    fetchGetCodegenSchemas(),
    fetchGetCodegenMeta()
  ])
  schemaList.value = schemas
  Object.assign(meta, metaData)
  metaLoaded.value = true
}

function defaultRoleCodes(): string[] {
  const adminRole = meta.roles.find((item) => item.roleCode === 'SYS_ADMIN')
  return adminRole ? [adminRole.roleCode] : []
}

/** 新增模式：重置为默认表单 */
function resetForm() {
  Object.assign(form, {
    mode: 'full',
    slug: '',
    tag: '',
    schema: undefined,
    tableConfig: { fields: [], pkName: '' },
    menuType: 'list',
    parentPath: meta.parentMenus[0]?.path ?? '',
    icon: 'ri:file-list-3-line',
    roleCodes: defaultRoleCodes(),
    dictFields: {},
    source: 'new'
  })
  for (const key of Object.keys(usageState)) delete usageState[key]
  schemaFields.value = []
  step.value = 0
}

/** 把记录配置回填到向导（编辑 / 预览） */
async function applyRecordToForm(detail: Api.DevCodegen.RecordItem) {
  form.mode = detail.mode ?? 'full'
  form.slug = detail.slug
  form.tag = detail.tag ?? ''
  form.menuType = detail.menuType ?? 'list'
  form.parentPath = detail.parentPath ?? ''
  form.icon = detail.icon ?? 'ri:file-list-3-line'
  form.roleCodes = detail.roleCodes ?? []
  form.dictFields = {}
  for (const key of Object.keys(usageState)) delete usageState[key]
  if (detail.tableConfig && detail.tableConfig.fields.length > 0) {
    form.source = 'new'
    form.tableConfig = detail.tableConfig
    form.schema = undefined
    schemaFields.value = []
  } else {
    form.source = 'existing'
    form.tableConfig = { fields: [] }
    form.schema = detail.slug.replace(/-/g, '_')
    await loadSchemaFields(form.schema)
  }
  syncUsage()
  if (detail.usageConfig) {
    for (const [name, state] of Object.entries(usageState)) {
      state.search = detail.usageConfig.search.includes(name)
      state.table = detail.usageConfig.table.includes(name)
      state.create = detail.usageConfig.create.includes(name)
      state.edit = detail.usageConfig.edit.includes(name)
      state.formDefault = detail.usageConfig.defaults?.[name] ?? state.formDefault
      state.control = detail.usageConfig.controls?.[name] || state.control
      state.searchControl = detail.usageConfig.searchControls?.[name] || state.searchControl
      state.searchMultiple = detail.usageConfig.searchMultiple?.[name] ?? state.searchMultiple
      state.uploadLimit = detail.usageConfig.uploadLimits?.[name] ?? state.uploadLimit
    }
    syncUsage()
  }
  if (detail.dictFields) {
    for (const [name, dictType] of Object.entries(detail.dictFields)) {
      if (usageState[name]) usageState[name].dict = dictType
    }
  }
}

watch(
  () => props.visible,
  async (v) => {
    if (!v) return
    initializing.value = true
    try {
      try {
        await ensureMeta()
      } catch {
        /* 错误提示由 http 层统一处理 */
      }
      if (props.type === 'add') {
        resetForm()
      } else if (props.record) {
        const detail = await fetchGetCodegenRecord(props.record.recordId)
        await applyRecordToForm(detail)
        step.value = 0
        // 预览模式：回填完成后直接打开预览交付弹窗
        if (props.type === 'preview') openPreview()
      }
    } finally {
      initializing.value = false
    }
  }
)

/** 预览模式下，预览弹窗关闭时联动关闭向导（保持单一入口体验） */
watch(previewVisible, (v) => {
  if (!v && props.type === 'preview') dialogVisible.value = false
})

/** 切换生成模式后步骤数变化时，钳制当前步骤避免越界 */
watch(wizardSteps, () => {
  if (step.value > wizardSteps.value.length - 1) step.value = 0
})
</script>

<style scoped>
/* ===== 步骤条（整宽浅色面板，步骤均分） ===== */
.codegen-steps {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 24px;
  margin-bottom: 20px;
  background: var(--el-fill-color-lighter);
  border-radius: 10px;
}

.step-item {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;

  &.is-done {
    cursor: pointer;

    &:hover .step-item__label {
      color: var(--el-color-primary);
    }
  }
}

.step-item__dot {
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 28px;
  height: 28px;
  font-size: 13px;
  font-weight: 600;
  border-radius: 50%;
  transition: all 0.25s ease;
}

.step-item.is-done .step-item__dot {
  color: #fff;
  background: var(--el-color-success);
}

.step-item.is-active .step-item__dot {
  color: #fff;
  background: var(--el-color-primary);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--el-color-primary) 18%, transparent);
}

.step-item.is-pending .step-item__dot {
  color: var(--el-text-color-placeholder);
  background: var(--el-fill-color-light);
}

.step-item__label {
  font-size: 13px;
  color: var(--el-text-color-regular);
  white-space: nowrap;
  transition: color 0.2s ease;
}

.step-item.is-active .step-item__label {
  font-weight: 600;
  color: var(--el-color-primary);
}

.step-item.is-pending .step-item__label {
  color: var(--el-text-color-placeholder);
}

.step-line {
  flex: 1;
  height: 2px;
  border-radius: 1px;
  background: var(--el-border-color-lighter);
  transition: background 0.25s ease;

  &.is-done {
    background: var(--el-color-success);
  }
}

.codegen-body-wrap {
  min-height: 300px;
  /* 弹窗 top 6vh，扣除头部/步骤条/页脚后内容区可滚动，避免弹窗超出屏幕 */
  max-height: calc(88vh - 250px);
  overflow-y: auto;
  padding-right: 4px;
}

.codegen-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 4px;
  border-top: 1px solid var(--el-border-color-lighter);
}

.codegen-footer__step {
  padding: 4px 12px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color);
  border-radius: 999px;
}

.codegen-footer__btns {
  display: flex;
  gap: 8px;
}
</style>