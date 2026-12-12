import type { AppContext } from '@/types/app-context';
import { ParseDateFields } from '@/types/dto';
import { PgTable, TableConfig, PgColumn } from 'drizzle-orm/pg-core';
import { SQL, eq, ne, inArray, notInArray, like, notLike, ilike, notIlike, gt, gte, lt, lte, between, notBetween, isNull, isNotNull, and, or, not, asc, desc, count, sql, getTableColumns } from 'drizzle-orm';
import pg from '@/core/database/pg';

// 导出 db 实例供直接使用
export const db = pg;

type InferInsertModel<T extends PgTable> = T extends PgTable<infer Config extends TableConfig>
    ? Config['columns'] extends infer Columns
    ? {
        [K in keyof Columns as Columns[K] extends { _: { notNull: true; hasDefault: false } }
        ? K
        : never
        ]: Columns[K] extends { _: { data: infer Data } } ? Data : never;
    } & {
        [K in keyof Columns as Columns[K] extends { _: { notNull: true; hasDefault: false } }
        ? never
        : K
        ]?: Columns[K] extends { _: { data: infer Data; notNull: true } }
        ? Data
        : Columns[K] extends { _: { data: infer Data } }
        ? Data | null
        : never;
    }
    : never
    : never;

type InferSelectModel<T extends PgTable> = T extends PgTable<infer Config extends TableConfig>
    ? Config['columns'] extends infer Columns
    ? {
        [K in keyof Columns]: Columns[K] extends { _: { data: infer Data; notNull: true } }
        ? Data
        : Columns[K] extends { _: { data: infer Data } }
        ? Data | null
        : never;
    }
    : never
    : never;

/**
 * 通用插入函数 （不返回记录，性能更好）
 * @param schema - Drizzle ORM 表 schema
 * @param ctx - Elysia 上下文对象
 * @param customData - 自定义数据插入，用于覆盖 ctx.body 中的数据
 * @returns 插入操作的结果
 */
export async function InsertOne<T extends PgTable>(
    schema: T,
    ctx: AppContext | null | undefined,
    customData?: InferInsertModel<T>
) {
    let data: any = undefined;
    if (ctx) {
        data = ctx.body;
        const keyColumn = (schema as any)['createBy'];
        const createBy = ctx?.user?.userId || null;
        if (keyColumn && createBy) data.createBy = createBy;
    } else {
        if (customData) data = customData;
    };
    return await pg.insert(schema).values(data);
};

/**
 * 通用插入函数 （返回记录）
 * @param schema - Drizzle ORM 表 schema
 * @param ctx - Elysia 上下文对象
 * @param customData - 自定义数据插入，用于覆盖 ctx.body 中的数据
 * @returns 插入操作的结果
 */
export async function InsertOneAndRes<T extends PgTable>(
    schema: T,
    ctx: AppContext | null | undefined,
    customData?: InferInsertModel<T>
) {
    let data: any = undefined;
    if (ctx) {
        data = ctx.body;
        const keyColumn = (schema as any)['createBy'];
        const createBy = ctx?.user?.userId || null;
        if (keyColumn && createBy) data.createBy = createBy;
    } else {
        if (customData) data = customData;
    };
    const result = await pg.insert(schema).values(data).returning();
    return result[0];
};

/**
 * 通用批量插入函数
 * @param schema - Drizzle ORM 表 schema
 * @param ctx - Elysia 上下文对象
 * @param customData - 自定义数据插入，用于覆盖 ctx.body 中的数据
 * @returns 插入操作的结果
 */
export async function InsertMany<T extends PgTable>(
    schema: T,
    ctx: AppContext | null | undefined,
    customData: InferInsertModel<T>[]
) {
    let data = customData;
    if (ctx) {
        const keyColumn = (schema as any)['createBy'];
        const createBy = ctx?.user?.userId || null;
        if (keyColumn && createBy) data = data.map(item => ({ ...item, createBy }));
    };
    return await pg.insert(schema).values(data);
};

/**
 * 通用查询单条记录函数（根据主键）
 * @param schema - Drizzle ORM 表 schema
 * @param keyColumnName - 主键字段名（字符串）
 * @param value - 主键值
 * @returns 查询结果，如果没有找到返回 null
 */
