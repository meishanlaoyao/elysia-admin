import { BASE_USAGE_FIELDS, usageFieldPool, type ParsedSchema, type SchemaField } from './schema-parser';
import {
    slugToPermissionPrefix,
    slugToUrlPath,
    toApiNamespace,
    toEntityName,
    toTypeFileName,
} from './naming';

export interface AdminTemplateContext {
    group: string;
    name: string;
    tag: string;
    schema: ParsedSchema;
    /** 字段名 -> dict_type；仅用于生成的页面，CLI 不传时保持原样 */
    dictFields?: Record<string, string>;
    /** 字段用途覆盖（搜索/表格/新增/编辑），提供时替代启发式 */
    usage?: UsageConfig;
};

export interface UsageConfig {
    search: string[];
    table: string[];
    create: string[];
    edit: string[];
    /** 新增弹窗表单默认值 */
    defaults?: Record<string, string>;
    /** 字段名 -> 表单控件 */
    controls?: Record<string, string>;
    /** 字段名 -> 搜索控件 */
    searchControls?: Record<string, string>;
    /** 字段名 -> 搜索下拉是否多选 */
    searchMultiple?: Record<string, boolean>;
    /** 字段名 -> 上传数量上限 */
    uploadLimits?: Record<string, number>;
};

/** 字符串列只能存 1 个文件地址；json / jsonb 才允许数量上限 */
function canStoreMultiUpload(field: SchemaField): boolean {
    return field.preset === 'files' || field.drizzleType === 'json' || field.drizzleType === 'jsonb';
}

export function uploadLimitOf(field: SchemaField, usage?: UsageConfig): number {
    if (!canStoreMultiUpload(field)) return 1;
    const limit = usage?.uploadLimits?.[field.name];
    if (limit && limit >= 1) return limit;
    return field.preset === 'files' || field.drizzleType === 'json' || field.drizzleType === 'jsonb' ? 9 : 1;
}

export function isMultiUpload(field: SchemaField, usage?: UsageConfig): boolean {
    if (!canStoreMultiUpload(field)) return false;
    const control = usage?.controls?.[field.name];
    const isUpload = control === 'upload' || (!control && field.preset === 'files');
    return isUpload && uploadLimitOf(field, usage) > 1;
}

export function searchControlOf(field: SchemaField, usage?: UsageConfig, dictType?: string): string {
    const selected = usage?.searchControls?.[field.name];
    if (selected === 'input' || selected === 'select' || selected === 'date' || selected === 'daterange') return selected;
    if (dictType || field.tsType === 'boolean') return 'select';
    if (field.drizzleType === 'date') return 'date';
    if (field.tsType === 'Date' || field.drizzleType === 'timestamp') return 'daterange';
    return 'input';
}

function escapeTsString(value: string): string {
    return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
};

/** 生成表单字段初始值字面量：优先用步骤4默认值，否则沿用类型惯例 */
export function formDefaultLiteral(field: SchemaField, defaults?: Record<string, string>, usage?: UsageConfig): string {
    const raw = defaults?.[field.name]?.trim();
    const multiUpload = isMultiUpload(field, usage);
    if (!raw) {
        if (multiUpload || field.preset === 'files') return multiUpload ? '[]' : "''";
        if (field.tsType === 'boolean') return 'true';
        if (field.tsType === 'number') return 'undefined';
        return "''";
    };
    if (multiUpload || field.preset === 'files') {
        try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.every((item) => typeof item === 'string')) return JSON.stringify(parsed);
        } catch { /* 非法默认值回落为空列表 */ }
        return multiUpload ? '[]' : "''";
    };
    if (field.tsType === 'boolean') return raw === 'false' ? 'false' : 'true';
    if (field.tsType === 'number') {
        const num = Number(raw);
        return Number.isFinite(num) ? String(num) : 'undefined';
    };
    return `'${escapeTsString(raw)}'`;
};

function dictTypeOf(ctx: AdminTemplateContext, fieldName: string): string | undefined {
    return ctx.dictFields?.[fieldName];
};

function dictImportBlock(types: string[]): string {
    if (types.length === 0) return '';
    return `import { useDictStore } from '@/store/modules/dict'\n\nconst dictStore = useDictStore()\n\n`;
};

