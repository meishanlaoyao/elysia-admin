import { sql } from 'drizzle-orm';
import { pgTable, bigserial, varchar, jsonb, uniqueIndex } from 'drizzle-orm/pg-core';
import { createInsertSchema, createSelectSchema } from "drizzle-typebox";
import { BaseSchema } from '@database/base-schema';

/**
 * 代码生成记录
 */
export const devCodegenRecordSchema = pgTable(
    'dev_codegen_record',
    {
        recordId: bigserial('record_id', { mode: 'number' }).primaryKey(), // 记录ID
        slug: varchar('slug', { length: 64 }).notNull(), // 模块标识
        tag: varchar('tag', { length: 32 }), // 模块中文名
        mode: varchar('mode', { length: 16 }), // 生成模式 schema/full
        menuType: varchar('menu_type', { length: 16 }), // 数据类型 list/tree
        parentPath: varchar('parent_path', { length: 255 }), // 父级菜单路径
        icon: varchar('icon', { length: 64 }), // 菜单图标
        roleCodes: jsonb('role_codes'), // 授权角色编码数组
        tableConfig: jsonb('table_config'), // 表设计（主键+字段数组）
        usageConfig: jsonb('usage_config'), // 字段用途配置
        dictFields: jsonb('dict_fields'), // 字段字典绑定
        ...BaseSchema,
    },
    (table) => [
        uniqueIndex('uk_dev_codegen_record_slug')
            .on(table.slug)
            .where(sql`${table.delFlag} = false`),
    ],
);

export const InsertDevCodegenRecord = createInsertSchema(devCodegenRecordSchema);
export const SelectDevCodegenRecord = createSelectSchema(devCodegenRecordSchema);