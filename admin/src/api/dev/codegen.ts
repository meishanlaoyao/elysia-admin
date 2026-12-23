import request from '@/utils/http'

/**
 * 可用 Schema 列表（仅开发环境后端可用）
 */
export function fetchGetCodegenSchemas() {
  return request.get<string[]>({
    url: '/api/dev/codegen/schemas'
  })
}

/**
 * Schema 字段详情
 */
export function fetchGetCodegenSchema(name: string) {
  return request.get<Api.DevCodegen.SchemaDetail>({
    url: `/api/dev/codegen/schema/${name}`
  })
}

/**
 * 生成向导元数据（父级菜单 / 字典 / 角色）
 */
export function fetchGetCodegenMeta() {
  return request.get<Api.DevCodegen.Meta>({
    url: '/api/dev/codegen/meta'
  })
}

/**
 * 预览生成代码与 handoff SQL
 */
export function fetchPreviewCodegen(data: Api.DevCodegen.GenerateParams) {
  return request.post<Api.DevCodegen.PreviewResult>({
    url: '/api/dev/codegen/preview',
    data,
    showErrorMessage: true
  })
}

/**
 * 写入生成代码（force=true 时强制覆盖已存在的同名目标文件；成功后自动保存生成记录）
 */
export function fetchWriteCodegen(data: Api.DevCodegen.GenerateParams, force = false) {
  return request.post<Api.DevCodegen.WriteResult>({
    url: '/api/dev/codegen/write',
    data: { ...data, force },
    showSuccessMessage: false,
    showErrorMessage: true
  })
}

/**
 * 打包下载生成代码（zip base64）
 */
export function fetchDownloadCodegen(data: Api.DevCodegen.GenerateParams) {
  return request.post<Api.DevCodegen.DownloadResult>({
    url: '/api/dev/codegen/download',
    data,
    showErrorMessage: true
  })
}

/**
 * 执行 bun run db:push（仅开发环境）
 */
export function fetchPushDb() {
  return request.post<Api.DevCodegen.ExecResult>({
    url: '/api/dev/codegen/push-db',
    showSuccessMessage: true,
    showErrorMessage: true
  })
}

/**
 * 执行菜单 SQL（仅开发环境）
 */
export function fetchExecuteCodegenSql(sql: string) {
  return request.post<Api.DevCodegen.ExecResult>({
    url: '/api/dev/codegen/execute-sql',
    data: { sql },
    showErrorMessage: true
  })
}

/**
 * 生成记录分页列表（支持模块标识/中文名模糊、生成模式/数据类型筛选）
 */
export function fetchGetCodegenRecords(params: Api.DevCodegen.RecordSearchParams) {
  return request.get<Api.DevCodegen.RecordList>({
    url: '/api/dev/codegen/records',
    params
  })
}

/**
 * 生成记录详情
 */
export function fetchGetCodegenRecord(id: number) {
  return request.get<Api.DevCodegen.RecordItem>({
    url: `/api/dev/codegen/record/${id}`
  })
}

/**
 * 保存生成记录（仅落库配置，不写文件）
 */
export function fetchSaveCodegenRecord(data: Api.DevCodegen.GenerateParams) {
  return request.post({
    url: '/api/dev/codegen/record',
    data,
    showSuccessMessage: true,
    showErrorMessage: true
  })
}

/**
 * 修改生成记录
 */
export function fetchUpdateCodegenRecord(
  data: Partial<
    Pick<
      Api.DevCodegen.RecordItem,
      | 'recordId'
      | 'tag'
      | 'menuType'
      | 'parentPath'
      | 'icon'
      | 'roleCodes'
      | 'usageConfig'
      | 'dictFields'
    >
  >
) {
  return request.put({
    url: '/api/dev/codegen/record',
    data,
    showSuccessMessage: true,
    showErrorMessage: true
  })
}

/**
 * 删除生成记录（软删，不删除已生成文件）
 */
export function fetchDeleteCodegenRecord(ids: number | number[]) {
  const str = Array.isArray(ids) ? ids.join(',') : ids.toString()
  return request.del({
    url: `/api/dev/codegen/record/${str}`,
    showSuccessMessage: true,
    showErrorMessage: true
  })
}