function dictDataBlock(types: string[]): string {
    if (types.length === 0) return '';
    return `const { ${types.join(', ')} } = dictStore.getDictData([${types.map((t) => `'${t}'`).join(', ')}])\n`;
};

function dictOptionsExpr(dictType: string): string {
    return `${dictType}.value.map((item) => ({ label: item.dictLabel, value: item.dictValue }))`;
};

function searchFormField(field: SchemaField, dictType?: string, usage?: UsageConfig): string {
    const control = searchControlOf(field, usage, dictType);
    if (control === 'select') {
        const options = dictType
            ? dictOptionsExpr(dictType)
            : field.tsType === 'boolean'
                ? `[{ label: '是', value: true }, { label: '否', value: false }]`
                : '[]';
        const multiple = usage?.searchMultiple?.[field.name] ? '\n            multiple: true,' : '';
        return `    {
        label: '${field.label}',
        key: '${field.name}',
        type: 'select',
        props: {
            placeholder: '请选择${field.label}',
            clearable: true,${multiple}
            options: ${options},
        },
    }`;
    }
    if (control === 'date' || control === 'daterange') {
        return `    {
        label: '${field.label}',
        key: '${field.name}',
        type: '${control}',
        props: { placeholder: '请选择${field.label}', clearable: true },
    }`;
    }
    return `    {
        label: '${field.label}',
        key: '${field.name}',
        type: 'input',
        props: { placeholder: '请输入${field.label}' },
        clearable: true,
    }`;
};

function uploadFormField(field: SchemaField, usage?: UsageConfig): string {
    return `    {
        label: '${field.label}',
        key: '${field.name}',
        type: 'upload',
        span: 24,
        props: { limit: ${uploadLimitOf(field, usage)}, listType: 'text' },
    }`;
}

/** 未选手动控件时，按字段类型推断 */
export function inferFormControl(field: SchemaField, dictType?: string): string {
    if (dictType) return 'select';
    if (field.preset === 'files') return 'upload';
    if (field.tsType === 'boolean') return 'switch';
    if (field.name === 'remark' || field.drizzleType === 'text' || field.drizzleType === 'json' || field.drizzleType === 'jsonb') return 'textarea';
    if (field.name === 'parentId') return 'cascader';
    if (field.name === 'sort' || field.tsType === 'number') return 'number';
    if (field.drizzleType === 'date') return 'date';
    if (field.tsType === 'Date' || field.drizzleType === 'timestamp') return 'datetime';
    if (field.drizzleType === 'time') return 'timepicker';
    return 'input';
}

export function controlOf(ctx: AdminTemplateContext, field: SchemaField): string {
    return ctx.usage?.controls?.[field.name] || inferFormControl(field, dictTypeOf(ctx, field.name));
}

function optionControlExpr(field: SchemaField, dictType?: string): string {
    if (dictType) return dictOptionsExpr(dictType);
    if (field.tsType === 'boolean') return `[{ label: '是', value: true }, { label: '否', value: false }]`;
    return '[]';
}

/** 按步骤4所选控件生成 ArtForm 表单项 */
export function dialogFormField(field: SchemaField, dictType?: string, control?: string, usage?: UsageConfig): string {
    const type = control || inferFormControl(field, dictType);
    if (type === 'upload') return uploadFormField(field, usage);
    if (type === 'editor') {
        return `    {
        label: '${field.label}',
        key: '${field.name}',
        span: 24,
    }`;
    }
    if (type === 'select' || type === 'radiogroup' || type === 'checkboxgroup' || type === 'cascader' || type === 'treeselect') {
        return `    {
        label: '${field.label}',
        key: '${field.name}',
        type: '${type}',
        props: {
            placeholder: '请选择${field.label}',
            clearable: true,
            options: ${optionControlExpr(field, dictType)},
        },
    }`;
    }
    if (type === 'switch' || type === 'checkbox') {
        return `    {
        label: '${field.label}',
        key: '${field.name}',
        type: '${type}',
    }`;
    }
    if (type === 'textarea') {
        return `    {
        label: '${field.label}',
        key: '${field.name}',
        type: 'input',
        span: 24,
        props: { type: 'textarea', rows: 3, placeholder: '请输入${field.label}' },
    }`;
    }
    if (type === 'number' || type === 'rate' || type === 'slider') {
        return `    {
        label: '${field.label}',
        key: '${field.name}',
        type: '${type}',
        props: { placeholder: '请输入${field.label}' },
    }`;
    }
    if (type === 'date' || type === 'datetime' || type === 'daterange' || type === 'datetimerange' || type === 'timepicker' || type === 'timeselect') {
        return `    {
        label: '${field.label}',
        key: '${field.name}',
        type: '${type}',
        props: { placeholder: '请选择${field.label}' },
    }`;
    }
    if (type === 'inputtag') {
        return `    {
        label: '${field.label}',
        key: '${field.name}',
        type: 'inputtag',
        props: { placeholder: '请输入${field.label}' },
    }`;
    }
    return `    {
        label: '${field.label}',
        key: '${field.name}',
        type: 'input',
        props: { placeholder: '请输入${field.label}' },
    }`;
};

