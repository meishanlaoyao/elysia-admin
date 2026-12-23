<!-- 代码生成预览弹窗：预览产物 / 下载压缩包 / 写入项目 / 执行建表与菜单 SQL -->
<template>
  <ElDialog v-model="dialogVisible" :title="`生成预览：${props.payload?.slug ?? ''}`" width="1100px" top="8vh" append-to-body
    :close-on-click-modal="false">
    <div v-loading="previewing" class="preview-body">
      <!-- 操作栏：重新生成 / 下载压缩包 / 写入项目 -->
      <div class="codegen-file-bar">
        <span class="codegen-file-path">
          {{ previewFiles.length > 0 ? `共 ${previewFiles.length} 个文件` : '正在生成预览…' }}
        </span>
        <ElButton size="small" type="primary" :loading="previewing" @click="handlePreview">重新生成</ElButton>
        <ElButton size="small" :disabled="previewFiles.length === 0" @click="handleDownload">下载压缩包</ElButton>
        <ElButton size="small" type="success" :disabled="previewFiles.length === 0 || conflicts.length > 0"
          @click="handleWrite">写入项目</ElButton>
      </div>
      <ElAlert v-if="conflicts.length > 0" type="error" :closable="false" show-icon class="codegen-tip"
        :title="`以下目标文件已存在，写入会被拒绝：${conflicts.join('、')}`" />
      <ElTabs v-if="previewFiles.length > 0" v-model="activeFile" type="border-card" class="codegen-tabs">
        <ElTabPane v-for="file in previewFiles" :key="file.path" :name="file.path" :label="shortName(file.path)">
          <div class="codegen-file-bar">
            <span class="codegen-file-path">{{ file.path }}</span>
            <ElButton size="small" text @click="copyFile(file)">复制</ElButton>
            <ElButton size="small" text @click="downloadOne(file)">下载</ElButton>
          </div>
          <pre class="codegen-code"><code>{{ file.content }}</code></pre>
        </ElTabPane>
      </ElTabs>
      <ElEmpty v-else description="暂无预览内容" />

      <!-- 完整模式：执行建表 / 菜单 SQL（仅开发环境） -->
      <template v-if="props.payload?.mode === 'full' && previewFiles.length > 0">
        <ElDivider content-position="left">执行（仅开发环境）</ElDivider>
        <ElSpace wrap>
          <ElButton type="warning" @click="handlePushDb">执行建表（db:push）</ElButton>
          <ElButton type="warning" :disabled="!sqlContent" @click="handleExecuteSql">执行菜单 SQL</ElButton>
        </ElSpace>
        <p class="codegen-sub codegen-tip">也可手动执行生成的
          {{ sqlPath || 'SQL 文件' }}；执行按钮会直接修改数据库，请确认环境。</p>
      </template>
    </div>

    <template #footer>
      <ElButton @click="dialogVisible = false">关 闭</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus'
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
const sqlPath = computed(() => lastSqlPath.value)

function shortName(path: string): string {
  const idx = path.lastIndexOf('/')
  return idx === -1 ? path : path.slice(idx + 1)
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
      ElMessage.warning('存在同名目标文件，请先处理后再写入')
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

/** 确认后将产物写入项目目录（生成 handoff SQL，不自动执行） */
async function handleWrite() {
  if (!props.payload) return
  await ElMessageBox.confirm(
    '将把生成的文件写入项目目录，并生成 handoff SQL 文件（不会自动执行 SQL）。是否继续？',
    '写入项目',
    { confirmButtonText: '确认写入', cancelButtonText: '取消', type: 'warning' }
  )
  const data = await fetchWriteCodegen(props.payload)
  lastSqlPath.value = data.sqlPath
  ElMessage.success(
    `已写入 ${data.written.length} 个文件${data.sqlPath ? `，请执行 ${data.sqlPath}` : ''}`
  )
  emit('success')
}

/** 执行 db:push 同步数据库结构 */
async function handlePushDb() {
  await ElMessageBox.confirm(
    'db:push 会将 Schema 变更同步到数据库（可能建表/改表），该操作直接影响数据库结构。是否继续？',
    '执行建表',
    { confirmButtonText: '确认执行', cancelButtonText: '取消', type: 'warning' }
  )
  const data = await fetchPushDb()
  ElMessageBox.alert(data.output || '执行完成', 'db:push 输出', { confirmButtonText: '知道了' })
}

/** 执行生成的菜单 SQL（插入菜单、按钮与角色授权） */
async function handleExecuteSql() {
  if (!sqlContent.value) return
  await ElMessageBox.confirm(
    '将执行菜单 SQL（插入菜单、按钮与角色授权）。请确认当前为开发环境。是否继续？',
    '执行菜单 SQL',
    { confirmButtonText: '确认执行', cancelButtonText: '取消', type: 'warning' }
  )
  await fetchExecuteCodegenSql(sqlContent.value)
  ElMessage.success('菜单 SQL 执行成功，刷新页面后可见新菜单')
}
</script>

<style scoped>
.preview-body {
  min-height: 320px;
  max-height: calc(84vh - 200px);
  overflow-y: auto;
  padding-right: 4px;
}

.codegen-tip {
  margin-top: 12px;
}

.codegen-sub {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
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

.codegen-tabs {
  margin-top: 12px;
}

.codegen-code {
  max-height: 480px;
  margin: 10px 0 0;
  overflow: auto;
  padding: 14px 16px;
  font-family: var(--el-font-family-mono, monospace);
  font-size: 12.5px;
  line-height: 1.65;
  background: var(--el-fill-color-lighter);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}
</style>