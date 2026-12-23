/** 代码生成向导：常量、类型与纯函数（步骤组件共用） */

export const FIELD_TYPE_GROUPS = [
  {
    label: '文本',
    options: [
      { label: '短文本 varchar', value: 'varchar', hint: '可变长度字符串' },
      { label: '定长 char', value: 'char', hint: '固定长度字符' },
      { label: '长文本 text', value: 'text', hint: '不限长度文本' },
      { label: 'UUID uuid', value: 'uuid', hint: '全局唯一标识' }
    ]
  },
  {
    label: '数字',
    options: [
      { label: '小数 decimal', value: 'decimal', hint: '精确小数，适合金额' },
      { label: '数值 numeric', value: 'numeric', hint: '精确数值' },
      { label: '整数 integer', value: 'integer', hint: '常规整数' },
      { label: '短整数 smallint', value: 'smallint', hint: '较小范围整数' },
      { label: '长整数 bigint', value: 'bigint', hint: '大整数 / 外键' },
      { label: '单精度 real', value: 'real', hint: '浮点数' },
      { label: '双精度 double', value: 'doublePrecision', hint: '双精度浮点' }
    ]
  },
  {
    label: '其他',
    options: [
      { label: '布尔 boolean', value: 'boolean', hint: '是 / 否' },
      { label: '日期 date', value: 'date', hint: '仅日期' },
      { label: '时刻 time', value: 'time', hint: '仅时间' },
      { label: '时间 timestamp', value: 'timestamp', hint: '日期 + 时间' },
      { label: 'JSON json', value: 'json', hint: 'JSON 文本' },
      { label: 'JSONB jsonb', value: 'jsonb', hint: '二进制 JSON' }
    ]
  }
] as const