export function editorSlotBlock(fields: SchemaField[], controlOfField: (field: SchemaField) => string): string {
    return fields
        .filter((field) => controlOfField(field) === 'editor')
        .map((field) => `                <template #${field.name}>
                    <ArtWangEditor v-model="formData.${field.name}" height="360px" />
                </template>`)
        .join('\n');
}

function tableColumn(field: SchemaField, dictType?: string, usage?: UsageConfig): string {
    if (field.preset === 'files' || usage?.controls?.[field.name] === 'upload') {
        return `            {
                prop: '${field.name}',
                label: '${field.label}',
                align: 'center',
                formatter: (row) => Array.isArray(row.${field.name}) ? row.${field.name}.length + ' 个文件' : (row.${field.name} ? '1 个文件' : '—'),
            }`;
    }
    if (dictType) {
        return `            {
                prop: '${field.name}',
                label: '${field.label}',
                align: 'center',
                formatter: (row) => dictStore.getDictLabel('${dictType}', row.${field.name}),
            }`;
    }
    if (field.tsType === 'boolean') {
        return `            {
                prop: '${field.name}',
                label: '${field.label}',
                align: 'center',
                formatter: (row) => h(ElTag, {
                    type: row.${field.name} ? 'success' : 'danger',
                }, () => row.${field.name} ? '是' : '否'),
            }`;
    };
    if (field.tsType === 'Date' || field.drizzleType === 'timestamp') {
        return `            {
                prop: '${field.name}',
                label: '${field.label}',
                align: 'center',
                formatter: (row) => row.${field.name} ? dayjs(row.${field.name}).format('YYYY-MM-DD HH:mm:ss') : '',
            }`;
    };
    return `            { prop: '${field.name}', label: '${field.label}', align: 'center' }`;
};

/** 表格列字段：有用途配置时按 usage.table 从主键/业务/公共字段选取 */
export function resolveTableFields(ctx: AdminTemplateContext): SchemaField[] {
    if (!ctx.usage) return ctx.schema.formFields.filter((f) => f.name !== 'remark').slice(0, 5);
    return usageFieldPool(ctx.schema).filter((f) => ctx.usage!.table.includes(f.name));
}

/** 弹窗字段：有用途配置时按新增或编辑勾选选取 */
export function resolveDialogFields(ctx: AdminTemplateContext): SchemaField[] {
    if (!ctx.usage) return ctx.schema.formFields.filter((f) => f.name !== 'remark');
    return usageFieldPool(ctx.schema).filter(
        (f) => !f.isPrimaryKey && (ctx.usage!.create.includes(f.name) || ctx.usage!.edit.includes(f.name)),
    );
}

function formDataInit(fields: SchemaField[], pk: SchemaField, defaults?: Record<string, string>, usage?: UsageConfig): string {
    const lines = [`        ${pk.name}: undefined`];
    for (const field of fields) {
        if (field.name === pk.name) continue;
        lines.push(`        ${field.name}: ${formDefaultLiteral(field, defaults, usage)}`);
    };
    lines.push(`        remark: ''`);
    return lines.join(',\n');
};

