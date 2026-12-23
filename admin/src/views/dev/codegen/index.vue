<!-- 代码生成记录（仅开发环境），新增/编辑/预览均在弹窗中完成 -->
<template>
  <div class="codegen-page art-full-height">
    <CodegenSearch v-model="searchForm" @search="handleSearch" @reset="resetSearchParams" />

    <ElCard class="art-table-card codegen-table-card" shadow="never">
      <ArtTableHeader v-model:columns="columnChecks" :loading="loading" @refresh="refreshData">
        <template #left>
          <ElSpace wrap>
            <ElButton @click="showDialog('add')" v-ripple>
              <ArtSvgIcon icon="ri:magic-line" class="mr-1" />
              新增生成
            </ElButton>
            <ElTag type="warning" effect="plain">仅开发环境可用</ElTag>
          </ElSpace>
        </template>
      </ArtTableHeader>

      <ArtTable :loading="loading" :data="data" :columns="columns" :pagination="pagination"
        @pagination:size-change="handleSizeChange" @pagination:current-change="handleCurrentChange" />
    </ElCard>

    <CodegenDialog v-model:visible="dialogVisible" :type="dialogType" :record="currentRecord" @success="refreshData" />
  </div>
</template>

<script setup lang="ts">
import dayjs from 'dayjs'
import { ElMessage, ElMessageBox, ElTag } from 'element-plus'
import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
import ArtSvgIcon from '@/components/core/base/art-svg-icon/index.vue'
import { useTable } from '@/hooks/core/useTable'
import { fetchGetCodegenRecords, fetchDeleteCodegenRecord } from '@/api/dev/codegen'
import CodegenSearch from './modules/codegen-search.vue'
import CodegenDialog from './modules/codegen-dialog.vue'

defineOptions({ name: 'DevCodegen' })

type RecordItem = Api.DevCodegen.RecordItem
type DialogType = 'add' | 'edit' | 'preview'

const dialogVisible = ref(false)
const dialogType = ref<DialogType>('add')
const currentRecord = ref<RecordItem>()

const searchForm = ref<Api.DevCodegen.RecordSearchParams>({})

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
      { type: 'index', width: 56, label: '#' },
      { prop: 'slug', label: '模块标识', minWidth: 160 },
      { prop: 'tag', label: '中文名', minWidth: 110, formatter: (row: RecordItem) => row.tag || '—' },
      { prop: 'mode', label: '生成模式', width: 100, align: 'center', formatter: renderMode },
      { prop: 'menuType', label: '数据类型', width: 90, align: 'center', formatter: renderMenuType },
      { prop: 'parentPath', label: '父级菜单', minWidth: 130, formatter: (row: RecordItem) => row.parentPath || '—' },
      { prop: 'createTime', label: '创建时间', width: 170, align: 'center', formatter: renderTime },
      {
        prop: 'operation',
        label: '操作',
        width: 120,
        fixed: 'right',
        formatter: (row: RecordItem) =>
          h('div', { class: 'op-cell' }, [
            h(ArtButtonTable, { type: 'view', onClick: () => showDialog('preview', row) }),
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

const showDialog = (type: DialogType, row?: RecordItem): void => {
  dialogType.value = type
  currentRecord.value = row
  nextTick(() => {
    dialogVisible.value = true
  })
}

const deleteRecord = (row: RecordItem): void => {
  ElMessageBox.confirm(
    `确定删除「${row.slug}」的生成记录吗？已生成的文件不会受影响。`,
    '删除记录',
    { confirmButtonText: '确定', cancelButtonText: '取消', type: 'warning' }
  )
    .then(() => {
      fetchDeleteCodegenRecord(row.recordId).then(() => {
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
