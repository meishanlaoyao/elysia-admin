import { slugToSnake } from './naming';

/** 向导字段类型（与 Drizzle pg-core 对齐） */
export type FieldType =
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
    | 'jsonb';

/** 向导字段配置（schema 设计器输出） */
export interface FieldConfig {
    /** TS 字段名（camelCase），如 goodsName */
    name: string;
    /** 中文注释（列注释 + 前端 label） */
    label: string;
    /** drizzle 类型 */
    type: FieldType;
    /** 预设组合 key（仅设计器回显，生成时忽略） */
    preset?: string;
    /** varchar / char 长度 */
    length?: number;
    /** decimal / numeric 精度 */
    precision?: number;
    /** decimal / numeric 小数位 */
    scale?: number;
    /** Schema 列默认值（步骤3） */
    schemaDefault?: string;
    /** 是否必填（notNull） */
    required: boolean;
}

/** 表设计配置 */
export interface TableConfig {
    /** 主键 TS 字段名，默认 {name}Id */
    pkName?: string;
    /** 业务字段（不含主键与 BaseSchema 字段） */
    fields: FieldConfig[];
}

const NUMERIC_TS: Record<FieldType, 'string' | 'number' | 'boolean' | 'Date'> = {
    varchar: 'string',
    char: 'string',
    text: 'string',
    uuid: 'string',
    smallint: 'number',
    integer: 'number',
    bigint: 'number',
    real: 'number',
    doublePrecision: 'number',
    decimal: 'number',
    numeric: 'number',
    boolean: 'boolean',
    date: 'string',
    time: 'string',
    timestamp: 'Date',
    json: 'string',
    jsonb: 'string',
};

function decimalArgs(field: FieldConfig): string {
    const precision = field.precision ?? 10;
    const scale = field.scale ?? 2;
    return `{ precision: ${precision}, scale: ${scale}, mode: 'number' }`;
}

function fieldLine(field: FieldConfig): string {
    const col = field.name.replace(/([A-Z])/g, '_$1').toLowerCase();
    let def: string;
    switch (field.type) {
        case 'varchar':
            def = `varchar('${col}', { length: ${field.length ?? 255} })`;
            break;
        case 'char':
            def = `char('${col}', { length: ${field.length ?? 1} })`;
            break;
        case 'text':
            def = `text('${col}')`;
            break;
        case 'uuid':
            def = `uuid('${col}')`;
            break;
        case 'smallint':
            def = `smallint('${col}')`;
            break;
        case 'integer':
            def = `integer('${col}')`;
            break;
        case 'bigint':
            def = `bigint('${col}', { mode: 'number' })`;
            break;
        case 'real':
            def = `real('${col}')`;
            break;
        case 'doublePrecision':
            def = `doublePrecision('${col}')`;
            break;
        case 'decimal':
            def = `decimal('${col}', ${decimalArgs(field)})`;
            break;
        case 'numeric':
            def = `numeric('${col}', ${decimalArgs(field)})`;
            break;
        case 'boolean':
            def = `boolean('${col}')`;
            break;
        case 'date':
            def = `date('${col}')`;
            break;
        case 'time':
            def = `time('${col}')`;
            break;
        case 'timestamp':
            def = `timestamp('${col}', { withTimezone: true })`;
            break;
        case 'json':
            def = `json('${col}')`;
            break;
        case 'jsonb':
            def = `jsonb('${col}')`;
            break;
    }
    def += schemaDefaultExpr(field);
    if (field.required) def += '.notNull()';
    return `        ${field.name}: ${def}, // ${field.label}`;
}