function formDataReset(fields: SchemaField[], pk: SchemaField, defaults?: Record<string, string>, usage?: UsageConfig): string {
    const lines = [`        ${pk.name}: undefined`];
    for (const field of fields) {
        if (field.name === pk.name) continue;
        const fallback = formDefaultLiteral(field, defaults, usage);
        if (field.tsType === 'boolean') {
            lines.push(`        ${field.name}: isEdit ? row.${field.name} : ${fallback}`);
        } else {
            lines.push(`        ${field.name}: isEdit && row.${field.name} ? row.${field.name} || ${fallback} : ${fallback}`);
        };
    };
    lines.push(`        remark: isEdit && row.remark ? row.remark || '' : ''`);
    return lines.join(',\n');
};

function validationRules(ctx: AdminTemplateContext): string {
    const schema = ctx.schema;
    if (schema.requiredFields.length === 0) return 'const rules: FormRules = {}';
    const lines = schema.requiredFields.map((name) => {
        const field = schema.businessFields.find((f) => f.name === name);
        const label = field?.label ?? name;
        const control = field ? controlOf(ctx, field) : 'input';
        const selectLike = ['select', 'switch', 'checkbox', 'checkboxgroup', 'radiogroup', 'date', 'datetime', 'daterange', 'datetimerange', 'timepicker', 'timeselect', 'cascader', 'treeselect'].includes(control);
        const message = control === 'upload' ? `请上传${label}` : selectLike ? `请选择${label}` : `请输入${label}`;
        const trigger = control === 'upload' || selectLike ? 'change' : 'blur';
        return `    ${name}: [
        { required: true, message: '${message}', trigger: '${trigger}' },
    ]`;
    });
    return `const rules: FormRules = {\n${lines.join(',\n')}\n}`;
};

function pkDeleteArg(pk: SchemaField): string {
    return pk.tsType === 'number'
        ? `row.${pk.name} as number`
        : `row.${pk.name} as string`;
};

function pkArrayCast(pk: SchemaField): string {
    return pk.tsType === 'number'
        ? `selectedRows.value.map((item) => item.${pk.name} as number)`
        : `selectedRows.value.map((item) => item.${pk.name} as string).join(',')`;
};

export function renderTypesDts(ctx: AdminTemplateContext): string {
    const ns = toApiNamespace(ctx.group, ctx.name);
    const entity = toEntityName(ctx.name);
    const pk = ctx.schema.pkField;
    const itemFields = [pk, ...ctx.schema.businessFields];
    const searchPick = ctx.schema.listQueryFields.map((f) => `'${f.name}'`).join(' | ') || `'${pk.name}'`;
    const optionalBase = [
        ...BASE_USAGE_FIELDS,
        { name: 'delFlag', tsType: 'boolean' as const },
    ].filter((b) => !itemFields.some((f) => f.name === b.name));
    return `declare namespace Api {
    namespace ${ns} {
        interface ${entity}ListItem {
${[...itemFields, ...optionalBase].map((f) => `            ${f.name}?: ${isMultiUpload(f as SchemaField, ctx.usage) ? 'string[]' : f.tsType === 'Date' ? 'Date' : ('tsType' in f ? f.tsType : 'string')};`).join('\n')}
        }

        type ${entity}List = Api.Common.PaginatedResponse<${entity}ListItem>

        type ${entity}SearchParams = Partial<
            Pick<${entity}ListItem, ${searchPick}> &
            Api.Common.CommonSearchParams
        >
    }
}
`;
};

export function renderApiTs(ctx: AdminTemplateContext): string {
    const ns = toApiNamespace(ctx.group, ctx.name);
    const entity = toEntityName(ctx.name);
    const urlPath = slugToUrlPath(`${ctx.group}-${ctx.name}`);
    return `import request from '@/utils/http'

export function fetchCreate${entity}(data: Api.${ns}.${entity}ListItem) {
    return request.post({
        url: '/api${urlPath}',
        data,
        showSuccessMessage: true,
        showErrorMessage: true,
    })
}

export function fetchGet${entity}List(params: Api.${ns}.${entity}SearchParams) {
    return request.get<Api.${ns}.${entity}List>({
        url: '/api${urlPath}/list',
        params,
    })
}

export function fetchUpdate${entity}(data: Api.${ns}.${entity}ListItem) {
    return request.put({
        url: '/api${urlPath}',
        data,
        showSuccessMessage: true,
        showErrorMessage: true,
    })
}

export function fetchDelete${entity}(ids: number | number[] | string) {
    const str = Array.isArray(ids) ? ids.join(',') : ids.toString()
    return request.del({
        url: \`/api${urlPath}/\${str}\`,
        showSuccessMessage: true,
        showErrorMessage: true,
    })
}
`;
};

