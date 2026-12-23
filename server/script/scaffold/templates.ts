import type { ParsedSchema, SchemaField } from './schema-parser';
import { searchControlOf, isMultiUpload, type UsageConfig } from './admin-templates';
import {
    slugToModuleVarName,
    slugToPermissionPrefix,
    slugToUrlPath,
} from './naming';

function toDtoTsType(field: SchemaField, usage?: UsageConfig): 'string' | 'number' | 'boolean' | 'string[]' {
    if (isMultiUpload(field, usage) || (!usage && field.preset === 'files')) return 'string[]';
    if (field.tsType === 'number') return 'number';
    if (field.tsType === 'boolean') return 'boolean';
    return 'string';
}

function listDtoField(field: SchemaField, usage?: UsageConfig): string {
    const desc = field.label;
    const control = searchControlOf(field, usage);
    if (control === 'daterange' || (control === 'select' && usage?.searchMultiple?.[field.name])) {
        return `${field.name}: t.Optional(t.Union([t.String({ description: "${desc}" }), t.Array(t.String())]))`;
    }
    if (field.tsType === 'boolean' && control !== 'select') {
        return `${field.name}: t.Optional(t.Boolean({ description: "${desc}" }))`;
    }
    if (field.tsType === 'boolean') {
        return `${field.name}: t.Optional(t.Boolean({ description: "${desc}" }))`;
    }
    return `${field.name}: t.Optional(t.String({ description: "${desc}" }))`;
}

function buildFieldLabelsBlock(schema: ParsedSchema): string {
    if (schema.requiredFields.length === 0) return '';
    const lines = schema.requiredFields.map((name) => {
        const field = schema.businessFields.find((f) => f.name === name)!;
        return `        ${name}: '${field.label}',`;
    });
    return `,\n    {\n${lines.join('\n')}\n    }`;
}

function buildFieldTypesBlock(schema: ParsedSchema, usage?: UsageConfig): string {
    if (schema.requiredFields.length === 0) return '';
    const lines = schema.requiredFields.map((name) => {
        const field = schema.businessFields.find((f) => f.name === name)!;
        return `        ${name}: '${toDtoTsType(field, usage)}',`;
    });
    return `,\n    {\n${lines.join('\n')}\n    }`;
}

function queryBuilderLine(field: SchemaField, usage?: UsageConfig): string {
    const control = searchControlOf(field, usage);
    if (control === 'daterange') {
        return `.dateRange('${field.name}', Array.isArray(${field.name}) ? ${field.name}[0] : (typeof ${field.name} === 'string' ? ${field.name}.split(',')[0] : undefined), Array.isArray(${field.name}) ? ${field.name}[1] : (typeof ${field.name} === 'string' ? ${field.name}.split(',')[1] : undefined))`;
    }
    if (control === 'select' && usage?.searchMultiple?.[field.name]) {
        return `.in('${field.name}', Array.isArray(${field.name}) ? ${field.name} : (${field.name} ? [${field.name}] : undefined))`;
    }
    if (control === 'select' || control === 'date' || field.tsType === 'boolean' || field.tsType === 'number') {
        return `.eq('${field.name}', ${field.name})`;
    }
    return `.like('${field.name}', ${field.name})`;
}

function listQueryDestructuring(fields: SchemaField[]): string {
    const names = fields.map((f) => f.name);
    if (names.length === 0) return '';
    return names.map((n) => `        ${n},`).join('\n');
}

export interface BackendTemplateContext {
    slug: string;
    tag: string;
    schema: ParsedSchema;
    usage?: UsageConfig;
}

