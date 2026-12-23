import type { ParsedSchema } from './schema-parser';
import { slugToModuleVarName, slugToPermissionPrefix, slugToUrlPath } from './naming';
import { controlOf, dialogFormField, editorSlotBlock, formDefaultLiteral, isMultiUpload, resolveDialogFields, resolveTableFields, searchControlOf, type AdminTemplateContext, type UsageConfig } from './admin-templates';
import type { SchemaField } from './schema-parser';
import { toApiNamespace, toEntityName, toTypeFileName } from './naming';

function listDtoFields(schema: ParsedSchema, usage?: UsageConfig): string {
    return schema.listQueryFields
        .map((f) => {
            const control = searchControlOf(f, usage);
            if (control === 'daterange' || (control === 'select' && usage?.searchMultiple?.[f.name])) {
                return `${f.name}: t.Optional(t.Union([t.String({ description: "${f.label}" }), t.Array(t.String())]))`;
            }
            if (f.tsType === 'boolean') return `${f.name}: t.Optional(t.Boolean({ description: "${f.label}" }))`;
            return `${f.name}: t.Optional(t.String({ description: "${f.label}" }))`;
        })
        .join(',\n        ');
}

export function renderTreeRoute(ctx: { slug: string; tag: string }): string {
    const moduleVar = slugToModuleVarName(ctx.slug);
    const urlPath = slugToUrlPath(ctx.slug);
    const perm = slugToPermissionPrefix(ctx.slug);
    return `import type { IRouteModule } from "@/types/route";
import { create, findTree, update, remove } from './handle';
import { CreateDto, TreeDto, UpdateDto } from "./dto";

const ${moduleVar}: IRouteModule = {
    tags: '${ctx.tag}',
    routes: [
        { url: '${urlPath}', method: 'post', summary: '创建', dto: CreateDto, handle: create, meta: { isAuth: true, isLog: true, permission: '${perm}:create' } },
        { url: '${urlPath}/tree', method: 'get', summary: '查询树', dto: TreeDto, handle: findTree, meta: { isAuth: true, permission: '${perm}:query' } },
        { url: '${urlPath}', method: 'put', summary: '更新', dto: UpdateDto, handle: update, meta: { isAuth: true, isLog: true, permission: '${perm}:update' } },
        { url: '${urlPath}/:ids', method: 'delete', summary: '删除', handle: remove, meta: { isAuth: true, isLog: true, permission: '${perm}:delete' } },
    ],
};

export default ${moduleVar};
`;
}

export function renderTreeDto(ctx: { schema: ParsedSchema; usage?: UsageConfig }): string {
    const { schema } = ctx;
    const required = schema.requiredFields.map((f) => `'${f}'`).join(', ');
    const labels = schema.requiredFields.map((name) => {
        const field = schema.businessFields.find((f) => f.name === name)!;
        return `        ${name}: '${field.label}',`;
    }).join('\n');
    const labelsBlock = labels ? `,\n    {\n${labels}\n    }` : '';
    const types = schema.requiredFields.map((name) => {
        const field = schema.businessFields.find((f) => f.name === name)!;
        const tsType = isMultiUpload(field, ctx.usage) || (!ctx.usage && field.preset === 'files') ? 'string[]' : field.tsType === 'number' ? 'number' : field.tsType === 'boolean' ? 'boolean' : 'string';
        return `        ${name}: '${tsType}',`;
    }).join('\n');
    const typesBlock = types ? `,\n    {\n${types}\n    }` : '';
    const searchFields = listDtoFields(schema, ctx.usage);
    const searchBlock = searchFields ? `,\n        ${searchFields}\n    ` : '\n    ';

    return `import { t } from 'elysia';
import { ${schema.insertName}, ${schema.selectName} } from "@database/schema/${schema.schemaImportPath}";
import { CrudDto } from '@/types/dto';

export const CreateDto = CrudDto.create(
    ${schema.insertName},
    ${schema.selectName},
    [${required}]${labelsBlock}${typesBlock}
);

export const UpdateDto = CrudDto.update(${schema.selectName}, '${schema.pkField.name}');

export const TreeDto = {
    query: t.Object({${searchBlock}}),
};
`;
}