/** 预设组合：选中后自动写入字段名、注释、类型 + 长度 / 精度参数 */
export const FIELD_PRESETS = [
  { value: 'amount', label: '金额', desc: 'amount · decimal(10,2) · 金额、单价、总价', type: 'decimal', precision: 10, scale: 2, defaultName: 'amount', defaultLabel: '金额' },
  { value: 'percent', label: '百分比', desc: 'percent · decimal(5,2) · 折扣、比率', type: 'decimal', precision: 5, scale: 2, defaultName: 'percent', defaultLabel: '百分比' },
  { value: 'score', label: '评分', desc: 'score · decimal(3,1) · 打分、星级', type: 'decimal', precision: 3, scale: 1, defaultName: 'score', defaultLabel: '评分' },
  { value: 'weight', label: '重量', desc: 'weight · decimal(10,3) · 重量、计量', type: 'decimal', precision: 10, scale: 3, defaultName: 'weight', defaultLabel: '重量' },
  { value: 'quantity', label: '数量', desc: 'quantity · integer · 件数、库存', type: 'integer', defaultName: 'quantity', defaultLabel: '数量' },
  { value: 'sort', label: '排序', desc: 'sort · integer · 列表排序', type: 'integer', defaultName: 'sort', defaultLabel: '排序', schemaDefault: '0' },
  { value: 'age', label: '年龄', desc: 'age · smallint · 年龄、较小整数', type: 'smallint', defaultName: 'age', defaultLabel: '年龄' },
  { value: 'fkId', label: '关联ID', desc: 'bigint · 外键引用，字段名按业务填写', type: 'bigint', defaultLabel: '关联ID' },
  { value: 'code', label: '业务编码', desc: 'code · varchar(64) · 单号、编码', type: 'varchar', length: 64, defaultName: 'code', defaultLabel: '编码' },
  { value: 'name', label: '名称', desc: 'name · varchar(100) · 名称、昵称', type: 'varchar', length: 100, defaultName: 'name', defaultLabel: '名称' },
  { value: 'title', label: '标题', desc: 'title · varchar(200) · 文章、公告、订单标题', type: 'varchar', length: 200, defaultName: 'title', defaultLabel: '标题' },
  { value: 'phone', label: '手机号', desc: 'phone · varchar(20) · 联系电话', type: 'varchar', length: 20, defaultName: 'phone', defaultLabel: '手机号' },
  { value: 'email', label: '邮箱', desc: 'email · varchar(128) · 电子邮箱', type: 'varchar', length: 128, defaultName: 'email', defaultLabel: '邮箱' },
  { value: 'idCard', label: '身份证', desc: 'idCard · varchar(18) · 身份证号', type: 'varchar', length: 18, defaultName: 'idCard', defaultLabel: '身份证' },
  { value: 'ip', label: 'IP', desc: 'ip · varchar(64) · IPv4 / IPv6', type: 'varchar', length: 64, defaultName: 'ip', defaultLabel: 'IP' },
  { value: 'url', label: '链接', desc: 'url · varchar(500) · URL、摘要', type: 'varchar', length: 500, defaultName: 'url', defaultLabel: '链接' },
  { value: 'file', label: '文件', desc: 'file · varchar(255) · 图片或附件地址', type: 'varchar', length: 255, defaultName: 'file', defaultLabel: '文件' },
  { value: 'files', label: '文件列表', desc: 'files · jsonb · ["url","url"]，表单用上传组件', type: 'jsonb', defaultName: 'files', defaultLabel: '文件列表' },
  { value: 'icon', label: '图标', desc: 'icon · varchar(100) · 图标标识', type: 'varchar', length: 100, defaultName: 'icon', defaultLabel: '图标' },
  { value: 'status', label: '状态', desc: 'status · boolean · 启用 / 停用', type: 'boolean', defaultName: 'status', defaultLabel: '状态', schemaDefault: 'true' },
  { value: 'currency', label: '货币', desc: 'currency · varchar(10) · CNY 等币种', type: 'varchar', length: 10, defaultName: 'currency', defaultLabel: '货币' },
  { value: 'shortText', label: '短文本', desc: 'shortText · varchar(255) · 地址、通用短文本', type: 'varchar', length: 255, defaultName: 'shortText', defaultLabel: '短文本' },
  { value: 'content', label: '长文本', desc: 'content · text · 详情、描述', type: 'text', defaultName: 'content', defaultLabel: '内容' },
  { value: 'datetime', label: '日期时间', desc: 'bizTime · timestamp · 业务时间、起止时间', type: 'timestamp', defaultName: 'bizTime', defaultLabel: '时间' },
  { value: 'day', label: '日期', desc: 'bizDate · date · 年月日、生日', type: 'date', defaultName: 'bizDate', defaultLabel: '日期' },
  { value: 'uuid', label: 'UUID', desc: 'uuid · uuid · 唯一标识', type: 'uuid', defaultName: 'uuid', defaultLabel: '唯一标识' },
  { value: 'extra', label: '扩展JSON', desc: 'extra · jsonb · 标签、附加业务信息', type: 'jsonb', defaultName: 'extra', defaultLabel: '扩展信息' }
] as const

/** 生成模式选项（步骤0卡片） */
export const MODE_OPTIONS = [
  {
    value: 'full',
    title: '完整生成',
    icon: 'ri:stack-line',
    desc: '一步到位：菜单 + Schema + 后端 + 前端',
    outputs: ['菜单与按钮权限 SQL', 'Drizzle Schema 文件', '后端 CRUD 模块', '前端管理页面']
  },
  {
    value: 'schema',
    title: '仅生成 Schema',
    icon: 'ri:file-code-line',
    desc: '只产出数据库表定义文件',
    outputs: ['Drizzle Schema 文件']
  }
] as const

/** BaseSchema 公共字段（server/database/base-schema.ts），设计器中以锁定行展示 */
export const BASE_FIELD_ROWS = [
  { name: 'createTime', label: '创建时间', typeLabel: 'timestamp' },
  { name: 'createBy', label: '创建人ID', typeLabel: 'varchar(36)' },
  { name: 'updateTime', label: '更新时间', typeLabel: 'timestamp' },
  { name: 'updateBy', label: '更新人ID', typeLabel: 'varchar(36)' },
  { name: 'delFlag', label: '删除标志', typeLabel: 'boolean' },
  { name: 'remark', label: '备注', typeLabel: 'varchar(255)' }
] as const