export function renderIndexVue(ctx: AdminTemplateContext): string {
    const ns = toApiNamespace(ctx.group, ctx.name);
    const entity = toEntityName(ctx.name);
    const perm = slugToPermissionPrefix(`${ctx.group}-${ctx.name}`);
    const pk = ctx.schema.pkField;
    const searchComponent = `${entity}Search`;
    const dialogComponent = `${entity}Dialog`;
    const tableFields = resolveTableFields(ctx);
    const tableColumns = tableFields
        .map((f) => tableColumn(f, dictTypeOf(ctx, f.name), ctx.usage))
        .join(',\n');
    const usedDictTypes = [...new Set(
        tableFields
            .map((f) => dictTypeOf(ctx, f.name))
            .filter((t): t is string => Boolean(t)),
    )];
    const dictImport = dictImportBlock(usedDictTypes);
    return `<template>
    <div class="${ctx.name}-page art-full-height">
        <${searchComponent} v-model="searchForm" @search="handleSearch" @reset="resetSearchParams" />
        <ElCard class="art-table-card" shadow="never">
            <ArtTableHeader v-model:columns="columnChecks" :loading="loading" @refresh="refreshData">
                <template #left>
                    <ElSpace wrap>
                        <ElButton v-ripple @click="showDialog('add')" v-auth="'${perm}:create'">新增${ctx.tag}</ElButton>
                        <ElButton type="danger" :disabled="selectedRows.length === 0" @click="handleBatchDelete"
                            v-ripple v-auth="'${perm}:delete'">
                            批量删除
                        </ElButton>
                    </ElSpace>
                </template>
            </ArtTableHeader>
            <ArtTable :loading="loading" :data="data" :columns="columns" :pagination="pagination"
                @selection-change="handleSelectionChange" @pagination:size-change="handleSizeChange"
                @pagination:current-change="handleCurrentChange">
            </ArtTable>
            <${dialogComponent} v-model:visible="dialogVisible" :type="dialogType" :data="currentRowData"
                @submit="refreshData" />
        </ElCard>
    </div>
</template>

<script setup lang="ts">
import dayjs from 'dayjs'
import { useAuth } from '@/hooks'
import { DialogType } from '@/types'
import { useTable } from '@/hooks/core/useTable'
import { ElMessage, ElMessageBox, ElTag, ElSpace } from 'element-plus'
import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
import ${searchComponent} from './modules/${ctx.name}-search.vue'
import ${dialogComponent} from './modules/${ctx.name}-dialog.vue'
import { fetchGet${entity}List, fetchDelete${entity} } from '@/api/${ctx.group}/${ctx.name}'
${dictImport}
type ${entity}ListItem = Api.${ns}.${entity}ListItem

defineOptions({ name: '${entity}' })

const auth = useAuth()

const dialogType = ref<DialogType>('add')
const dialogVisible = ref(false)
const currentRowData = ref<Partial<${entity}ListItem>>({})
const selectedRows = ref<${entity}ListItem[]>([])

const searchForm = ref({
${ctx.schema.listQueryFields.map((f) => `    ${f.name}: undefined,`).join('\n')}
})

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
    refreshData,
} = useTable({
    core: {
        apiFn: fetchGet${entity}List,
        apiParams: searchForm.value,
        paginationKey: { current: 'pageNum', size: 'pageSize' },
        columnsFactory: () => [
            { type: 'selection' },
            { type: 'index', width: 60, label: '序号', align: 'center' },
${tableColumns},${ctx.usage ? '' : `
            {
                prop: 'createTime',
                label: '创建时间',
                align: 'center',
                formatter: (row) => row.createTime ? dayjs(row.createTime).format('YYYY-MM-DD HH:mm:ss') : '',
            },`}
            {
                prop: 'operation',
                label: '操作',
                width: 120,
                align: 'center',
                fixed: 'right',
                formatter: (row) => {
                    const buttons = []
                    if (auth.hasAuth('${perm}:update')) {
                        buttons.push(h(ArtButtonTable, {
                            type: 'edit',
                            onClick: () => showDialog('edit', row),
                        }))
                    }
                    if (auth.hasAuth('${perm}:delete')) {
                        buttons.push(h(ArtButtonTable, {
                            type: 'delete',
                            onClick: () => handleDelete(row),
                        }))
                    }
                    return h('div', buttons)
                },
            },
        ],
    },
})

const handleSearch = (params: Record<string, any>) => {
    Object.assign(searchParams, params)
    getData()
}

const handleSelectionChange = (selection: ${entity}ListItem[]): void => {
    selectedRows.value = selection
}

const showDialog = (type: DialogType, row?: ${entity}ListItem): void => {
    dialogType.value = type
    currentRowData.value = row || {}
    nextTick(() => {
        dialogVisible.value = true
    })
}

const handleDelete = (row: ${entity}ListItem): void => {
    ElMessageBox.confirm('确定要删除该记录吗？', '删除', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'error',
    }).then(() => {
        fetchDelete${entity}(${pkDeleteArg(pk)}).then(() => refreshData())
    })
}

const handleBatchDelete = (): void => {
    if (selectedRows.value.length === 0) {
        ElMessage.warning('请选择要删除的数据')
        return
    }
    ElMessageBox.confirm('确定要删除选中的记录吗？', '批量删除', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'error',
    }).then(() => {
        const ids = ${pkArrayCast(pk)}
        fetchDelete${entity}(ids).then(() => refreshData())
    })
}
</script>
`;
};