export function renderTreeHandle(ctx: { slug: string; tag: string; schema: ParsedSchema; usage?: UsageConfig }): string {
    const { schema, tag } = ctx;
    const pk = schema.pkField;
    const searchDestructure = schema.listQueryFields.map((f) => `        ${f.name},`).join('\n');
    const searchBuilder = schema.listQueryFields
        .map((f) => {
            const control = searchControlOf(f, ctx.usage);
            if (control === 'daterange') {
                return `.dateRange('${f.name}', Array.isArray(${f.name}) ? ${f.name}[0] : (typeof ${f.name} === 'string' ? ${f.name}.split(',')[0] : undefined), Array.isArray(${f.name}) ? ${f.name}[1] : (typeof ${f.name} === 'string' ? ${f.name}.split(',')[1] : undefined))`;
            }
            if (control === 'select' && ctx.usage?.searchMultiple?.[f.name]) {
                return `.in('${f.name}', Array.isArray(${f.name}) ? ${f.name} : (${f.name} ? [${f.name}] : undefined))`;
            }
            if (control === 'select' || control === 'date' || f.tsType === 'boolean' || f.tsType === 'number') return `.eq('${f.name}', ${f.name})`;
            return `.like('${f.name}', ${f.name})`;
        })
        .join('\n        ');

    return `import type { AppContext } from '@/types/app-context';
import { BaseResultData } from '@/core/result';
import {
    InsertOne,
    UpdateByKey,
    SoftDeleteByKeys,
    CreateQueryBuilder,
    FindAll,
} from '@/core/database/repository';
import { ${schema.schemaVarName} } from '@database/schema/${schema.schemaImportPath}';
import { ListToTree } from '@/core/function';

/**
 * 创建${tag}
 * @param ctx 请求上下文，body 见 CreateDto
 * @returns BaseResultData.ok()
 */
export async function create(ctx: AppContext) {
    await InsertOne(${schema.schemaVarName}, ctx);
    return BaseResultData.ok();
}

/**
 * 查询${tag}树（排除软删，按 sort 排序）
 * @param ctx 请求上下文，query 见 TreeDto
 * @returns BaseResultData.ok(tree)
 */
export async function findTree(ctx: AppContext) {
    const {
${searchDestructure}
    } = ctx.query;
    const where = CreateQueryBuilder(${schema.schemaVarName})
        .eq('delFlag', false)
        ${searchBuilder}
        .build();
    const data = await FindAll(${schema.schemaVarName}, where, {
        orderByColumn: 'sort',
        sortRule: 'asc',
    });
    const tree = ListToTree(data, {
        idKey: '${pk.name}',
        parentKey: 'parentId',
        childrenKey: 'children',
        rootValue: 0,
        sortKey: 'sort',
    });
    return BaseResultData.ok(tree);
}

/**
 * 按主键更新${tag}
 * @param ctx 请求上下文，body 见 UpdateDto
 * @returns BaseResultData.ok()
 */
export async function update(ctx: AppContext) {
    await UpdateByKey(${schema.schemaVarName}, '${pk.name}', ctx);
    return BaseResultData.ok();
}

/**
 * 软删除${tag}（设置 delFlag=true）
 * @param ctx 请求上下文，params.ids 为主键（可批量）
 * @returns BaseResultData.ok()
 */
export async function remove(ctx: AppContext) {
    await SoftDeleteByKeys(${schema.schemaVarName}, '${pk.name}', ctx);
    return BaseResultData.ok();
}
`;
}