/** BaseSchema 公共字段名集合（用于已有 Schema 模式打标） */
export const BASE_FIELD_NAMES = new Set<string>(BASE_FIELD_ROWS.map((b) => b.name))

/** 全部步骤定义（预览交付已拆分为独立弹窗） */
export const ALL_STEPS = [
  { key: 'mode', title: '生成模式' },
  { key: 'menu', title: '菜单配置' },
  { key: 'table', title: '数据表' },
  { key: 'usage', title: '字段用途' }
] as const

export type StepKey = (typeof ALL_STEPS)[number]['key']

export type CodegenWizardForm = Api.DevCodegen.GenerateParams & { source: 'new' | 'existing' }

export interface UsageToggle {
  search: boolean
  table: boolean
  create: boolean
  edit: boolean
  dict: string
  formDefault: string
  control: string
  searchControl: string
  searchMultiple: boolean
  uploadLimit: number
}

/** 步骤4可选搜索控件 */
export const SEARCH_CONTROL_OPTIONS = [
  { value: 'input', label: '输入框' },
  { value: 'select', label: '下拉选择' },
  { value: 'date', label: '日期选择器' },
  { value: 'daterange', label: '日期范围选择器' }
] as const

/** 步骤4可选表单控件：ArtForm componentMap + 多行文本 + 富文本 */
export const FORM_CONTROL_OPTIONS = [
  { value: 'input', label: '输入框' },
  { value: 'textarea', label: '多行文本' },
  { value: 'editor', label: '富文本' },
  { value: 'inputtag', label: '标签输入' },
  { value: 'number', label: '数字输入' },
  { value: 'select', label: '下拉选择' },
  { value: 'switch', label: '开关' },
  { value: 'checkbox', label: '复选框' },
  { value: 'checkboxgroup', label: '复选框组' },
  { value: 'radiogroup', label: '单选框组' },
  { value: 'date', label: '日期' },
  { value: 'daterange', label: '日期范围' },
  { value: 'datetime', label: '日期时间' },
  { value: 'datetimerange', label: '日期时间范围' },
  { value: 'rate', label: '评分' },
  { value: 'slider', label: '滑块' },
  { value: 'cascader', label: '级联选择' },
  { value: 'timepicker', label: '时间选择' },
  { value: 'timeselect', label: '时间下拉' },
  { value: 'treeselect', label: '树选择' },
  { value: 'upload', label: '上传' }
] as const

/** 设计器行：业务字段行直接引用 tableConfig.fields 原对象（保持 v-model 可编辑） */
export interface DesignerRow {
  name: string
  label: string
  type?: Api.DevCodegen.FieldType
  typeLabel?: string
  preset?: string
  length?: number
  precision?: number
  scale?: number
  schemaDefault?: string
  required?: boolean
  locked?: boolean
  isPk?: boolean
  tag?: string
  tagType?: 'primary' | 'success' | 'info' | 'warning'
}

/** 字段用途步骤展示行 */
export interface BusinessFieldRow {
  name: string
  label: string
  type: Api.DevCodegen.FieldConfig['type'] | string
  preset?: string
  length?: number
  schemaDefault?: string
  required: boolean
  locked: boolean
  isPrimaryKey: boolean
  kind: 'pk' | 'business' | 'tree' | 'base'
  searchSupported: boolean
  formLocked: boolean
}

/** 搜索 / 表格默认关闭的字段 */
export const USAGE_LIST_DEFAULT_OFF = new Set(['delFlag', 'remark', 'updateBy', 'createBy'])

/** 新增 / 编辑默认关闭且不可改的字段 */
export const USAGE_FORM_LOCKED = new Set(['createBy', 'updateBy', 'createTime', 'updateTime'])

/** 驼峰 → 下划线列名（与后端 fieldLine 转换规则一致） */
export function toSnakeCase(name: string): string {
  return name.replace(/([A-Z])/g, '_$1').toLowerCase()
}