export async function FindOneByKey<T extends PgTable>(
    schema: T,
    keyColumnName: string,
    value: any
): Promise<InferSelectModel<T> | null> {
    const keyColumn = (schema as any)[keyColumnName];
    if (!keyColumn) throw new Error(`Column "${keyColumnName}" not found in schema`);
    const data = await pg.select().from(schema as any).where(eq(keyColumn, value));
    return data.length > 0 ? (data[0] as InferSelectModel<T>) : null;
};

/** 从 schema 解析主键列 */
function getPrimaryKeyColumn(schema: PgTable): PgColumn | undefined {
    const columns = getTableColumns(schema as any);
    for (const col of Object.values(columns)) {
        if ((col as PgColumn & { primary?: boolean }).primary) {
            return col as PgColumn;
        }
    }
    return undefined;
}

/**
 * 构建稳定排序：主排序列 + 主键 asc 作为 tie-breaker，避免并列值下 LIMIT/OFFSET 漏行或重复
 */
function buildStableOrderBy(
    schema: PgTable,
    orderByColumn?: string | PgColumn,
    sortRule: string = 'desc'
): SQL[] {
    if (!orderByColumn) return [];
    const column = typeof orderByColumn === 'string'
        ? (schema as any)[orderByColumn]
        : orderByColumn;
    if (!column) return [];
    const sortFn = String(sortRule).toLowerCase() === 'asc' ? asc : desc;
    const orders: SQL[] = [sortFn(column)];
    const pk = getPrimaryKeyColumn(schema);
    if (pk && pk !== column) orders.push(asc(pk));
    return orders;
};

/**
 * 查询选项
 */
export interface QueryOptions<T extends PgTable = any> {
    orderByColumn?: string | PgColumn;
    sortRule?: 'asc' | 'desc';
    limit?: number;
};

/**
 * 通用查询全部记录函数（优化版 - 支持排序和限制）
 * @param schema - Drizzle ORM 表 schema
 * @param where - 查询条件（可选）
 * @param options - 查询选项（可选）
 * @returns 查询结果数组
 */
export async function FindAll<T extends PgTable>(
    schema: T,
    where?: SQL | undefined,
    options?: QueryOptions<T>
): Promise<InferSelectModel<T>[]> {
    let query = pg.select().from(schema as any).where(where);
    const orderBy = buildStableOrderBy(schema, options?.orderByColumn, options?.sortRule ?? 'desc');
    if (orderBy.length) query = query.orderBy(...orderBy) as any;
    // 添加限制
    if (options?.limit) query = query.limit(options.limit) as any;
    const data = await query;
    return data as InferSelectModel<T>[];
};

/**
 * 通用更新函数（根据主键）- 优化版
 * @param schema - Drizzle ORM 表 schema
 * @param keyColumnName - 主键字段名（字符串）
 * @param ctx - Elysia 上下文对象
 * @param customData - 自定义数据更新
 * @returns 更新操作的结果
 */
export async function UpdateByKey<T extends PgTable>(
    schema: T,
    keyColumnName: string,
    ctx: AppContext | null | undefined,
    customData?: Partial<InferInsertModel<T>> & Record<string, any>
) {
    const keyColumn = (schema as any)[keyColumnName];
    if (!keyColumn) throw new Error(`Column "${keyColumnName}" not found in schema`);
    let data: any = undefined;
    if (ctx) {
        data = ParseDateFields(ctx.body);
        const updateByColumn = (schema as any)['updateBy'];
        const updateBy = ctx?.user?.userId || null;
        if (updateByColumn && updateBy) data.updateBy = updateBy;
    } else {
        if (customData) data = ParseDateFields(customData);
    };
    const keyValue = (data as any)[keyColumnName];
    if (keyValue === undefined || keyValue === null) throw new Error(`Key value for "${keyColumnName}" is required in data`);
    const updateTimeColumn = (schema as any)['updateTime'];
    if (updateTimeColumn) data.updateTime = new Date();
    return await pg.update(schema).set(data).where(eq(keyColumn, keyValue));
};

/**
 * 通用更新函数（根据主键）- 返回更新后的完整记录
 * @param schema - Drizzle ORM 表 schema
 * @param keyColumnName - 主键字段名（字符串）
 * @param ctx - Elysia 上下文对象
 * @param customData - 自定义数据更新
 * @returns 更新后的完整记录
 */