export function renderTreeTypesDts(ctx: AdminTemplateContext): string {
    const ns = toApiNamespace(ctx.group, ctx.name);
    const entity = toEntityName(ctx.name);
    const pk = ctx.schema.pkField;
    const itemFields = [pk, ...ctx.schema.businessFields];
    const optionalBase = [
        { name: 'createTime', tsType: 'Date' as const },
        { name: 'createBy', tsType: 'string' as const },
        { name: 'updateTime', tsType: 'Date' as const },
        { name: 'updateBy', tsType: 'string' as const },
        { name: 'delFlag', tsType: 'boolean' as const },
        { name: 'remark', tsType: 'string' as const },
    ].filter((b) => !itemFields.some((f) => f.name === b.name));
    const searchPick = ctx.schema.listQueryFields.map((f) => `'${f.name}'`).join(' | ') || `'${pk.name}'`;
    return `declare namespace Api {
    namespace ${ns} {
        interface ${entity}ListItem {
${[...itemFields, ...optionalBase].map((f) => `            ${f.name}?: ${isMultiUpload(f as SchemaField, ctx.usage) ? 'string[]' : f.tsType};`).join('\n')}
            children?: ${entity}ListItem[]
        }

        type ${entity}Tree = ${entity}ListItem[]

        type ${entity}SearchParams = Partial<
            Pick<${entity}ListItem, ${searchPick}>
        >
    }
}
`;
}

export function renderTreeApiTs(ctx: AdminTemplateContext): string {
    const ns = toApiNamespace(ctx.group, ctx.name);
    const entity = toEntityName(ctx.name);
    const apiPath = slugToUrlPath(`${ctx.group}-${ctx.name}`);
    return `import request from '@/utils/http'

export function fetchCreate${entity}(data: Api.${ns}.${entity}ListItem) {
    return request.post({
        url: '/api${apiPath}',
        data,
        showSuccessMessage: true,
        showErrorMessage: true
    })
}

export function fetchGet${entity}Tree(params: Api.${ns}.${entity}SearchParams) {
    return request.get<Api.${ns}.${entity}Tree>({
        url: '/api${apiPath}/tree',
        params
    })
}

export function fetchUpdate${entity}(data: Api.${ns}.${entity}ListItem) {
    return request.put({
        url: '/api${apiPath}',
        data,
        showSuccessMessage: true,
        showErrorMessage: true
    })
}

export function fetchDelete${entity}(ids: number | number[] | string) {
    const str = Array.isArray(ids) ? ids.join(',') : ids.toString()
    return request.del({
        url: \`/api${apiPath}/\${str}\`,
        showSuccessMessage: true,
        showErrorMessage: true
    })
}
`;
}