export function isLengthType(type?: string) {
  return type === 'varchar' || type === 'char'
}

export function isDecimalType(type?: string) {
  return type === 'decimal' || type === 'numeric'
}

export function isNumberType(type?: string) {
  return type === 'smallint' || type === 'integer' || type === 'bigint' || type === 'real' || type === 'doublePrecision' || type === 'decimal' || type === 'numeric'
}

/** 列表搜索是否支持该类型（与生成器 listQueryFields 规则一致） */
export function isSearchSupported(type?: string, preset?: string) {
  if (preset === 'files' || type === 'json' || type === 'jsonb') return false
  return (
    type === 'varchar' ||
    type === 'char' ||
    type === 'text' ||
    type === 'uuid' ||
    type === 'boolean' ||
    type === 'string' ||
    type === 'date' ||
    type === 'timestamp'
  )
}

/** 按字段类型预选搜索控件 */
export function defaultSearchControl(field: Pick<BusinessFieldRow, 'type' | 'preset'>, dict?: string) {
  if (dict || field.type === 'boolean') return 'select'
  if (field.type === 'date') return 'date'
  if (field.type === 'timestamp') return 'daterange'
  return 'input'
}

/** 上传数量默认值：单文件 1，文件列表 9 */
export function defaultUploadLimit(field: Pick<BusinessFieldRow, 'preset'>) {
  if (field.preset === 'files') return 9
  return 1
}

/** 按字段类型预选表单控件 */
export function defaultFormControl(field: Pick<BusinessFieldRow, 'name' | 'type' | 'preset'>, dict?: string) {
  if (dict) return 'select'
  if (field.preset === 'files' || field.preset === 'file') return 'upload'
  if (field.type === 'boolean') return 'switch'
  if (field.name === 'remark' || field.type === 'text' || field.type === 'json' || field.type === 'jsonb') return 'textarea'
  if (field.name === 'parentId') return 'cascader'
  if (field.name === 'sort' || isNumberType(field.type)) return 'number'
  if (field.type === 'date') return 'date'
  if (field.type === 'timestamp') return 'datetime'
  if (field.type === 'time') return 'timepicker'
  return 'input'
}

export function defaultPlaceholder(type?: string) {
  if (type === 'boolean') return 'true / false'
  if (type === 'json' || type === 'jsonb') return '{} 或 []'
  if (type === 'timestamp') return 'now 或时间'
  if (type === 'decimal' || type === 'numeric' || type === 'integer' || type === 'bigint' || type === 'smallint' || type === 'real' || type === 'doublePrecision')
    return '数字'
  return '可选'
}

export function validateDefaultValue(type: string | undefined, value: string, fieldName: string, title: string): string | null {
  const raw = value.trim()
  if (!raw) return null
  if (type === 'boolean' && raw !== 'true' && raw !== 'false') return `字段「${fieldName}」${title}需为 true 或 false`
  if (isNumberType(type) && !Number.isFinite(Number(raw))) return `字段「${fieldName}」${title}需为数字`
  if ((type === 'json' || type === 'jsonb')) {
    try {
      JSON.parse(raw)
    } catch {
      return `字段「${fieldName}」${title}需为合法 JSON`
    }
  }
  return null
}

export function validateDesigner(tableConfig?: Api.DevCodegen.TableConfig): string | null {
  const fields = tableConfig?.fields ?? []
  const pk = tableConfig?.pkName?.trim()
  if (pk && !/^[a-z][a-zA-Z0-9]*$/.test(pk)) return '主键字段名需为小写开头的驼峰，例如 demoGoodsId'
  if (fields.length === 0) return '请至少添加一个字段'
  const nameSet = new Set<string>()
  if (pk) nameSet.add(pk)
  for (const field of fields) {
    if (!/^[a-z][a-zA-Z0-9]*$/.test(field.name))
      return `字段名「${field.name || '空'}」需为小写开头的驼峰`
    if (!field.label) return `字段「${field.name}」缺少中文注释`
    if ((field.type === 'decimal' || field.type === 'numeric') && (field.scale ?? 0) > (field.precision ?? 10))
      return `字段「${field.name}」小数位不能大于精度`
    const defaultError = validateDefaultValue(field.type, field.schemaDefault ?? '', field.name, 'Schema默认值')
    if (defaultError) return defaultError
    if (nameSet.has(field.name)) return `字段名「${field.name}」重复`
    nameSet.add(field.name)
  }
  return null
}