export async function UpdateByKeyAndRes<T extends PgTable>(
    schema: T,
    keyColumnName: string,
    ctx: AppContext | null | undefined,
    customData?: Partial<InferInsertModel<T>> & Record<string, any>
) {
    const keyColumn = (schema as any)[keyColumnName];
    if (!keyColumn) throw new Error(`Column "${keyColumnName}" not found in schema`);
    let data: any = undefined;
    if (ctx) {
        data = ParseDateFields(ctx.body);
        const updateByColumn = (schema as any)['updateBy'];
        const updateBy = ctx?.user?.userId || null;
        if (updateByColumn && updateBy) data.updateBy = updateBy;
    } else {
        if (customData) data = ParseDateFields(customData);
    };
    const keyValue = (data as any)[keyColumnName];
    if (keyValue === undefined || keyValue === null) throw new Error(`Key value for "${keyColumnName}" is required in data`);
    const updateTimeColumn = (schema as any)['updateTime'];
    if (updateTimeColumn) data.updateTime = new Date();
    const result = await pg.update(schema).set(data).where(eq(keyColumn, keyValue)).returning();
    return result[0];
};

/**
 * 通用批量软删除函数 - 优化版
 * @param schema - Drizzle ORM 表 schema
 * @param keyColumnName - 主键字段名（字符串）
 * @param ctx - Elysia 上下文对象
 * @param customData - 自定义数据删除
 * @returns 删除操作的结果
 */
export async function SoftDeleteByKeys<T extends PgTable>(
    schema: T,
    keyColumnName: string,
    ctx: AppContext | null | undefined,
    customData?: (number | string)[]
) {
    const keyColumn = (schema as any)[keyColumnName];
    if (!keyColumn) throw new Error(`Column "${keyColumnName}" not found in schema`);
    let ids: (number | string)[] = [];
    let data: any = { delFlag: true, };
    if (ctx) {
        const rawIds = ctx.params.ids.split(',');
        ids = keyColumn.dataType === 'number' ? rawIds.map(Number) : rawIds;
        if (!ids || ids.length === 0) return;
        const updateByColumn = (schema as any)['updateBy'];
        const updateBy = ctx?.user?.userId || null;
        if (updateByColumn && updateBy) data.updateBy = updateBy;
    } else {
        if (customData?.length) {
            ids = customData;
        } else {
            return;
        };
    };
    const updateTimeColumn = (schema as any)['updateTime'];
    if (updateTimeColumn) data.updateTime = new Date();
    return await pg.update(schema).set(data).where(inArray(keyColumn, ids));
};

/**
 * 通用硬删除函数（根据条件）
 * @param schema - Drizzle ORM 表 schema
 * @param where - 删除条件
 * @returns 删除操作的结果
 */
export async function HardDelete<T extends PgTable>(
    schema: T,
    where: SQL | undefined
) {
    return await pg.delete(schema).where(where);
};

/**
 * 通用批量硬删除函数（根据主键）
 * @param schema - Drizzle ORM 表 schema
 * @param keyColumnName - 主键字段名（字符串）
 * @param values - 主键值数组
 * @returns 删除操作的结果
 */
export async function HardDeleteByKeys<T extends PgTable>(
    schema: T,
    keyColumnName: string,
    values: any[]
) {
    if (!values || values.length === 0) return; // 空数组直接返回，避免无效查询
    const keyColumn = (schema as any)[keyColumnName];
    if (!keyColumn) throw new Error(`Column "${keyColumnName}" not found in schema`);
    return await pg.delete(schema).where(inArray(keyColumn, values));
};

/**
 * 分页查询选项
 */
export interface PaginationOptions<T extends PgTable = any> {
    pageNum?: number | string;
    pageSize?: number | string;
    orderByColumn?: string | PgColumn;
    sortRule?: string;
    /** 不查出的列，使用 schema 上的字段名，例如 `password` */
    omit?: string[];
};

/**
 * 分页查询结果
 */
export interface PaginationResult<T> {
    list: T[];
    total: number;
};

/**
 * 通用分页查询函数（优化版 - 使用窗口函数减少查询次数）
 * @param schema - Drizzle ORM 表 schema
 * @param where - 查询条件
 * @param options - 分页选项
 * @returns 分页查询结果
 */
