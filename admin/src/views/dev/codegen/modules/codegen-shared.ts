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

/** 预设分组：批量添加弹窗与单字段预设下拉均按此分组展示 */
export const PRESET_GROUPS = [
  { value: 'basic', label: '基础信息' },
  { value: 'contact', label: '人员联系' },
  { value: 'numeric', label: '金额数量' },
  { value: 'time', label: '时间日期' },
  { value: 'media', label: '文件媒体' },
  { value: 'relation', label: '关联标识' },
  { value: 'extra', label: '扩展信息' }
] as const

/** 预设组合：选中后自动写入字段名、注释、类型 + 长度 / 精度参数（group 对应 PRESET_GROUPS.value） */
export const FIELD_PRESETS = [
  // 基础信息
  { value: 'name', group: 'basic', label: '名称', desc: 'name · varchar(100) · 名称、昵称', type: 'varchar', length: 100, defaultName: 'name', defaultLabel: '名称' },
  { value: 'title', group: 'basic', label: '标题', desc: 'title · varchar(200) · 文章、公告标题', type: 'varchar', length: 200, defaultName: 'title', defaultLabel: '标题' },
  { value: 'code', group: 'basic', label: '业务编码', desc: 'code · varchar(64) · 单号、编码', type: 'varchar', length: 64, defaultName: 'code', defaultLabel: '编码' },
  { value: 'shortText', group: 'basic', label: '短文本', desc: 'shortText · varchar(255) · 通用短文本', type: 'varchar', length: 255, defaultName: 'shortText', defaultLabel: '短文本' },
  { value: 'content', group: 'basic', label: '长文本', desc: 'content · text · 详情、正文', type: 'text', defaultName: 'content', defaultLabel: '内容' },
  { value: 'summary', group: 'basic', label: '摘要', desc: 'summary · varchar(500) · 简介、摘要', type: 'varchar', length: 500, defaultName: 'summary', defaultLabel: '摘要' },
  { value: 'address', group: 'basic', label: '地址', desc: 'address · varchar(255) · 联系地址、位置', type: 'varchar', length: 255, defaultName: 'address', defaultLabel: '地址' },
  { value: 'sort', group: 'basic', label: '排序', desc: 'sort · integer · 列表排序', type: 'integer', defaultName: 'sort', defaultLabel: '排序', schemaDefault: '0' },
  { value: 'status', group: 'basic', label: '状态', desc: 'status · boolean · 启用 / 停用', type: 'boolean', defaultName: 'status', defaultLabel: '状态', schemaDefault: 'true' },
  // 人员联系
  { value: 'phone', group: 'contact', label: '手机号', desc: 'phone · varchar(20) · 联系电话', type: 'varchar', length: 20, defaultName: 'phone', defaultLabel: '手机号' },
  { value: 'email', group: 'contact', label: '邮箱', desc: 'email · varchar(128) · 电子邮箱', type: 'varchar', length: 128, defaultName: 'email', defaultLabel: '邮箱' },
  { value: 'idCard', group: 'contact', label: '身份证', desc: 'idCard · varchar(18) · 身份证号', type: 'varchar', length: 18, defaultName: 'idCard', defaultLabel: '身份证' },
  { value: 'age', group: 'contact', label: '年龄', desc: 'age · smallint · 年龄、较小整数', type: 'smallint', defaultName: 'age', defaultLabel: '年龄' },
  { value: 'gender', group: 'contact', label: '性别', desc: 'gender · smallint · 0未知 1男 2女，常配字典', type: 'smallint', defaultName: 'gender', defaultLabel: '性别' },
  { value: 'avatar', group: 'contact', label: '头像', desc: 'avatar · varchar(255) · 头像图片地址', type: 'varchar', length: 255, defaultName: 'avatar', defaultLabel: '头像' },
  // 金额数量
  { value: 'amount', group: 'numeric', label: '金额', desc: 'amount · decimal(10,2) · 金额、总价', type: 'decimal', precision: 10, scale: 2, defaultName: 'amount', defaultLabel: '金额', schemaDefault: '0' },
  { value: 'price', group: 'numeric', label: '单价', desc: 'price · decimal(10,2) · 单价、售价', type: 'decimal', precision: 10, scale: 2, defaultName: 'price', defaultLabel: '单价', schemaDefault: '0' },
  { value: 'balance', group: 'numeric', label: '余额', desc: 'balance · decimal(12,2) · 账户余额', type: 'decimal', precision: 12, scale: 2, defaultName: 'balance', defaultLabel: '余额', schemaDefault: '0' },
  { value: 'discount', group: 'numeric', label: '折扣', desc: 'discount · decimal(5,2) · 折扣金额', type: 'decimal', precision: 5, scale: 2, defaultName: 'discount', defaultLabel: '折扣' },
  { value: 'percent', group: 'numeric', label: '百分比', desc: 'percent · decimal(5,2) · 折扣率、比率', type: 'decimal', precision: 5, scale: 2, defaultName: 'percent', defaultLabel: '百分比' },
  { value: 'quantity', group: 'numeric', label: '数量', desc: 'quantity · integer · 件数、份数', type: 'integer', defaultName: 'quantity', defaultLabel: '数量', schemaDefault: '0' },
  { value: 'stock', group: 'numeric', label: '库存', desc: 'stock · integer · 库存、剩余数量', type: 'integer', defaultName: 'stock', defaultLabel: '库存', schemaDefault: '0' },
  { value: 'weight', group: 'numeric', label: '重量', desc: 'weight · decimal(10,3) · 重量、计量', type: 'decimal', precision: 10, scale: 3, defaultName: 'weight', defaultLabel: '重量' },
  { value: 'unit', group: 'numeric', label: '单位', desc: 'unit · varchar(20) · 个、件、kg', type: 'varchar', length: 20, defaultName: 'unit', defaultLabel: '单位' },
  { value: 'score', group: 'numeric', label: '评分', desc: 'score · decimal(3,1) · 打分、星级', type: 'decimal', precision: 3, scale: 1, defaultName: 'score', defaultLabel: '评分' },
  // 时间日期
  { value: 'datetime', group: 'time', label: '日期时间', desc: 'bizTime · timestamp · 业务时间', type: 'timestamp', defaultName: 'bizTime', defaultLabel: '时间' },
  { value: 'startTime', group: 'time', label: '开始时间', desc: 'startTime · timestamp · 活动开始', type: 'timestamp', defaultName: 'startTime', defaultLabel: '开始时间' },
  { value: 'endTime', group: 'time', label: '结束时间', desc: 'endTime · timestamp · 活动结束', type: 'timestamp', defaultName: 'endTime', defaultLabel: '结束时间' },
  { value: 'expireTime', group: 'time', label: '过期时间', desc: 'expireTime · timestamp · 到期、失效时间', type: 'timestamp', defaultName: 'expireTime', defaultLabel: '过期时间' },
  { value: 'day', group: 'time', label: '日期', desc: 'bizDate · date · 年月日、生日', type: 'date', defaultName: 'bizDate', defaultLabel: '日期' },
  { value: 'publishDate', group: 'time', label: '发布日期', desc: 'publishDate · date · 发布、上架日期', type: 'date', defaultName: 'publishDate', defaultLabel: '发布日期' },
  // 文件媒体
  { value: 'file', group: 'media', label: '文件', desc: 'file · varchar(255) · 图片或附件地址', type: 'varchar', length: 255, defaultName: 'file', defaultLabel: '文件' },
  { value: 'files', group: 'media', label: '文件列表', desc: 'files · jsonb · ["url","url"]，表单用上传组件', type: 'jsonb', defaultName: 'files', defaultLabel: '文件列表' },
  { value: 'cover', group: 'media', label: '封面', desc: 'cover · varchar(255) · 封面图地址', type: 'varchar', length: 255, defaultName: 'cover', defaultLabel: '封面' },
  { value: 'icon', group: 'media', label: '图标', desc: 'icon · varchar(100) · 图标标识', type: 'varchar', length: 100, defaultName: 'icon', defaultLabel: '图标' },
  { value: 'url', group: 'media', label: '链接', desc: 'url · varchar(500) · URL 地址', type: 'varchar', length: 500, defaultName: 'url', defaultLabel: '链接' },
  // 关联标识
  { value: 'fkId', group: 'relation', label: '关联ID', desc: 'bigint · 外键引用，字段名按业务填写', type: 'bigint', defaultLabel: '关联ID' },
  { value: 'userId', group: 'relation', label: '用户ID', desc: 'userId · bigint · 关联用户', type: 'bigint', defaultName: 'userId', defaultLabel: '用户ID' },
  { value: 'deptId', group: 'relation', label: '部门ID', desc: 'deptId · bigint · 关联部门', type: 'bigint', defaultName: 'deptId', defaultLabel: '部门ID' },
  { value: 'uuid', group: 'relation', label: 'UUID', desc: 'uuid · uuid · 唯一标识', type: 'uuid', defaultName: 'uuid', defaultLabel: '唯一标识' },
  // 扩展信息
  { value: 'tags', group: 'extra', label: '标签', desc: 'tags · jsonb · ["标签"]，多标签存储', type: 'jsonb', defaultName: 'tags', defaultLabel: '标签' },
  { value: 'version', group: 'extra', label: '版本号', desc: 'version · integer · 数据版本', type: 'integer', defaultName: 'version', defaultLabel: '版本号', schemaDefault: '1' },
  { value: 'currency', group: 'extra', label: '货币', desc: 'currency · varchar(10) · CNY 等币种', type: 'varchar', length: 10, defaultName: 'currency', defaultLabel: '货币' },
  { value: 'ip', group: 'extra', label: 'IP', desc: 'ip · varchar(64) · IPv4 / IPv6', type: 'varchar', length: 64, defaultName: 'ip', defaultLabel: 'IP' },
  { value: 'extra', group: 'extra', label: '扩展JSON', desc: 'extra · jsonb · 附加业务信息', type: 'jsonb', defaultName: 'extra', defaultLabel: '扩展信息' }
] as const