function searchItem(field: SchemaField, dictType?: string, usage?: UsageConfig): string {
    const control = searchControlOf(field, usage, dictType);
    if (control === 'select') {
        const options = dictType
            ? `${dictType}.value.map((item) => ({ label: item.dictLabel, value: item.dictValue }))`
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
            options: ${options}
        }
    }`;
    }
    if (control === 'date' || control === 'daterange') {
        return `    {
        label: '${field.label}',
        key: '${field.name}',
        type: '${control}',
        props: { placeholder: '请选择${field.label}', clearable: true }
    }`;
    }
    return `    {
        label: '${field.label}',
        key: '${field.name}',
        type: 'input',
        props: { placeholder: '请输入${field.label}' },
        clearable: true
    }`;
}

function tableColumn(field: { name: string; label: string; tsType: string }, entity: string, dictType?: string): string {
    if (dictType) {
        return `    {
        prop: '${field.name}',
        label: '${field.label}',
        formatter: (row: ${entity}ListItem) => dictStore.getDictLabel('${dictType}', row.${field.name})
    }`;
    }
    if (field.tsType === 'boolean') {
        return `    {
        prop: '${field.name}',
        label: '${field.label}',
        align: 'center',
        formatter: (row: ${entity}ListItem) => h(ElTag, { type: row.${field.name} ? 'success' : 'danger' }, () => row.${field.name} ? '是' : '否')
    }`;
    }
    if (field.tsType === 'Date') {
        return `    {
        prop: '${field.name}',
        label: '${field.label}',
        formatter: (row: ${entity}ListItem) => row.${field.name} ? dayjs(row.${field.name}).format('YYYY-MM-DD HH:mm:ss') : ''
    }`;
    }
    return `    { prop: '${field.name}', label: '${field.label}' }`;
}

export function renderTreeIndexVue(ctx: AdminTemplateContext): string {
    const ns = toApiNamespace(ctx.group, ctx.name);
    const entity = toEntityName(ctx.name);
    const perm = slugToPermissionPrefix(`${ctx.group}-${ctx.name}`);
    const pk = ctx.schema.pkField;
    const searchComponent = `${entity}Search`;
    const dialogComponent = `${entity}Dialog`;
    const tableFields = ctx.usage
        ? resolveTableFields(ctx)
        : ctx.schema.businessFields.filter((f) => f.name !== 'remark' && f.name !== 'parentId' && f.name !== 'sort');
    const columns = tableFields.map((f) => tableColumn(f, entity, ctx.dictFields?.[f.name])).join(',\n');
    const usedDictTypes = [...new Set(tableFields.map((f) => ctx.dictFields?.[f.name]).filter((t): t is string => Boolean(t)))];
    const dictImport = usedDictTypes.length
        ? `import { useDictStore } from '@/store/modules/dict'\n\nconst dictStore = useDictStore()\n`
        : '';
    return `<template>
    <div class="${ctx.name}-page art-full-height">
        <${searchComponent} v-model="searchForm" @search="handleSearch" @reset="handleReset" />
        <ElCard class="art-table-card" shadow="never">
            <ArtTableHeader :loading="loading" @refresh="getData">
                <template #left>
                    <ElSpace wrap>
                        <ElButton v-ripple v-auth="'${perm}:create'" @click="showDialog('add')">新增${ctx.tag}</ElButton>
                        <ElButton v-ripple @click="toggleExpand">{{ isExpanded ? '收起' : '展开' }}</ElButton>
                    </ElSpace>
                </template>
            </ArtTableHeader>
            <ArtTable ref="tableRef" rowKey="${pk.name}" :loading="loading" :columns="columns" :data="tableData"
                :stripe="false" :tree-props="{ children: 'children', hasChildren: 'hasChildren' }"
                :default-expand-all="false" />
            <${dialogComponent} v-model:visible="dialogVisible" :type="dialogType" :data="currentRowData"
                :tree-options="tableData" @submit="getData" />
        </ElCard>
    </div>
</template>

<script setup lang="ts">
import dayjs from 'dayjs'
import { useAuth } from '@/hooks'
import { ElTag, ElMessageBox } from 'element-plus'
import { useTableColumns } from '@/hooks/core/useTableColumns'
import { DialogType } from '@/types'
import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
import { fetchDelete${entity}, fetchGet${entity}Tree } from '@/api/${ctx.group}/${ctx.name}'
import ${searchComponent} from './modules/${ctx.name}-search.vue'
import ${dialogComponent} from './modules/${ctx.name}-dialog.vue'
${dictImport}
type ${entity}ListItem = Api.${ns}.${entity}ListItem

defineOptions({ name: '${entity}' })

const auth = useAuth()

const dialogType = ref<DialogType>('add')
const dialogVisible = ref(false)
const currentRowData = ref<Partial<${entity}ListItem>>({})
const loading = ref(false)
const isExpanded = ref(false)
const tableRef = ref()
const tableData = ref<${entity}ListItem[]>([])

const searchForm = ref({
${ctx.schema.listQueryFields.map((f) => `    ${f.name}: undefined,`).join('\n')}
})