const MAX_PAGE_SIZE = 100;

export async function FindPage<T extends PgTable>(
    schema: T,
    where: SQL | undefined,
    options: PaginationOptions<T> = {}
): Promise<PaginationResult<InferSelectModel<T>>> {
    const {
        pageNum = 1,
        pageSize = 10,
        orderByColumn,
        sortRule = 'desc'
    } = options;
    const page = Math.max(1, Number(pageNum) || 1);
    const size = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(pageSize) || 10));
    const offset = (page - 1) * size;
    const limit = size;
    // 使用窗口函数 COUNT(*) OVER() 将总数与列表合并为单次查询
    const columns = { ...getTableColumns(schema as any) };
    if (options.omit?.length) {
        for (const key of options.omit) delete columns[key];
    };
    let query = pg
        .select({ ...columns, _total: sql<number>`COUNT(*) OVER()` })
        .from(schema as any)
        .where(where) as any;
    const orderBy = buildStableOrderBy(schema, orderByColumn, sortRule);
    if (orderBy.length) query = query.orderBy(...orderBy);
    const result: any[] = await query.limit(limit).offset(offset);
    // 有数据：从窗口函数直接读取 total
    if (result.length > 0) {
        const total = Number(result[0]._total ?? 0);
        const list = result.map(({ _total, ...row }: any) => row);
        return { list: list as InferSelectModel<T>[], total };
    };
    // 空结果：可能是页码越界，降级做一次 count 确认真实总数
    const countResult = await pg.select({ count: count() }).from(schema as any).where(where);
    const total = Number(countResult[0]?.count ?? 0);
    return { list: [], total };
};

/**
 * 联查配置接口
 */
export interface JoinConfig<T extends PgTable = any, J extends PgTable = any> {
    joinSchema: J; // 要联查的表 schema
    fieldName: string; // 联查结果存放的字段名
    foreignKey: string | PgColumn; // 要联查的表的外键字段
    primaryKey: string | PgColumn; // 主表的主键字段
    defaultValue?: any; // 联查没有结果时的默认值
    where?: SQL | undefined; // 联查表的额外查询条件
    multiple?: boolean; // 是否返回多条记录（默认 true）
};

/**
 * 查询条件构建器
 * 用于构建复杂的查询条件，避免手动拼接条件
 */
export class QueryBuilder<T extends PgTable = any> {
    private conditions: SQL[] = [];
    private schema?: T;
    private joinConfigs: JoinConfig<T, any>[] = [];

    constructor(schema?: T) {
        this.schema = schema;
    };

    /**
     * 获取列对象（支持字符串或列对象）
     */
    private getColumn(column: string | PgColumn): PgColumn {
        if (typeof column === 'string') {
            if (!this.schema) throw new Error('Schema is required when using string column names');
            return (this.schema as any)[column];
        };
        return column;
    };

    /**
     * 模糊查询关键字归一化：去除字符串首尾空格
     */
    private normalizeLikeValue(value: unknown): unknown {
        if (typeof value !== 'string') return value;
        return value.trim();
    };

    /**
     * 精准匹配
     * @param column - 字段名或字段对象
     * @param value - 值
     */
    eq(column: string | PgColumn, value: any): this {
        if (value !== undefined && value !== null && value !== '') this.conditions.push(eq(this.getColumn(column), value));
        return this;
    };

    /**
     * 不等于
     * @param column - 字段名或字段对象
     * @param value - 值
     */
    ne(column: string | PgColumn, value: any): this {
        if (value !== undefined && value !== null && value !== '') this.conditions.push(ne(this.getColumn(column), value));
        return this;
    };

    /**
     * 在数组中（IN）
     * @param column - 字段名或字段对象
     * @param values - 值数组
     */
    in(column: string | PgColumn, values: any[]): this {
        if (values && values.length > 0) this.conditions.push(inArray(this.getColumn(column), values));
        return this;
    };

    /**
     * 不在数组中（NOT IN）
     * @param column - 字段名或字段对象
     * @param values - 值数组
     */
    notIn(column: string | PgColumn, values: any[]): this {
        if (values && values.length > 0) this.conditions.push(notInArray(this.getColumn(column), values));
        return this;
    };