export function renderSearchVue(ctx: AdminTemplateContext): string {
    const searchItems = ctx.schema.listQueryFields
        .map((f) => searchFormField(f, dictTypeOf(ctx, f.name), ctx.usage))
        .join(',\n');
    const usedDictTypes = [...new Set(
        ctx.schema.listQueryFields
            .map((f) => dictTypeOf(ctx, f.name))
            .filter((t): t is string => Boolean(t)),
    )];
    return `<template>
    <ArtSearchBar ref="searchBarRef" v-model="formData" :items="formItems" @reset="handleReset" @search="handleSearch" />
</template>

<script setup lang="ts">
${dictImportBlock(usedDictTypes)}interface Props {
    modelValue: Record<string, any>
}
interface Emits {
    (e: 'update:modelValue', value: Record<string, any>): void
    (e: 'search', params: Record<string, any>): void
    (e: 'reset'): void
}
const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const searchBarRef = ref()
${dictDataBlock(usedDictTypes)}const formData = computed({
    get: () => props.modelValue,
    set: (val) => emit('update:modelValue', val),
})

const formItems = computed(() => [
${searchItems || `    // TODO: 添加搜索字段`}
])

function handleReset() {
    emit('reset')
}

async function handleSearch() {
    await searchBarRef.value.validate()
    emit('search', formData.value)
}
</script>
`;
};

export function renderDialogVue(ctx: AdminTemplateContext): string {
    const ns = toApiNamespace(ctx.group, ctx.name);
    const entity = toEntityName(ctx.name);
    const pk = ctx.schema.pkField;
    const dialogFields = resolveDialogFields(ctx);
    const formItems = [
        ...dialogFields.map((f) => dialogFormField(f, dictTypeOf(ctx, f.name), controlOf(ctx, f), ctx.usage)),
        ...(!ctx.usage
            ? [`    {
        label: '备注',
        key: 'remark',
        type: 'input',
        span: 24,
        props: { type: 'textarea', rows: 3, placeholder: '请输入备注' },
    }`]
            : []),
    ].join(',\n');
    const usedDictTypes = [...new Set(
        dialogFields
            .map((f) => dictTypeOf(ctx, f.name))
            .filter((t): t is string => Boolean(t)),
    )];
    const dictImport = dictImportBlock(usedDictTypes);
    const dictData = dictDataBlock(usedDictTypes);
    const editorSlots = editorSlotBlock(dialogFields, (field) => controlOf(ctx, field));
    const dialogWidth = editorSlots ? '800px' : '600px';
    const editorImport = editorSlots ? `import ArtWangEditor from '@/components/core/forms/art-wang-editor/index.vue'\n` : '';

    return `<template>
    <ElDialog v-model="dialogVisible" :title="dialogType === 'add' ? '新增${ctx.tag}' : '编辑${ctx.tag}'" width="${dialogWidth}"
        align-center @closed="handleClosed">
        <ArtForm ref="formRef" v-model="formData" :items="formItems" :rules="rules" :span="12" label-width="80px"
            :show-reset="false" :show-submit="false">
