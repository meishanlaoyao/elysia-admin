import { t } from 'elysia';
import { BaseListQueryDto } from '@/types/dto';

/** 向导字段设计项 */
const FieldConfigSchema = t.Object({
    name: t.String({
        minLength: 1,
        pattern: '^[a-z][a-zA-Z0-9]*$',
        description: '字段名（camelCase）',
        error: '字段名格式错误（小写开头的驼峰）',
    }),
    label: t.String({
        minLength: 1,
        maxLength: 64,
        description: '字段中文注释',
        error: '字段中文注释不能为空',
    }),
    type: t.Union(
        [
            t.Literal('varchar'),
            t.Literal('char'),
            t.Literal('text'),
            t.Literal('uuid'),
            t.Literal('smallint'),
            t.Literal('integer'),
            t.Literal('bigint'),
            t.Literal('real'),
            t.Literal('doublePrecision'),
            t.Literal('decimal'),
            t.Literal('numeric'),
            t.Literal('boolean'),
            t.Literal('date'),
            t.Literal('time'),
            t.Literal('timestamp'),
            t.Literal('json'),
            t.Literal('jsonb'),
        ],
        { description: '字段类型', error: '字段类型不合法' },
    ),
    preset: t.Optional(t.String({ maxLength: 32, description: '预设组合', error: '预设组合不合法' })),
    length: t.Optional(t.Number({ minimum: 1, maximum: 1024, description: 'varchar长度', error: '字段长度不合法' })),
    precision: t.Optional(t.Number({ minimum: 1, maximum: 38, description: 'decimal精度', error: '字段精度不合法' })),
    scale: t.Optional(t.Number({ minimum: 0, maximum: 18, description: 'decimal小数位', error: '字段小数位不合法' })),
    schemaDefault: t.Optional(t.String({ maxLength: 255, description: 'Schema默认值', error: 'Schema默认值过长' })),
    required: t.Boolean({ description: '是否必填', error: '是否必填不能为空' }),
});

/** 表设计配置 */
const TableConfigSchema = t.Object({
    pkName: t.Optional(t.String({
        pattern: '^$|^[a-z][a-zA-Z0-9]*$',
        description: '主键字段名',
        error: '主键字段名格式错误',
    })),
    fields: t.Array(FieldConfigSchema, {
        minItems: 1,
        description: '字段列表',
        error: '至少需要一个字段',
    }),
});

/** 字段用途配置 */
const UsageSchema = t.Object({
    search: t.Array(t.String(), { description: '搜索字段', error: '搜索字段格式错误' }),
    table: t.Array(t.String(), { description: '表格字段', error: '表格字段格式错误' }),
    create: t.Array(t.String(), { description: '新增字段', error: '新增字段格式错误' }),
    edit: t.Array(t.String(), { description: '编辑字段', error: '编辑字段格式错误' }),
    defaults: t.Optional(t.Record(t.String(), t.String({ maxLength: 255, error: '表单默认值过长' }), {
        description: '新增表单默认值',
        error: '表单默认值格式错误',
    })),
    controls: t.Optional(t.Record(t.String(), t.String({
        minLength: 1,
        maxLength: 32,
        error: '表单控件不合法',
    }), {
        description: '字段表单控件',
        error: '表单控件格式错误',
    })),
    searchControls: t.Optional(t.Record(t.String(), t.String({
        minLength: 1,
        maxLength: 32,
        error: '搜索控件不合法',
    }), {
        description: '字段搜索控件',
        error: '搜索控件格式错误',
    })),
    searchMultiple: t.Optional(t.Record(t.String(), t.Boolean({
        error: '搜索多选配置不合法',
    }), {
        description: '搜索下拉是否多选',
        error: '搜索多选格式错误',
    })),
    uploadLimits: t.Optional(t.Record(t.String(), t.Number({
        minimum: 1,
        maximum: 20,
        error: '上传数量需在 1 到 20 之间',
    }), {
        description: '上传数量上限',
        error: '上传数量格式错误',
    })),
});

