<!-- 代码生成记录（仅开发环境）：新增/编辑打开配置向导，预览打开生成预览弹窗 -->
<template>
  <div class="codegen-page art-full-height">
    <CodegenSearch v-model="searchForm" @search="handleSearch" @reset="resetSearchParams" />

    <ElCard class="art-table-card codegen-table-card" shadow="never">
      <ArtTableHeader v-model:columns="columnChecks" :loading="loading" @refresh="refreshData">
        <template #left>
          <ElSpace wrap>
            <ElButton @click="showDialog('add')" v-ripple>
              新增生成
            </ElButton>
            <ElButton type="danger" :disabled="selectedRows.length === 0" @click="handleBatchDelete" v-ripple>
              批量删除
            </ElButton>
            <ElTag type="warning" effect="plain">仅开发环境可用</ElTag>
          </ElSpace>
        </template>
      </ArtTableHeader>

      <ArtTable :loading="loading" :data="data" :columns="columns" :pagination="pagination"
        @selection-change="handleSelectionChange" @pagination:size-change="handleSizeChange"
        @pagination:current-change="handleCurrentChange" />
    </ElCard>

    <CodegenDialog v-model:visible="dialogVisible" :type="dialogType" :record="currentRecord" @success="refreshData" />
    <CodegenPreviewDialog v-model:visible="previewVisible" :payload="previewPayload" @success="refreshData" />
  </div>
</template>

<script setup lang="ts">
import dayjs from 'dayjs'
import { ElMessage, ElMessageBox, ElTag } from 'element-plus'
import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
import { useTable } from '@/hooks/core/useTable'
import { fetchGetCodegenRecords, fetchGetCodegenRecord, fetchDeleteCodegenRecord } from '@/api/dev/codegen'
import CodegenSearch from './modules/codegen-search.vue'
import CodegenDialog from './modules/codegen-dialog.vue'
import CodegenPreviewDialog from './modules/codegen-preview-dialog.vue'
import { recordToGenerateParams } from './modules/codegen-shared'

defineOptions({ name: 'DevCodegen' })

type RecordItem = Api.DevCodegen.RecordItem
type DialogType = 'add' | 'edit'

const dialogVisible = ref(false)
const dialogType = ref<DialogType>('add')
const currentRecord = ref<RecordItem>()
const previewVisible = ref(false)
const previewPayload = ref<Api.DevCodegen.GenerateParams>()

const searchForm = ref<Api.DevCodegen.RecordSearchParams>({})
const selectedRows = ref<RecordItem[]>([])

const renderMode = (row: RecordItem) =>
  h(
    ElTag,
    { type: row.mode === 'schema' ? 'info' : 'success', effect: 'plain' },
    () => (row.mode === 'schema' ? '仅Schema' : '完整生成')
  )

const renderMenuType = (row: RecordItem) =>
  h(
    ElTag,
    { type: row.menuType === 'tree' ? 'warning' : 'primary', effect: 'plain' },
    () => (row.menuType === 'tree' ? '树状' : '列表')
  )

const renderTime = (row: RecordItem) =>
  h('span', { class: 'codegen-time' }, row.createTime ? dayjs(row.createTime).format('YYYY-MM-DD HH:mm:ss') : '—')

const {
  columns,
  columnChecks,
  data,
  loading,
  pagination,
  getData,
  searchParams,
  resetSearchParams,
  handleSizeChange,
  handleCurrentChange,
  refreshData
} = useTable({
  core: {
    apiFn: fetchGetCodegenRecords,
    apiParams: searchForm.value,
    paginationKey: {
      current: 'pageNum',
      size: 'pageSize'
    },
    columnsFactory: () => [
      { type: 'selection' },
      { type: 'index', width: 56, label: '#' },
      { prop: 'slug', label: '模块标识', },
      { prop: 'tag', label: '中文名', formatter: (row: RecordItem) => row.tag || '—' },
      { prop: 'parentPath', label: '父级菜单', formatter: (row: RecordItem) => row.parentPath || '—' },
      { prop: 'mode', label: '生成模式', align: 'center', formatter: renderMode },
      { prop: 'menuType', label: '数据类型', align: 'center', formatter: renderMenuType },
      { prop: 'createTime', label: '创建时间', align: 'center', formatter: renderTime },
      {
        prop: 'operation',
        label: '操作',
        width: 160,
        fixed: 'right',
        formatter: (row: RecordItem) =>
          h('div', { class: 'op-cell' }, [
            h(ArtButtonTable, { type: 'view', onClick: () => showPreview(row) }),
            h(ArtButtonTable, { type: 'edit', onClick: () => showDialog('edit', row) }),
            h(ArtButtonTable, { type: 'delete', onClick: () => deleteRecord(row) })
          ])
      }
    ]
  }
})

const handleSearch = (params: Record<string, any>) => {
  Object.assign(searchParams, params)
  getData()
}

const handleSelectionChange = (selection: RecordItem[]): void => {
  selectedRows.value = selection
}

const showDialog = (type: DialogType, row?: RecordItem): void => {
  dialogType.value = type
  currentRecord.value = row
  nextTick(() => {
    dialogVisible.value = true
  })
}

/** 预览按钮：按记录配置直接打开生成预览弹窗 */
const showPreview = async (row: RecordItem): Promise<void> => {
  try {
    const detail = await fetchGetCodegenRecord(row.recordId)
    previewPayload.value = recordToGenerateParams(detail)
    previewVisible.value = true
  } catch {
    /* 错误提示由 http 层统一处理 */
  }
}

const deleteRecord = (row: RecordItem): void => {
  ElMessageBox.confirm(
    `确定删除「${row.slug}」的生成记录吗？已生成的文件不会受影响。`,
    '删除记录',
    { confirmButtonText: '确定', cancelButtonText: '取消', type: 'warning' }
  )
    .then(() => {
      fetchDeleteCodegenRecord(row.recordId).then(() => {
        selectedRows.value = []
        refreshData()
      })
    })
    .catch(() => {
      ElMessage.info('删除已取消')
    })
}

const handleBatchDelete = (): void => {
  if (selectedRows.value.length === 0) {
    ElMessage.warning('请选择要删除的记录')
    return
  }
  ElMessageBox.confirm(
    `确定删除选中的 ${selectedRows.value.length} 条生成记录吗？已生成的文件不会受影响。`,
    '批量删除',
    { confirmButtonText: '确定', cancelButtonText: '取消', type: 'warning' }
  )
    .then(() => {
      const ids = selectedRows.value.map((item) => item.recordId)
      fetchDeleteCodegenRecord(ids).then(() => {
        selectedRows.value = []
        refreshData()
      })
    })
    .catch(() => {
      ElMessage.info('删除已取消')
    })
}
</script>

<style scoped lang="scss">
.codegen-table-card {
  :deep(.el-card__body) {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
}

:deep(.op-cell) {
  display: inline-flex;
  align-items: center;
}

:deep(.codegen-time) {
  font-variant-numeric: tabular-nums;
}
</style>