function escapeTsString(value: string): string {
    return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

/** 把步骤3填写的默认值转成 Drizzle `.default(...)`；布尔未填时保持 `.default(true)` */
function schemaDefaultExpr(field: FieldConfig): string {
    const raw = field.schemaDefault?.trim();
    if (!raw) {
        if (field.type === 'boolean') return '.default(true)';
        if (field.preset === 'files') return '.default([])';
        return '';
    }

    switch (field.type) {
        case 'boolean':
            return `.default(${raw === 'false' ? 'false' : 'true'})`;
        case 'smallint':
        case 'integer':
        case 'bigint':
        case 'real':
        case 'doublePrecision':
        case 'decimal':
        case 'numeric': {
            const num = Number(raw);
            return Number.isFinite(num) ? `.default(${num})` : '';
        }
        case 'json':
        case 'jsonb': {
            try {
                return `.default(${JSON.stringify(JSON.parse(raw))})`;
            } catch {
                return '';
            }
        }
        case 'timestamp':
            if (raw === 'now' || raw === 'NOW()') return '.defaultNow()';
            return `.default('${escapeTsString(raw)}')`;
        default:
            return `.default('${escapeTsString(raw)}')`;
    }
}

function tsTypeOf(field: FieldConfig): 'string' | 'number' | 'boolean' | 'Date' {
    return NUMERIC_TS[field.type];
}

/**
 * 把向导表设计转换为 ParsedSchema 兼容结构（供 CRUD 模板直接渲染）
 * @param slug 模块 slug，如 business-goods
 * @param config 表设计（主键 + 字段）
 * @param menuType list / tree；tree 自动追加 parentId + sort
 * @returns 与 schema-parser 输出同构的对象
 */
export function buildParsedSchemaFromConfig(
    slug: string,
    config: TableConfig,
    menuType: 'list' | 'tree',
) {
    const pascal = slug.split('-').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('');
    const schemaVarName = `${pascal.charAt(0).toLowerCase()}${pascal.slice(1)}Schema`;
    const insertName = `Insert${pascal}`;
    const selectName = `Select${pascal}`;
    const pkName = config.pkName || `${pascal.charAt(0).toLowerCase()}${pascal.slice(1)}Id`;

    const pkField = {
        name: pkName,
        label: '主键ID',
        tsType: 'number' as const,
        drizzleType: 'bigserial',
        isPrimaryKey: true,
        isNotNull: true,
    };

    const configFields = config.fields.map((field) => ({
        name: field.name,
        label: field.label,
        tsType: tsTypeOf(field),
        drizzleType: field.type,
        isPrimaryKey: false,
        isNotNull: field.required,
        preset: field.preset,
    }));

    const treeFields = menuType === 'tree'
        ? [
            { name: 'parentId', label: '父级ID', tsType: 'number' as const, drizzleType: 'bigint', isPrimaryKey: false, isNotNull: false, preset: undefined },
            { name: 'sort', label: '排序', tsType: 'number' as const, drizzleType: 'integer', isPrimaryKey: false, isNotNull: false, preset: undefined },
        ]
        : [];

    const businessFields = [...configFields, ...treeFields];
    const requiredFields = businessFields.filter((f) => f.isNotNull).map((f) => f.name);
    const listQueryFields = businessFields.filter(
        (f) => f.preset !== 'files' && (f.tsType === 'string' || f.tsType === 'boolean'),
    );

    return {
        schemaVarName,
        insertName,
        selectName,
        schemaImportPath: slugToSnake(slug),
        pkField,
        businessFields,
        requiredFields,
        listQueryFields,
        formFields: businessFields,
    };
}

/**
 * 渲染 Drizzle Schema 文件内容
 * @param slug 模块 slug
 * @param config 表设计
 * @param menuType list / tree；tree 自动追加 parentId + sort
 * @returns schema 文件文本
 */
export function renderSchemaFile(slug: string, config: TableConfig, menuType: 'list' | 'tree'): string {
    const snake = slugToSnake(slug);
    const pascal = slug.split('-').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('');
    const schemaVarName = `${pascal.charAt(0).toLowerCase()}${pascal.slice(1)}Schema`;
    const pkName = config.pkName || `${pascal.charAt(0).toLowerCase()}${pascal.slice(1)}Id`;

    const needsType = new Set(config.fields.map((f) => f.type));
    const imports = ['bigserial', ...[...needsType]].sort();
    const isTree = menuType === 'tree';
    if (isTree) {
        for (const t of ['bigint', 'integer']) if (!imports.includes(t)) imports.push(t);
    }

    const treeLines = isTree
        ? [
            `        parentId: bigint('parent_id', { mode: 'number' }).default(0), // 父级ID`,
            `        sort: integer('sort').default(0), // 排序`,
        ].join('\n')
        : '';

    return `import { pgTable, ${imports.join(', ')} } from 'drizzle-orm/pg-core';
import { createInsertSchema, createSelectSchema } from "drizzle-typebox";
import { BaseSchema } from '@database/base-schema';

export const ${schemaVarName} = pgTable(
    '${snake}',
    {
        ${pkName}: bigserial('${pkName.replace(/([A-Z])/g, '_$1').toLowerCase()}', { mode: 'number' }).primaryKey(), // 主键ID
${config.fields.map(fieldLine).join('\n')}
${treeLines ? treeLines + '\n' : ''}        ...BaseSchema,
    },
);

export const Insert${pascal} = createInsertSchema(${schemaVarName});
export const Select${pascal} = createSelectSchema(${schemaVarName});
`;
};