const { columnChecks, columns } = useTableColumns(() => [
${columns},${ctx.usage ? '' : `
    {
        prop: 'createTime',
        label: '创建时间',
        formatter: (row: ${entity}ListItem) => row.createTime ? dayjs(row.createTime).format('YYYY-MM-DD HH:mm:ss') : ''
    },`}
    {
        prop: 'operation',
        label: '操作',
        width: 180,
        fixed: 'right',
        formatter: (row: ${entity}ListItem) => {
            const buttons = []
            if (auth.hasAuth('${perm}:create')) {
                buttons.push(h(ArtButtonTable, { type: 'add', onClick: () => showDialog('add', { parentId: row.${pk.name} }) }))
            }
            if (auth.hasAuth('${perm}:update')) {
                buttons.push(h(ArtButtonTable, { type: 'edit', onClick: () => showDialog('edit', row) }))
            }
            if (auth.hasAuth('${perm}:delete')) {
                buttons.push(h(ArtButtonTable, { type: 'delete', onClick: () => handleDelete(row) }))
            }
            return h('div', {}, buttons)
        }
    }
])

const getData = async (): Promise<void> => {
    loading.value = true
    try {
        tableData.value = await fetchGet${entity}Tree(searchForm.value)
    } finally {
        loading.value = false
    }
}

const showDialog = (type: DialogType, row?: Partial<${entity}ListItem>): void => {
    dialogType.value = type
    currentRowData.value = row || {}
    nextTick(() => {
        dialogVisible.value = true
    })
}

