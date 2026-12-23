<!-- 代码生成预览弹窗：左侧文件树 + 右侧代码预览 / 下载压缩包 / 写入项目 / 执行建表与菜单 SQL -->
<template>
  <ElDialog v-model="dialogVisible" :title="`生成预览：${props.payload?.slug ?? ''}`" width="1200px" top="6vh" append-to-body
    :close-on-click-modal="false">
    <div v-loading="previewing" class="preview-body">
      <!-- 顶部操作栏：左侧执行 SQL（仅开发环境），右侧主操作 -->
      <div class="codegen-toolbar">
        <div class="toolbar-group">
          <ElTooltip v-if="props.payload?.mode === 'full' && previewFiles.length > 0"
            content="依次执行 db:push（同步表结构）与菜单 SQL（插入菜单、按钮与角色授权），会直接修改数据库" placement="top">
            <ElButton size="small" type="warning" plain :disabled="!sqlContent" @click="handleRunSql">
              <ArtSvgIcon icon="ri:flashlight-line" class="mr-1" />执行 SQL（建表 + 菜单）
            </ElButton>
          </ElTooltip>
        </div>
        <div class="toolbar-group">
          <ElButton size="small" :loading="previewing" @click="handlePreview">
            <ArtSvgIcon icon="ri:refresh-line" class="mr-1" />重新生成
          </ElButton>
          <ElButton size="small" :disabled="previewFiles.length === 0" @click="handleDownload">
            <ArtSvgIcon icon="ri:download-cloud-2-line" class="mr-1" />下载压缩包
          </ElButton>
          <ElDropdown split-button type="primary" size="small" :disabled="previewFiles.length === 0"
            @click="handleWriteCommand('write')" @command="handleWriteCommand">
            <ArtSvgIcon icon="ri:folder-download-line" class="mr-1" />写入项目
            <template #dropdown>
              <ElDropdownMenu>
                <ElDropdownItem command="write">
                  <ArtSvgIcon icon="ri:folder-download-line" class="dropdown-item-icon" />
                  写入项目
                </ElDropdownItem>
                <ElDropdownItem command="sql" :disabled="!sqlContent">
                  <ArtSvgIcon icon="ri:terminal-box-line" class="dropdown-item-icon" />
                  执行 SQL
                </ElDropdownItem>
                <ElDropdownItem command="writeSql" :disabled="!sqlContent" divided>
                  <ArtSvgIcon icon="ri:play-circle-line" class="dropdown-item-icon" />
                  写入项目并执行 SQL
                </ElDropdownItem>
              </ElDropdownMenu>
            </template>
          </ElDropdown>
        </div>
      </div>

      <ElAlert v-if="conflicts.length > 0" type="warning" :closable="false" show-icon
        :title="`以下目标文件已存在，写入时将被强制覆盖：${conflicts.join('、')}`" />

      <!-- 主区域：左侧文件树 + 右侧代码预览 -->
      <div v-if="previewFiles.length > 0" class="preview-main">
        <div class="tree-panel">
          <div class="tree-panel-header">
            <ArtSvgIcon icon="ri:file-list-3-line" class="mr-1" />
            <span class="tree-panel-title">产物目录</span>
            <span v-if="previewFiles.length > 0" class="tree-panel-count">{{ previewFiles.length }} 个文件</span>
          </div>
          <ElScrollbar class="tree-panel-body">
            <ElTree :key="treeKey" :data="fileTree" node-key="path" default-expand-all highlight-current
              :expand-on-click-node="false" :current-key="activeFile" @node-click="handleNodeClick">
              <template #default="{ data }">
                <span class="tree-node" :class="{ 'is-file': data.isFile, 'is-conflict': data.conflict }">
                  <ArtSvgIcon v-if="!data.isFile" icon="ri:folder-3-line" class="tree-node-icon is-folder" />
                  <ArtSvgIcon v-else :icon="fileIcon(data.label)" class="tree-node-icon"
                    :style="{ color: fileIconColor(data.label) }" />
                  <span class="tree-node-label">{{ data.label }}</span>
                  <ArtSvgIcon v-if="data.conflict" icon="ri:error-warning-line" class="tree-node-conflict" />
                </span>
              </template>
            </ElTree>
          </ElScrollbar>
        </div>

        <div v-if="activeFileData" class="code-panel">
          <div class="code-panel-header">
            <ArtSvgIcon :icon="fileIcon(activeFileData.path)" class="mr-1"
              :style="{ color: fileIconColor(activeFileData.path) }" />
            <span class="codegen-file-path">{{ activeFileData.path }}</span>
            <ElButton size="small" text type="primary" @click="copyFile(activeFileData)">
              <ArtSvgIcon icon="ri:file-copy-line" class="mr-1" />复制
            </ElButton>
            <ElButton size="small" text type="primary" @click="downloadOne(activeFileData)">
              <ArtSvgIcon icon="ri:download-2-line" class="mr-1" />下载
            </ElButton>
          </div>
          <ElScrollbar class="code-panel-body">
            <pre class="codegen-code"><code>{{ activeFileData.content }}</code></pre>
          </ElScrollbar>
        </div>
      </div>
      <ElEmpty v-else description="暂无预览内容" />
    </div>

    <template #footer>
      <ElButton @click="dialogVisible = false">关 闭</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus'
