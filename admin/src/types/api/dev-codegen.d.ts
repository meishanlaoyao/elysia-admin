declare namespace Api {
  namespace DevCodegen {
    /** 向导字段类型（与 Drizzle pg-core 对齐） */
    type FieldType =
      | 'varchar'
      | 'char'
      | 'text'
      | 'uuid'
      | 'smallint'
      | 'integer'
      | 'bigint'
      | 'real'
      | 'doublePrecision'
      | 'decimal'
      | 'numeric'
      | 'boolean'
      | 'date'
      | 'time'
      | 'timestamp'
      | 'json'
      | 'jsonb'

    /** 向导字段设计 */
    interface FieldConfig {
      name: string
      label: string
      type: FieldType
      /** 预设组合 key，仅设计器回显 */
      preset?: string
      length?: number
      precision?: number
      scale?: number
      /** Schema 列默认值（步骤3） */
      schemaDefault?: string
      required: boolean
    }

    /** 表设计 */
    interface TableConfig {
      pkName?: string
      fields: FieldConfig[]
    }

    /** 字段用途配置 */
    interface UsageConfig {
      search: string[]
      table: string[]
      create: string[]
      edit: string[]
      /** 新增弹窗表单默认值（步骤4） */
      defaults?: Record<string, string>
      /** 字段名 -> 表单控件，如 input / select / upload */
      controls?: Record<string, string>
      /** 字段名 -> 搜索控件，如 input / select / date / daterange */
      searchControls?: Record<string, string>
      /** 字段名 -> 搜索下拉是否多选 */
      searchMultiple?: Record<string, boolean>
      /** 字段名 -> 上传数量上限 */
      uploadLimits?: Record<string, number>
    }

    /** 生成参数 */
    interface GenerateParams {
      mode: 'schema' | 'full'
      slug: string
      tag?: string
      schema?: string
      tableConfig?: TableConfig
      menuType?: 'list' | 'tree'
      parentPath?: string
      icon?: string
      roleCodes?: string[]
      usage?: UsageConfig
      dictFields?: Record<string, string>
    }

    /** 已有 Schema 字段信息 */
    interface SchemaFieldInfo {
      name: string
      label: string
      tsType: 'string' | 'number' | 'boolean' | 'Date'
      drizzleType: string
      isPrimaryKey: boolean
      isRequired: boolean
      schemaDefault?: string
    }

    /** 已有 Schema 字段详情 */
    interface SchemaDetail {
      schema: string
      pkField: string
      requiredFields: string[]
      listQueryFields: string[]
      fields: SchemaFieldInfo[]
    }

    /** 顶级菜单选项 */
    interface ParentMenuOption {
      menuId: number
      title: string
      path: string
      icon: string | null
    }

    /** 字典类型选项 */
    interface DictTypeOption {
      dictId: number
      dictName: string
      dictType: string
    }

    /** 角色选项 */
    interface RoleOption {
      roleId: number
      roleName: string
      roleCode: string
    }

    /** 向导元数据 */
    interface Meta {
      parentMenus: ParentMenuOption[]
      dictTypes: DictTypeOption[]
      roles: RoleOption[]
    }

    /** 生成文件 */
    interface GeneratedFile {
      path: string
      content: string
    }

    /** 预览结果 */
    interface PreviewResult {
      files: GeneratedFile[]
      conflicts: string[]
    }

    /** 写入结果 */
    interface WriteResult {
      written: string[]
      sqlPath: string | null
    }

    /** 打包下载结果 */
    interface DownloadResult {
      filename: string
      base64: string
    }

    /** 执行结果（db:push / 菜单SQL） */
    interface ExecResult {
      output?: string
      executed?: boolean
    }

    /** 生成记录 */
    interface RecordItem {
      recordId: number
      slug: string
      tag: string | null
      mode: 'schema' | 'full' | null
      menuType: 'list' | 'tree' | null
      parentPath: string | null
      icon: string | null
      roleCodes: string[] | null
      tableConfig: TableConfig | null
      usageConfig: UsageConfig | null
      dictFields: Record<string, string> | null
      createTime?: Date
      updateTime?: Date
    }

    /** 生成记录搜索参数 */
    interface RecordSearchParams {
      pageNum?: number
      pageSize?: number
      slug?: string
      tag?: string
      mode?: 'schema' | 'full'
      menuType?: 'list' | 'tree'
      startTime?: string
      endTime?: string
    }

    /** 生成记录分页列表 */
    type RecordList = Api.Common.PaginatedResponse<RecordItem>
  }
}