    /**
     * 模糊匹配（包含，区分大小写）
     * @param column - 字段名或字段对象
     * @param value - 值
     */
    like(column: string | PgColumn, value: any): this {
        const v = this.normalizeLikeValue(value);
        if (v !== undefined && v !== null && v !== '') this.conditions.push(like(this.getColumn(column), `%${v}%`));
        return this;
    };

    /**
     * 模糊匹配（不包含，区分大小写）
     * @param column - 字段名或字段对象
     * @param value - 值
     */
    notLike(column: string | PgColumn, value: any): this {
        const v = this.normalizeLikeValue(value);
        if (v !== undefined && v !== null && v !== '') this.conditions.push(notLike(this.getColumn(column), `%${v}%`));
        return this;
    };

    /**
     * 模糊匹配（包含，不区分大小写）
     * @param column - 字段名或字段对象
     * @param value - 值
     */
    ilike(column: string | PgColumn, value: any): this {
        const v = this.normalizeLikeValue(value);
        if (v !== undefined && v !== null && v !== '') this.conditions.push(ilike(this.getColumn(column), `%${v}%`));
        return this;
    };

    /**
     * 模糊匹配（不包含，不区分大小写）
     * @param column - 字段名或字段对象
     * @param value - 值
     */
    notIlike(column: string | PgColumn, value: any): this {
        const v = this.normalizeLikeValue(value);
        if (v !== undefined && v !== null && v !== '') this.conditions.push(notIlike(this.getColumn(column), `%${v}%`));
        return this;
    };

    /**
     * 左模糊匹配（以...结尾）
     * @param column - 字段名或字段对象
     * @param value - 值
     */
    leftLike(column: string | PgColumn, value: any): this {
        const v = this.normalizeLikeValue(value);
        if (v !== undefined && v !== null && v !== '') this.conditions.push(like(this.getColumn(column), `%${v}`));
        return this;
    };

    /**
     * 右模糊匹配（以...开头）
     * @param column - 字段名或字段对象
     * @param value - 值
     */
    rightLike(column: string | PgColumn, value: any): this {
        const v = this.normalizeLikeValue(value);
        if (v !== undefined && v !== null && v !== '') this.conditions.push(like(this.getColumn(column), `${v}%`));
        return this;
    };

    /**
     * 大于
     * @param column - 字段名或字段对象
     * @param value - 值
     */
    gt(column: string | PgColumn, value: any): this {
        if (value !== undefined && value !== null && value !== '') this.conditions.push(gt(this.getColumn(column), value));
        return this;
    };

    /**
     * 大于等于
     * @param column - 字段名或字段对象
     * @param value - 值
     */
    gte(column: string | PgColumn, value: any): this {
        if (value !== undefined && value !== null && value !== '') this.conditions.push(gte(this.getColumn(column), value));
        return this;
    };

    /**
     * 小于
     * @param column - 字段名或字段对象
     * @param value - 值
     */
    lt(column: string | PgColumn, value: any): this {
        if (value !== undefined && value !== null && value !== '') this.conditions.push(lt(this.getColumn(column), value));
        return this;
    };

    /**
     * 小于等于
     * @param column - 字段名或字段对象
     * @param value - 值
     */
    lte(column: string | PgColumn, value: any): this {
        if (value !== undefined && value !== null && value !== '') this.conditions.push(lte(this.getColumn(column), value));
        return this;
    };

    /**
     * 时间范围（在某个时间段内）
     * @param column - 字段名或字段对象
     * @param startTime - 开始时间
     * @param endTime - 结束时间
     */
    dateRange(column: string | PgColumn, startTime?: any, endTime?: any): this {
        const col = this.getColumn(column);
        if (startTime && endTime) {
            this.conditions.push(between(col, new Date(startTime), new Date(endTime)));
        } else if (startTime) {
            this.conditions.push(gte(col, new Date(startTime)));
        } else if (endTime) {
            this.conditions.push(lte(col, new Date(endTime)));
        };
        return this;
    };

    /**
     * 在某个时间段内（使用 between）
     * @param column - 字段名或字段对象
     * @param startTime - 开始时间
     * @param endTime - 结束时间
     */
    between(column: string | PgColumn, startTime: any, endTime: any): this {
        if (startTime && endTime) this.conditions.push(between(this.getColumn(column), new Date(startTime), new Date(endTime)));
        return this;
    };