import ArtSvgIcon from '@/components/core/base/art-svg-icon/index.vue'
import {
  fetchPreviewCodegen,
  fetchWriteCodegen,
  fetchDownloadCodegen,
  fetchPushDb,
  fetchExecuteCodegenSql
} from '@/api/dev/codegen'

interface Props {
  visible: boolean
  /** 由向导 buildPayload() 生成的完整生成参数 */
  payload?: Api.DevCodegen.GenerateParams
}

interface Emits {
  (e: 'update:visible', value: boolean): void
  (e: 'success'): void
}

/** 文件树节点：目录或文件 */
interface TreeNode {
  label: string
  path: string
  isFile: boolean
  conflict?: boolean
  file?: Api.DevCodegen.GeneratedFile
  children?: TreeNode[]
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const dialogVisible = computed({
  get: () => props.visible,
  set: (v: boolean) => emit('update:visible', v)
})

const previewing = ref(false)
const activeFile = ref('')
const previewFiles = ref<Api.DevCodegen.GeneratedFile[]>([])
const conflicts = ref<string[]>([])
const lastSqlPath = ref<string | null>(null)

const sqlContent = computed(
  () => previewFiles.value.find((file) => file.path.endsWith('-init.sql'))?.content ?? ''
)

/** 当前选中的文件对象 */
const activeFileData = computed(
  () => previewFiles.value.find((file) => file.path === activeFile.value)
)

/** 由产物路径构建的目录树（目录在前、文件按名称排序） */
const fileTree = computed<TreeNode[]>(() => buildFileTree(previewFiles.value))

/** 重新生成后强制重建树，保证展开状态重置 */
const treeKey = computed(() => `${previewFiles.value.length}-${previewFiles.value[0]?.path ?? ''}`)

/**
 * 将扁平文件路径列表构建为树形结构
 * 1. 按 `/` 拆分路径，逐级查找/创建目录节点
 * 2. 最后一段作为文件节点，挂上文件内容与冲突标记
 * 3. 排序：目录在前、文件在后，各自按名称字母序
 */
function buildFileTree(files: Api.DevCodegen.GeneratedFile[]): TreeNode[] {
  const root: TreeNode[] = []
  for (const file of files) {
    const parts = file.path.split('/')
    let level = root
    let currentPath = ''
    parts.forEach((part, index) => {
      currentPath = currentPath ? `${currentPath}/${part}` : part
      const isFile = index === parts.length - 1
      let node = level.find((item) => item.label === part && item.isFile === isFile)
      if (!node) {
        node = { label: part, path: currentPath, isFile, children: isFile ? undefined : [] }
        level.push(node)
      }
      if (isFile) {
        node.file = file
        node.conflict = conflicts.value.includes(file.path)
      } else {
        level = node.children!
      }
    })
  }
  const sortLevel = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.isFile !== b.isFile) return a.isFile ? 1 : -1
      return a.label.localeCompare(b.label)
    })
    nodes.forEach((node) => node.children && sortLevel(node.children))
  }
  sortLevel(root)
  return root
}