${editorSlots}
        </ArtForm>
        <template #footer>
            <ElButton @click="dialogVisible = false">取消</ElButton>
            <ElButton type="primary" :loading="loading" @click="handleSubmit">提交</ElButton>
        </template>
    </ElDialog>
</template>

<script setup lang="ts">
import type { FormRules } from 'element-plus'
import type { FormItem } from '@/components/core/forms/art-form/index.vue'
import ArtForm from '@/components/core/forms/art-form/index.vue'
${editorImport}
import { fetchCreate${entity}, fetchUpdate${entity} } from '@/api/${ctx.group}/${ctx.name}'
${dictImport}
interface Props {
    visible: boolean
    type: string
    data?: Partial<Api.${ns}.${entity}ListItem>
}
interface Emits {
    (e: 'update:visible', value: boolean): void
    (e: 'submit'): void
}
const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const dialogVisible = computed({
    get: () => props.visible,
    set: (value) => emit('update:visible', value),
})
const dialogType = computed(() => props.type)
const loading = ref(false)
const formRef = ref()
${dictData}
const formData = reactive({
${formDataInit(ctx.schema.formFields, pk, ctx.usage?.defaults, ctx.usage)}
})

const formItems = computed<FormItem[]>(() => [
${formItems}
])

${validationRules(ctx)}

const initFormData = () => {
    loading.value = false
    const isEdit = props.type === 'edit' && props.data
    const row = props.data || {}
    Object.assign(formData, {
${formDataReset(ctx.schema.formFields, pk, ctx.usage?.defaults, ctx.usage)}
    })
}

watch(
    () => props.visible,
    (visible) => {
        if (visible) nextTick(() => initFormData())
    },
)

const handleSubmit = () => {
    if (!formRef.value) return
    formRef.value.validate().then(async () => {
        try {
            loading.value = true
            if (dialogType.value === 'add') {
                await fetchCreate${entity}(formData)
            } else {
                await fetchUpdate${entity}(formData)
            }
            emit('submit')
            dialogVisible.value = false
        } catch {
            loading.value = false
        }
    }).catch(() => {
        ElMessage.error('表单校验失败，请检查输入')
    })
}

const handleClosed = () => {
    formRef.value?.reset()
}
</script>
`;
};

export function renderAdminPage(ctx: AdminTemplateContext): Record<string, string> {
    const typeFile = toTypeFileName(ctx.group, ctx.name);
    return {
        [`src/types/api/${typeFile}.d.ts`]: renderTypesDts(ctx),
        [`src/api/${ctx.group}/${ctx.name}.ts`]: renderApiTs(ctx),
        [`src/views/${ctx.group}/${ctx.name}/index.vue`]: renderIndexVue(ctx),
        [`src/views/${ctx.group}/${ctx.name}/modules/${ctx.name}-search.vue`]: renderSearchVue(ctx),
        [`src/views/${ctx.group}/${ctx.name}/modules/${ctx.name}-dialog.vue`]: renderDialogVue(ctx),
    };
};

export function slugFromGroupName(group: string, name: string): string {
    return `${group}-${name}`;
};

export function parseGroupNameArgs(argv: string[]): { group: string; name: string } | null {
    const positional = argv.filter((arg) => !arg.startsWith('--'));
    if (positional.length < 2) return null;
    return { group: positional[0], name: positional[1] };
};