    /**
     * 不在某个时间段内（使用 not between）
     * @param column - 字段名或字段对象
     * @param startTime - 开始时间
     * @param endTime - 结束时间
     */
    notBetween(column: string | PgColumn, startTime: any, endTime: any): this {
        if (startTime && endTime) this.conditions.push(notBetween(this.getColumn(column), new Date(startTime), new Date(endTime)));
        return this;
    };

    /**
     * 是否为 NULL
     * @param column - 字段名或字段对象
     */
    isNull(column: string | PgColumn): this {
        this.conditions.push(isNull(this.getColumn(column)));
        return this;
    };

    /**
     * 是否不为 NULL
     * @param column - 字段名或字段对象
     */
    isNotNull(column: string | PgColumn): this {
        this.conditions.push(isNotNull(this.getColumn(column)));
        return this;
    };

    /**
     * 添加 OR 条件组 - 优化版
     * @param callback - 回调函数，用于构建 OR 条件
     */
    or(callback: (builder: QueryBuilder<any>) => void): this {
        const orBuilder = new QueryBuilder(this.schema);
        callback(orBuilder);
        const conditions = orBuilder.conditions;
        if (conditions.length === 0) return this;
        if (conditions.length === 1) {
            this.conditions.push(conditions[0]);
        } else {
            this.conditions.push(or(...conditions)!);
        };
        return this;
    };

    /**
     * 添加 NOT 条件 - 优化版
     * @param callback - 回调函数，用于构建 NOT 条件
     */
    not(callback: (builder: QueryBuilder<any>) => void): this {
        const notBuilder = new QueryBuilder(this.schema);
        callback(notBuilder);
        const conditions = notBuilder.conditions;
        if (conditions.length === 0) return this;
        const notCondition = conditions.length === 1
            ? conditions[0]
            : and(...conditions)!;
        this.conditions.push(not(notCondition));
        return this;
    };

    /**
     * 添加自定义条件
     * @param condition - SQL 条件
     */
    custom(condition: SQL | undefined): this {
        if (condition) this.conditions.push(condition);
        return this;
    };

    /**
     * 构建最终的查询条件（使用 AND 连接）
     * @returns SQL 条件或 undefined
     */
    build(): SQL | undefined {
        if (this.conditions.length === 0) return undefined;
        if (this.conditions.length === 1) return this.conditions[0];
        return and(...this.conditions);
    };

    /**
     * 构建最终的查询条件（使用 OR 连接）
     * @returns SQL 条件或 undefined
     */
    buildOr(): SQL | undefined {
        if (this.conditions.length === 0) return undefined;
        if (this.conditions.length === 1) return this.conditions[0];
        return or(...this.conditions);
    };

    /**
     * 清空所有条件（用于重用实例）
     */
    clear(): this {
        this.conditions = [];
        return this;
    };

    /**
     * 获取当前条件数量
     */
    get length(): number {
        return this.conditions.length;
    };

    /**
     * 添加联查配置
     * @param config - 联查配置
     * @example
     * // 联查按钮权限，结果放在 authList 字段
     * builder.join({
     *   joinSchema: systemMenuBtnSchema,
     *   fieldName: 'authList',
     *   foreignKey: 'menuId',
     *   primaryKey: 'menuId',
     *   defaultValue: [],
     *   where: eq(systemMenuBtnSchema.delFlag, false),
     *   multiple: true
     * })
     */
    join<J extends PgTable>(config: JoinConfig<T, J>): this {
        this.joinConfigs.push(config);
        return this;
    };

    /**
     * 获取联查配置
     */
    getJoinConfigs(): JoinConfig<T, any>[] {
        return this.joinConfigs;
    };
};

/**
 * 创建查询条件构建器实例
 * @param schema - 可选的表 schema，传入后可以使用字符串字段名
 */
export function CreateQueryBuilder<T extends PgTable>(schema?: T): QueryBuilder<T> {
    return new QueryBuilder(schema);
};

/**
 * 对查询结果应用联查（优化版）
 * @param data - 主表查询结果
 * @param joinConfigs - 联查配置数组
 * @returns 包含联查数据的结果
 */