export const GenerateDto = {
    body: t.Object({
        /** 生成模式：schema=仅Schema，full=菜单+CRUD */
        mode: t.Union([t.Literal('schema'), t.Literal('full')], {
            description: '生成模式',
            error: '请选择生成模式',
        }),
        slug: t.String({
            minLength: 3,
            maxLength: 64,
            pattern: '^[a-z][a-z0-9]*(-[a-z0-9]+)+$',
            description: '模块 slug，如 business-goods',
            error: '模块标识格式应为 group-name（小写字母与短横线）',
        }),
        tag: t.Optional(t.String({
            minLength: 1,
            maxLength: 32,
            description: '模块中文名',
            error: '模块中文名不能为空',
        })),
        /** 已有 Schema 文件名（与 tableConfig 二选一） */
        schema: t.Optional(t.String({
            minLength: 1,
            description: '已有Schema文件名（不含 .ts）',
            error: 'Schema 文件名不能为空',
        })),
        /** 新建表设计（与 schema 二选一） */
        tableConfig: t.Optional(TableConfigSchema),
        menuType: t.Optional(t.Union([t.Literal('list'), t.Literal('tree')], {
            description: '数据类型',
            error: '数据类型不合法',
        })),
        parentPath: t.Optional(t.String({
            minLength: 1,
            description: '父级菜单路径',
            error: '请选择父级菜单',
        })),
        icon: t.Optional(t.String({
            maxLength: 64,
            description: '菜单图标',
            error: '菜单图标过长',
        })),
        roleCodes: t.Optional(t.Array(t.String({
            minLength: 1,
            description: '授权角色编码',
            error: '角色编码不能为空',
        }), {
            description: '授权角色编码列表',
            error: '授权角色格式错误',
        })),
        usage: t.Optional(UsageSchema),
        dictFields: t.Optional(t.Record(t.String(), t.String(), {
            description: '字段字典绑定',
            error: '字段字典绑定格式错误',
        })),
        /** 强制覆盖已存在的同名目标文件（写入接口使用） */
        force: t.Optional(t.Boolean({
            description: '强制覆盖已存在文件',
            error: '强制覆盖参数不合法',
        })),
    }),
};

export const ExecuteSqlDto = {
    body: t.Object({
        sql: t.String({
            minLength: 1,
            description: '待执行的SQL',
            error: 'SQL不能为空',
        }),
    }),
};

export const RecordUpdateDto = {
    body: t.Object({
        recordId: t.Number({
            minimum: 1,
            description: '记录ID',
            error: '记录ID不能为空',
        }),
        tag: t.Optional(t.String({
            minLength: 1,
            maxLength: 32,
            description: '模块中文名',
            error: '模块中文名不能为空',
        })),
        menuType: t.Optional(t.Union([t.Literal('list'), t.Literal('tree')], {
            description: '数据类型',
            error: '数据类型不合法',
        })),
        parentPath: t.Optional(t.String({
            minLength: 1,
            description: '父级菜单路径',
            error: '请选择父级菜单',
        })),
        icon: t.Optional(t.String({
            maxLength: 64,
            description: '菜单图标',
            error: '菜单图标过长',
        })),
        roleCodes: t.Optional(t.Array(t.String(), {
            description: '授权角色编码列表',
            error: '授权角色格式错误',
        })),
        usage: t.Optional(UsageSchema),
        dictFields: t.Optional(t.Record(t.String(), t.String(), {
            description: '字段字典绑定',
            error: '字段字典绑定格式错误',
        })),
    }),
};

export const RecordListDto = {
    query: BaseListQueryDto({
        slug: t.Optional(t.String({
            maxLength: 64,
            description: '模块标识（模糊查询）',
            error: '模块标识过长',
        })),
        tag: t.Optional(t.String({
            maxLength: 32,
            description: '模块中文名（模糊查询）',
            error: '模块中文名过长',
        })),
        mode: t.Optional(t.Union([t.Literal('schema'), t.Literal('full')], {
            description: '生成模式',
            error: '生成模式不合法',
        })),
        menuType: t.Optional(t.Union([t.Literal('list'), t.Literal('tree')], {
            description: '数据类型',
            error: '数据类型不合法',
        })),
    }),
};

export const RecordIdDto = {
    params: t.Object({
        id: t.String({
            minLength: 1,
            description: '记录ID',
            error: '记录ID不能为空',
        }),
    }),
};

export const SchemaNameDto = {
    params: t.Object({
        name: t.String({
            minLength: 1,
            description: 'Schema 文件名',
            error: '请选择 Schema',
        }),
    }),
};