/** slug → 默认主键名，例如 business-goods → businessGoodsId */
export function derivePkName(slug: string): string {
  const pascal = (slug || 'xxx')
    .split('-')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('')
  return `${pascal.charAt(0).toLowerCase()}${pascal.slice(1)}Id`
}

function toUsageRow(
  field: Omit<BusinessFieldRow, 'searchSupported' | 'formLocked' | 'kind'> & { kind: BusinessFieldRow['kind'] }
): BusinessFieldRow {
  const formLocked = field.isPrimaryKey || USAGE_FORM_LOCKED.has(field.name)
  return {
    ...field,
    searchSupported: isSearchSupported(field.type, field.preset),
    formLocked
  }
}

/** 步骤4字段：主键 + 业务字段 + 树状字段 + 公共字段 */
export function buildBusinessFields(
  form: CodegenWizardForm,
  schemaFields: Api.DevCodegen.SchemaFieldInfo[]
): BusinessFieldRow[] {
  const rows: BusinessFieldRow[] = []
  if (form.source === 'new') {
    const pkName = form.tableConfig?.pkName?.trim() || derivePkName(form.slug)
    rows.push(
      toUsageRow({
        name: pkName,
        label: '主键ID',
        type: 'bigint',
        required: true,
        locked: true,
        isPrimaryKey: true,
        kind: 'pk'
      })
    )
    for (const field of form.tableConfig?.fields ?? []) {
      rows.push(
        toUsageRow({
          ...field,
          locked: false,
          isPrimaryKey: false,
          kind: 'business'
        })
      )
    }
    if (form.menuType === 'tree') {
      rows.push(
        toUsageRow({
          name: 'parentId',
          label: '父级ID',
          type: 'bigint',
          required: false,
          locked: true,
          isPrimaryKey: false,
          kind: 'tree'
        }),
        toUsageRow({
          name: 'sort',
          label: '排序',
          type: 'integer',
          required: false,
          locked: true,
          isPrimaryKey: false,
          kind: 'tree'
        })
      )
    }
  } else {
    for (const field of schemaFields) {
      if (BASE_FIELD_NAMES.has(field.name) || field.name === 'delFlag') continue
      rows.push(
        toUsageRow({
          name: field.name,
          label: field.label,
          type: field.drizzleType,
          length: undefined,
          schemaDefault: field.schemaDefault,
          required: field.isRequired,
          locked: field.isPrimaryKey,
          isPrimaryKey: field.isPrimaryKey,
          kind: field.isPrimaryKey ? 'pk' : 'business'
        })
      )
    }
  }
  const usedNames = new Set(rows.map((row) => row.name))
  for (const base of BASE_FIELD_ROWS) {
    if (base.name === 'delFlag' || usedNames.has(base.name)) continue
    rows.push(
      toUsageRow({
        name: base.name,
        label: base.label,
        type: base.name === 'createTime' || base.name === 'updateTime' ? 'timestamp' : 'varchar',
        required: false,
        locked: true,
        isPrimaryKey: false,
        kind: 'base'
      })
    )
  }
  return rows
}

/** 步骤4默认开关 */
export function defaultUsageToggle(field: BusinessFieldRow): UsageToggle {
  return {
    search: field.searchSupported && !USAGE_LIST_DEFAULT_OFF.has(field.name),
    table: !USAGE_LIST_DEFAULT_OFF.has(field.name),
    create: !field.formLocked,
    edit: !field.formLocked,
    dict: '',
    formDefault: field.schemaDefault?.trim() || '',
    control: defaultFormControl(field),
    searchControl: defaultSearchControl(field),
    searchMultiple: false,
    uploadLimit: defaultUploadLimit(field)
  }
}