export async function ApplyJoins<T = any>(
    data: T[],
    joinConfigs: JoinConfig<any, any>[]
): Promise<T[]> {
    if (joinConfigs.length === 0 || data.length === 0) {
        return data;
    }

    // 并行执行所有联查查询
    const joinPromises = joinConfigs.map(async (config) => {
        const {
            joinSchema,
            fieldName,
            foreignKey,
            primaryKey,
            defaultValue = null,
            where: joinWhere,
            multiple = true
        } = config;

        // 获取字段名（TypeScript 属性名）
        const foreignKeyName = typeof foreignKey === 'string' ? foreignKey : foreignKey.name;
        const primaryKeyName = typeof primaryKey === 'string' ? primaryKey : primaryKey.name;
        const primaryKeyColumn = typeof primaryKey === 'string'
            ? (joinSchema as any)[primaryKey]
            : primaryKey;
        // 收集所有外键值并去重
        const foreignKeyValuesSet = new Set<any>();
        for (const item of data) {
            const val = (item as any)[foreignKeyName];
            if (val !== null && val !== undefined) foreignKeyValuesSet.add(val);
        };
        const foreignKeyValues = Array.from(foreignKeyValuesSet);
        if (foreignKeyValues.length === 0) return { fieldName, data: null, multiple, defaultValue };
        // 构建联查条件
        const joinConditions: SQL[] = [inArray(primaryKeyColumn, foreignKeyValues)];
        if (joinWhere) joinConditions.push(joinWhere);
        // 查询联查表数据
        const joinData = await pg
            .select()
            .from(joinSchema as any)
            .where(and(...joinConditions));
        // 将联查数据按主键分组
        const joinDataMap = new Map<any, any[]>();
        for (const item of joinData) {
            const key = (item as any)[primaryKeyName];
            if (!joinDataMap.has(key)) joinDataMap.set(key, []);
            joinDataMap.get(key)!.push(item);
        };
        return { fieldName, data: joinDataMap, multiple, defaultValue, foreignKeyName };
    });
    // 等待所有联查完成
    const joinResults = await Promise.all(joinPromises);
    // 合并所有联查结果到主表数据
    for (const result of joinResults) {
        const { fieldName, data: joinDataMap, multiple, defaultValue, foreignKeyName } = result;
        if (!joinDataMap) {
            // 没有外键值的情况
            for (const item of data) {
                (item as any)[fieldName] = multiple ? (defaultValue || []) : defaultValue;
            };
            continue;
        };
        // 合并数据
        for (const item of data) {
            const foreignKeyValue = (item as any)[foreignKeyName];
            const joinItems = joinDataMap.get(foreignKeyValue) || [];
            if (multiple) {
                (item as any)[fieldName] = joinItems.length > 0 ? joinItems : (defaultValue || []);
            } else {
                (item as any)[fieldName] = joinItems.length > 0 ? joinItems[0] : defaultValue;
            };
        };
    };
    return data;
};

/**
 * 通用查询全部记录函数（支持联查）
 * @param schema - Drizzle ORM 表 schema
 * @param builder - 查询条件构建器
 * @param options - 查询选项（可选）
 * @returns 查询结果数组（包含联查数据）
 */
export async function FindAllWithJoin<T extends PgTable>(
    schema: T,
    builder: QueryBuilder<T>,
    options?: QueryOptions<T>
): Promise<any[]> {
    const where = builder.build();
    const joinConfigs = builder.getJoinConfigs();
    // 先查询主表数据
    const mainData = await FindAll(schema, where, options);
    // 应用联查
    return await ApplyJoins(mainData, joinConfigs);
};

/**
 * 通用分页查询函数（支持联查）
 * @param schema - Drizzle ORM 表 schema
 * @param builder - 查询条件构建器
 * @param options - 分页选项
 * @returns 分页查询结果（包含联查数据）
 */
export async function FindPageWithJoin<T extends PgTable>(
    schema: T,
    builder: QueryBuilder<T>,
    options: PaginationOptions<T> = {}
): Promise<PaginationResult<any>> {
    const where = builder.build();
    const joinConfigs = builder.getJoinConfigs();
    // 先执行分页查询
    const result = await FindPage(schema, where, options);
    // 应用联查
    result.list = await ApplyJoins(result.list, joinConfigs);
    return result;
};