/** 根据扩展名返回文件图标 */
function fileIcon(name: string): string {
  const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase()
  const iconMap: Record<string, string> = {
    vue: 'ri:vuejs-line',
    ts: 'ri:file-code-line',
    sql: 'ri:database-2-line',
    json: 'ri:braces-line',
    md: 'ri:markdown-line'
  }
  return iconMap[ext] ?? 'ri:file-text-line'
}

/** 根据扩展名返回文件图标颜色 */
function fileIconColor(name: string): string {
  const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase()
  const colorMap: Record<string, string> = {
    vue: '#42b883',
    ts: '#3178c6',
    sql: '#e6a23c',
    json: '#f56c6c',
    md: '#909399'
  }
  return colorMap[ext] ?? '#909399'
}

function shortName(path: string): string {
  const idx = path.lastIndexOf('/')
  return idx === -1 ? path : path.slice(idx + 1)
}

/** 点击树节点：仅在文件节点上切换预览 */
function handleNodeClick(data: TreeNode) {
  if (data.isFile) activeFile.value = data.path
}

/** 打开弹窗时自动生成一次预览 */
watch(
  () => props.visible,
  (v) => {
    if (v && props.payload) handlePreview()
  }
)

/** 请求后端生成预览产物并展示 */
async function handlePreview() {
  if (!props.payload) return
  previewing.value = true
  try {
    const data = await fetchPreviewCodegen(props.payload)
    previewFiles.value = data.files
    conflicts.value = data.conflicts
    activeFile.value = data.files[0]?.path ?? ''
    if (data.conflicts.length > 0) {
      ElMessage.warning('存在同名目标文件，写入时将被强制覆盖')
    }
  } finally {
    previewing.value = false
  }
}

/** 复制单个文件内容到剪贴板 */
async function copyFile(file: Api.DevCodegen.GeneratedFile) {
  try {
    await navigator.clipboard.writeText(file.content)
    ElMessage.success('已复制到剪贴板')
  } catch {
    ElMessage.error('复制失败，请手动选择复制')
  }
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

/** 下载单个文件 */
function downloadOne(file: Api.DevCodegen.GeneratedFile) {
  saveBlob(new Blob([file.content], { type: 'text/plain;charset=utf-8' }), shortName(file.path))
}

/** 下载全部产物的 zip 压缩包 */
async function handleDownload() {
  if (!props.payload) return
  const data = await fetchDownloadCodegen(props.payload)
  const bytes = Uint8Array.from(atob(data.base64), (c) => c.charCodeAt(0))
  saveBlob(new Blob([bytes], { type: 'application/zip' }), data.filename)
  ElMessage.success('压缩包已下载')
}

/** 写入/执行 SQL 命令类型 */
type WriteCommand = 'write' | 'sql' | 'writeSql'

/** 各命令的二次确认文案 */
const WRITE_COMMAND_TIPS: Record<WriteCommand, string> = {
  write: '将把生成的文件写入项目目录（已存在的同名文件将被强制覆盖），并生成 handoff SQL 文件（不会自动执行 SQL）。是否继续？',
  sql: '将执行菜单 SQL（插入菜单、按钮与角色授权），会直接修改数据库。是否继续？',
  writeSql: '将把生成的文件写入项目目录（覆盖同名文件），随后执行菜单 SQL（插入菜单、按钮与角色授权），会直接修改数据库。是否继续？'
}

/**
 * 写入项目下拉命令统一入口
 * 1. 弹出二次确认（按命令展示对应风险提示）
 * 2. write / writeSql：强制覆盖写入产物文件并保存生成记录
 * 3. sql / writeSql：执行生成的菜单 SQL
 * @param command 下拉命令：write=写入项目，sql=执行SQL，writeSql=写入并执行
 */
async function handleWriteCommand(command: WriteCommand) {
  if (!props.payload) return
  await ElMessageBox.confirm(WRITE_COMMAND_TIPS[command], '操作确认', {
    confirmButtonText: '确认执行',
    cancelButtonText: '取消',
    type: 'warning'
  })
  if (command === 'write' || command === 'writeSql') {
    const data = await fetchWriteCodegen(props.payload, true)
    lastSqlPath.value = data.sqlPath
    ElMessage.success(
      `已写入 ${data.written.length} 个文件${data.sqlPath ? `，SQL 文件：${data.sqlPath}` : ''}`
    )
    emit('success')
  }
  if (command === 'sql' || command === 'writeSql') {
    if (!sqlContent.value) return
    await fetchExecuteCodegenSql(sqlContent.value)
    ElMessage.success('菜单 SQL 执行成功，刷新页面后可见新菜单')
  }
}

/**
 * 执行 SQL（建表 + 菜单）：确认后依次执行 db:push 与菜单 SQL
 * 1. 二次确认整体风险
 * 2. db:push 同步表结构，弹窗展示输出
 * 3. 执行菜单 SQL（插入菜单、按钮与角色授权）
 */
async function handleRunSql() {
  if (!sqlContent.value) return
  await ElMessageBox.confirm(
    '将依次执行 db:push（同步表结构到数据库）与菜单 SQL（插入菜单、按钮与角色授权），该操作会直接修改数据库。是否继续？',
    '执行 SQL（建表 + 菜单）',
    { confirmButtonText: '确认执行', cancelButtonText: '取消', type: 'warning' }
  )
  const pushResult = await fetchPushDb()
  ElMessageBox.alert(pushResult.output || '执行完成', 'db:push 输出', { confirmButtonText: '知道了' })
  await fetchExecuteCodegenSql(sqlContent.value)
  ElMessage.success('菜单 SQL 执行成功，刷新页面后可见新菜单')
}
</script>

<style scoped>
.preview-body {
  display: flex;
  flex-direction: column;
  height: calc(88vh - 200px);
  min-height: 420px;
}

/* 顶部操作栏：左侧 SQL 执行（危险操作），右侧主操作 */
.codegen-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  margin-bottom: 12px;
}