export function renderRoute(ctx: BackendTemplateContext): string {
    const { slug, tag, schema } = ctx;
    const moduleVar = slugToModuleVarName(slug);
    const urlPath = slugToUrlPath(slug);
    const perm = slugToPermissionPrefix(slug);

    return `import type { IRouteModule } from "@/types/route";
import { create, findList, findOne, remove, update } from './handle';
import { CreateDto, ListDto, UpdateDto } from "./dto";

const ${moduleVar}: IRouteModule = {
    tags: '${tag}',
    // stages?: ['development' | 'production'] — omit = both; literal array only (build-time parse)
    routes: [
        { url: '${urlPath}', method: 'post', summary: '创建', dto: CreateDto, handle: create, meta: { isAuth: true, isLog: true, permission: '${perm}:create' } },
        { url: '${urlPath}/list', method: 'get', summary: '查询列表', dto: ListDto, handle: findList, meta: { isAuth: true, permission: '${perm}:query' } },
        { url: '${urlPath}/:id', method: 'get', summary: '查询详情', handle: findOne, meta: { isAuth: true, permission: '${perm}:query' } },
        { url: '${urlPath}', method: 'put', summary: '更新', dto: UpdateDto, handle: update, meta: { isAuth: true, isLog: true, permission: '${perm}:update' } },
        { url: '${urlPath}/:ids', method: 'delete', summary: '删除', handle: remove, meta: { isAuth: true, isLog: true, permission: '${perm}:delete' } },
    ],
};

export default ${moduleVar};
`;
}

export function renderDto(ctx: BackendTemplateContext): string {
    const { schema } = ctx;
    const required = schema.requiredFields.map((f) => `'${f}'`).join(', ');
    const listFields = schema.listQueryFields.map((field) => listDtoField(field, ctx.usage)).join(',\n        ');
    const fieldLabelsBlock = buildFieldLabelsBlock(schema);
    const fieldTypesBlock = buildFieldTypesBlock(schema, ctx.usage);

    const listBlock = listFields
        ? `,\n    {\n        ${listFields},\n    }`
        : '';

    return `import { t } from 'elysia';
import { ${schema.insertName}, ${schema.selectName} } from "@database/schema/${schema.schemaImportPath}";
import { CrudDto } from '@/types/dto';

export const CreateDto = CrudDto.create(
    ${schema.insertName},
    ${schema.selectName},
    [${required}]${fieldLabelsBlock}${fieldTypesBlock}
);

export const UpdateDto = CrudDto.update(${schema.selectName}, '${schema.pkField.name}');

export const ListDto = CrudDto.list(
    ${schema.selectName}${listBlock}
);
`;
}

export function renderHandle(ctx: BackendTemplateContext): string {
    const { schema, tag } = ctx;
    const pk = schema.pkField;
    const idParse = pk.tsType === 'number'
        ? 'Number(ctx.params.id)'
        : 'ctx.params.id as string';

    const listDestructure = listQueryDestructuring(schema.listQueryFields);
    const queryBuilderLines = schema.listQueryFields.map((field) => queryBuilderLine(field, ctx.usage)).join('\n        ');

    return `import type { AppContext } from '@/types/app-context';
import { BaseResultData } from '@/core/result';
import {
    InsertOne,
    FindOneByKey,
    UpdateByKey,
    SoftDeleteByKeys,
    CreateQueryBuilder,
    FindPage,
} from '@/core/database/repository';
import { ${schema.schemaVarName} } from '@database/schema/${schema.schemaImportPath}';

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
 * 分页查询${tag}列表（排除软删）
 * @param ctx 请求上下文，query 见 ListDto
 * @returns BaseResultData.ok({ list, total })
 */
export async function findList(ctx: AppContext) {
    const {
        pageNum = 1,
        pageSize = 10,
        orderByColumn = "createTime",
        sortRule = "desc",
        startTime,
        endTime,
${listDestructure}
    } = ctx.query;
    const whereCondition = CreateQueryBuilder(${schema.schemaVarName})
        .eq('delFlag', false)
        ${queryBuilderLines}
        .dateRange('createTime', startTime, endTime)
        .build();
    const res = await FindPage(${schema.schemaVarName}, whereCondition, {
        pageNum,
        pageSize,
        orderByColumn,
        sortRule,
    });
    return BaseResultData.ok(res);
}

/**
 * 按主键查询${tag}详情（软删视为不存在）
 * @param ctx 请求上下文，params.id 为主键
 * @returns BaseResultData.ok(data) 或 fail(404)
 */
export async function findOne(ctx: AppContext) {
    const id = ${idParse};
    const data = await FindOneByKey(${schema.schemaVarName}, '${pk.name}', id);
    if (!data || data.delFlag) return BaseResultData.fail(404);
    return BaseResultData.ok(data);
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

export function renderBackendModule(ctx: BackendTemplateContext): Record<string, string> {
    return {
        'route.ts': renderRoute(ctx),
        'dto.ts': renderDto(ctx),
        'handle.ts': renderHandle(ctx),
    };
}