/** 预设分组视图（分组头 + 组内预设），单字段下拉与批量添加弹窗共用 */
export interface PresetGroupView {
  value: string
  label: string
  items: (typeof FIELD_PRESETS)[number][]
}

/** 预设按分组整理好的列表（顺序与 PRESET_GROUPS 一致） */
export const GROUPED_FIELD_PRESETS: PresetGroupView[] = PRESET_GROUPS.map((group) => ({
  ...group,
  items: FIELD_PRESETS.filter((item) => item.group === group.value)
}))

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

/** 列表搜索是否支持该类型（与生成器 isSearchableField 规则一致：数字类型可搜索，走 eq 精确匹配） */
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
    type === 'timestamp' ||
    isNumberType(type)
  )
}

/** 按字段类型预选搜索控件 */
export function defaultSearchControl(field: Pick<BusinessFieldRow, 'type' | 'preset'>, dict?: string) {
  if (dict || field.type === 'boolean') return 'select'
  if (field.type === 'date') return 'date'
  if (field.type === 'timestamp') return 'daterange'
  return 'input'
}

/** 多文件上传：仅 json / jsonb（或 files 预设）可存数组；字符串类型只能存 1 个地址 */
export function isMultiUploadField(field: Pick<BusinessFieldRow, 'type' | 'preset'>) {
  return field.preset === 'files' || field.type === 'json' || field.type === 'jsonb'
}