.toolbar-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.codegen-toolbar .el-button+.el-button {
  margin-left: 0;
}

.dropdown-item-icon {
  margin-right: 6px;
  font-size: 15px;
}

.preview-body>.el-alert {
  flex-shrink: 0;
  margin-bottom: 12px;
}

/* 主区域：左右双栏 */
.preview-main {
  display: flex;
  flex: 1;
  gap: 12px;
  min-height: 0;
}

/* 左侧文件树面板 */
.tree-panel {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: 260px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}

.tree-panel-header {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  padding: 9px 12px;
  background: var(--el-fill-color-lighter);
  border-bottom: 1px solid var(--el-border-color-lighter);
  border-radius: 8px 8px 0 0;
}

.tree-panel-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--el-text-color-secondary);
}

.tree-panel-count {
  margin-left: auto;
  padding: 1px 8px;
  font-size: 11px;
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  border-radius: 10px;
}

.tree-panel-body {
  flex: 1;
  min-height: 0;
  padding: 6px 4px;
}

.tree-panel :deep(.el-tree) {
  --el-tree-node-content-height: 30px;
  display: inline-block;
  min-width: 100%;
  background: transparent;
  --el-tree-expand-icon-color: var(--el-text-color-secondary);
}

.tree-panel :deep(.el-tree-node__content) {
  border-radius: 6px;
}

.tree-panel :deep(.el-tree-node.is-current > .el-tree-node__content) {
  background: var(--el-color-primary-light-9);
}

.tree-node {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.tree-node-icon {
  flex-shrink: 0;
  font-size: 15px;
}

.tree-node-icon.is-folder {
  color: var(--el-color-warning);
}

.tree-node-label {
  overflow: hidden;
  font-family: var(--el-font-family-mono, monospace);
  font-size: 12.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tree-node.is-conflict .tree-node-label {
  color: var(--el-color-danger);
}

.tree-node-conflict {
  flex-shrink: 0;
  color: var(--el-color-danger);
}

/* 右侧代码面板 */
.code-panel {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}

.code-panel-header {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  padding: 7px 12px;
  background: var(--el-fill-color-lighter);
  border-bottom: 1px solid var(--el-border-color-lighter);
  border-radius: 8px 8px 0 0;
}

.code-panel-header .el-button+.el-button {
  margin-left: 0;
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

.code-panel-body {
  flex: 1;
  min-height: 0;
}

.codegen-code {
  margin: 0;
  padding: 14px 16px;
  font-family: var(--el-font-family-mono, monospace);
  font-size: 12.5px;
  line-height: 1.65;
}
</style>