const handleDelete = (row: ${entity}ListItem): void => {
    ElMessageBox.confirm(\`确定要删除该记录吗？\`, '删除', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'error'
    }).then(() => {
        fetchDelete${entity}(row.${pk.name} as number).then(() => getData())
    })
}

const toggleExpand = (): void => {
    isExpanded.value = !isExpanded.value
    nextTick(() => {
        if (tableRef.value?.elTableRef && tableData.value) {
            const processRows = (rows: ${entity}ListItem[]) => {
                rows.forEach((row) => {
                    if (row.children?.length) {
                        tableRef.value.elTableRef.toggleRowExpansion(row, isExpanded.value)
                        processRows(row.children)
                    }
                })
            }
            processRows(tableData.value)
        }
    })
}

const handleSearch = (params: Record<string, any>) => {
    Object.assign(searchForm.value, params)
    getData()
}

const handleReset = () => {
    searchForm.value = {
${ctx.schema.listQueryFields.map((f) => `        ${f.name}: undefined,`).join('\n')}
    }
    getData()
}

onMounted(() => {
    getData()
})
</script>
`;
}

export function renderTreeSearchVue(ctx: AdminTemplateContext): string {
    const searchFields = ctx.schema.listQueryFields;
    const items = searchFields.map((f) => searchItem(f, ctx.dictFields?.[f.name], ctx.usage)).join(',\n');
    const usedDictTypes = [...new Set(searchFields.map((f) => ctx.dictFields?.[f.name]).filter((t): t is string => Boolean(t)))];
    const dictImport = usedDictTypes.length
        ? `import { useDictStore } from '@/store/modules/dict'\n\nconst dictStore = useDictStore()\n\n`
        : '';
    return `<template>
    <ArtSearchBar ref="searchBarRef" v-model="formData" :items="formItems" @reset="handleReset" @search="handleSearch" />
</template>

<script setup lang="ts">
${dictImport}interface Props {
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
const formData = computed({
    get: () => props.modelValue,
    set: (val) => emit('update:modelValue', val)
})

const formItems = computed(() => [
${items || '    // TODO: 添加搜索字段'}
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
}

export function renderTreeDialogVue(ctx: AdminTemplateContext): string {
    const ns = toApiNamespace(ctx.group, ctx.name);
    const entity = toEntityName(ctx.name);
    const pk = ctx.schema.pkField;
    const isTree = ctx.schema.businessFields.some((f) => f.name === 'parentId');
    const formFields = ctx.usage
        ? resolveDialogFields(ctx).filter((f) => f.name !== 'parentId' && f.name !== 'sort')
        : ctx.schema.businessFields.filter((f) => f.name !== 'parentId' && f.name !== 'sort');
    const dictSelects = formFields.filter((f) => ctx.dictFields?.[f.name]);
    const usedDictTypes = [...new Set(dictSelects.map((f) => ctx.dictFields![f.name]))];
    const dictImport = usedDictTypes.length
        ? `import { useDictStore } from '@/store/modules/dict'\n\nconst dictStore = useDictStore()\n\n`
        : '';
    const dictData = usedDictTypes.length
        ? `const { ${usedDictTypes.join(', ')} } = dictStore.getDictData([${usedDictTypes.map((t) => `'${t}'`).join(', ')}])\n\n`
        : '';

    const formItems: string[] = [];
    const showParent = isTree && (!ctx.usage || ctx.usage.create.includes('parentId') || ctx.usage.edit.includes('parentId'));
    const showSort = isTree && (!ctx.usage || ctx.usage.create.includes('sort') || ctx.usage.edit.includes('sort'));
    const showRemark = !ctx.usage || ctx.usage.create.includes('remark') || ctx.usage.edit.includes('remark');
    if (showParent) {
        const parentControl = ctx.usage?.controls?.parentId || 'cascader';
        if (parentControl === 'cascader') {
            formItems.push(`    {
        label: '上级${ctx.tag}',
        key: 'parentId',
        type: 'cascader',
        props: {
            placeholder: '不选则为顶级',
            clearable: true,
            options: props.treeOptions,
            props: cascaderProps
        }
    }`);
        } else {
            formItems.push(dialogFormField(
                { name: 'parentId', label: `上级${ctx.tag}`, tsType: 'number', drizzleType: 'bigint', isPrimaryKey: false, isNotNull: false },
                ctx.dictFields?.parentId,
                parentControl,
                ctx.usage,
            ));
        }
    }
    for (const field of formFields) {
        formItems.push(dialogFormField(field, ctx.dictFields?.[field.name], controlOf(ctx, field), ctx.usage));
    }
    if (showSort) {
        formItems.push(dialogFormField(
            { name: 'sort', label: '排序', tsType: 'number', drizzleType: 'integer', isPrimaryKey: false, isNotNull: false },
            ctx.dictFields?.sort,
            ctx.usage?.controls?.sort || 'number',
            ctx.usage,
        ));
    }
    if (showRemark && !formFields.some((f) => f.name === 'remark')) {
        formItems.push(dialogFormField(
            { name: 'remark', label: '备注', tsType: 'string', drizzleType: 'varchar', isPrimaryKey: false, isNotNull: false },
            ctx.dictFields?.remark,
            ctx.usage?.controls?.remark || 'textarea',
            ctx.usage,
        ));
    }

    const dataInit = [
        `        ${pk.name}: undefined`,
        ...(isTree ? [`        parentId: undefined`] : []),
        ...formFields.map((f) => `        ${f.name}: ${formDefaultLiteral(f, ctx.usage?.defaults, ctx.usage)}`),
        `        sort: 0`,
        `        remark: ''`,
    ].join(',\n');

    const rules = ctx.schema.requiredFields
        .filter((name) => name !== 'parentId')
        .map((name) => {
            const field = ctx.schema.businessFields.find((f) => f.name === name);
            const message = field?.preset === 'files' ? `请上传${field.label}` : `请输入${field?.label ?? name}`;
            const trigger = field?.preset === 'files' ? 'change' : 'blur';
            return `    ${name}: [{ required: true, message: '${message}', trigger: '${trigger}' }]`;
        })
        .join(',\n');

    const editorFields = [
        ...formFields,
        ...(showRemark && !formFields.some((f) => f.name === 'remark')
            ? [{ name: 'remark', label: '备注', tsType: 'string' as const, drizzleType: 'varchar', isPrimaryKey: false, isNotNull: false }]
            : []),
    ];
    const editorSlots = editorSlotBlock(editorFields, (field) => controlOf(ctx, field));
    const dialogWidth = editorSlots ? '800px' : '600px';
    const editorImport = editorSlots ? `import ArtWangEditor from '@/components/core/forms/art-wang-editor/index.vue'\n` : '';

    return `<template>
    <ElDialog v-model="dialogVisible" :title="dialogType === 'add' ? '新增${ctx.tag}' : '编辑${ctx.tag}'" width="${dialogWidth}" align-center
        @closed="handleClosed">
        <ArtForm ref="formRef" v-model="formData" :items="formItems" :rules="rules" :span="24" label-width="90px"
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
${editorImport}import { ElMessage } from 'element-plus'
import { fetchCreate${entity}, fetchUpdate${entity} } from '@/api/${ctx.group}/${ctx.name}'
${dictImport}${dictData}interface Props {
    visible: boolean
    type: string
    data?: Partial<Api.${ns}.${entity}ListItem>
    treeOptions?: Api.${ns}.${entity}ListItem[]
}
interface Emits {
    (e: 'update:visible', value: boolean): void
    (e: 'submit'): void
}
const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const dialogVisible = computed({
    get: () => props.visible,
    set: (value) => emit('update:visible', value)
})
const dialogType = computed(() => props.type)
const loading = ref(false)
const formRef = ref()

const cascaderProps = {
    value: '${pk.name}',
    label: '${formFields[0]?.name ?? pk.name}',
    children: 'children',
    checkStrictly: true,
    emitPath: false
}

const formData = reactive({
${dataInit}
})

const formItems = computed<FormItem[]>(() => [
${formItems.join(',\n')}
])

const rules: FormRules = {
${rules}
}

const initFormData = () => {
    loading.value = false
    const isEdit = props.type === 'edit' && props.data
    const row = props.data || {}
    Object.assign(formData, {
        ${pk.name}: isEdit ? row.${pk.name} : undefined,
${isTree ? '        parentId: isEdit ? row.parentId : undefined,\n' : ''}${formFields
            .map((f) => `        ${f.name}: isEdit && row.${f.name} !== undefined && row.${f.name} !== null ? row.${f.name} : ${formDefaultLiteral(f, ctx.usage?.defaults, ctx.usage)},`)
            .join('\n')}
        sort: isEdit && row.sort !== undefined && row.sort !== null ? row.sort : 0,
        remark: isEdit && row.remark ? row.remark : ''
    })
}

watch(
    () => props.visible,
    (visible) => {
        if (visible) nextTick(() => initFormData())
    }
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
}

export function renderTreeAdminPage(ctx: AdminTemplateContext): Record<string, string> {
    const typeFile = toTypeFileName(ctx.group, ctx.name);
    return {
        [`src/types/api/${typeFile}.d.ts`]: renderTreeTypesDts(ctx),
        [`src/api/${ctx.group}/${ctx.name}.ts`]: renderTreeApiTs(ctx),
        [`src/views/${ctx.group}/${ctx.name}/index.vue`]: renderTreeIndexVue(ctx),
        [`src/views/${ctx.group}/${ctx.name}/modules/${ctx.name}-search.vue`]: renderTreeSearchVue(ctx),
        [`src/views/${ctx.group}/${ctx.name}/modules/${ctx.name}-dialog.vue`]: renderTreeDialogVue(ctx),
    };
}

export function renderTreeBackendModule(ctx: { slug: string; tag: string; schema: ParsedSchema; usage?: UsageConfig }): Record<string, string> {
    return {
        'route.ts': renderTreeRoute(ctx),
        'dto.ts': renderTreeDto(ctx),
        'handle.ts': renderTreeHandle(ctx),
    };
};