/** 上传数量默认值：单文件 1，文件列表 9 */
export function defaultUploadLimit(field: Pick<BusinessFieldRow, 'type' | 'preset'>) {
  if (isMultiUploadField(field)) return 9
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

/** 将已保存的生成记录转为预览/生成接口所需参数 */
export function recordToGenerateParams(detail: Api.DevCodegen.RecordItem): Api.DevCodegen.GenerateParams {
  const mode = detail.mode ?? 'full'
  const tableConfig = detail.tableConfig
  const hasTable = Boolean(tableConfig && tableConfig.fields.length > 0)
  return {
    mode,
    slug: detail.slug,
    tag: mode === 'full' ? detail.tag ?? undefined : undefined,
    schema: hasTable ? undefined : detail.slug.replace(/-/g, '_'),
    tableConfig: hasTable && tableConfig
      ? {
          ...tableConfig,
          pkName: tableConfig.pkName?.trim() || derivePkName(detail.slug)
        }
      : undefined,
    menuType: mode === 'full' ? detail.menuType ?? 'list' : undefined,
    parentPath: mode === 'full' ? detail.parentPath ?? undefined : undefined,
    icon: mode === 'full' ? detail.icon ?? undefined : undefined,
    roleCodes: mode === 'full' ? detail.roleCodes ?? [] : undefined,
    usage: detail.usageConfig ?? undefined,
    dictFields: detail.dictFields ?? {}
  }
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

/** 步骤4默认开关：数字类型默认不搜索（可手动开启，走 eq 精确匹配） */
export function defaultUsageToggle(field: BusinessFieldRow): UsageToggle {
  return {
    search: field.searchSupported && !USAGE_LIST_DEFAULT_OFF.has(field.name) && !isNumberType(field.type) && defaultFormControl(field) !== 'upload',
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