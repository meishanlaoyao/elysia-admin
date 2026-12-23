import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { AppContext } from '@/types/app-context';
import { BaseResultData } from '@/core/result';
import { logServerError } from '@/shared/server-error';
import {
    InsertOne,
    UpdateByKey,
    SoftDeleteByKeys,
    FindOneByKey,
    CreateQueryBuilder,
    FindAll,
    FindPage,
} from '@/core/database/repository';
import { pgClient } from '@/core/database/pg';
import { isSearchableField, parseSchemaFile, resolveSchemaPath, usageFieldPool } from '../../../script/scaffold/schema-parser';
import { renderBackendModule } from '../../../script/scaffold/templates';
import { renderAdminPage, type UsageConfig } from '../../../script/scaffold/admin-templates';
import { renderTreeBackendModule, renderTreeAdminPage } from '../../../script/scaffold/tree-templates';
import { renderHandoffSql } from '../../../script/scaffold/handoff-sql';
import { buildParsedSchemaFromConfig, renderSchemaFile, type TableConfig } from '../../../script/scaffold/schema-template';
import { createZip } from '../../../script/scaffold/zip';
import { slugToParts } from '../../../script/scaffold/naming';
import { devCodegenRecordSchema } from '@database/schema/dev_codegen_record';
import { GetTopMenuOptions } from '@/modules/system-menu/handle';
import { GetDictTypeOptions } from '@/modules/system-dict/handle';
import { GetRoleOptions } from '@/modules/system-role/handle';

/** server 项目根目录：由本文件位置回推（src/modules/dev-codegen → server） */
const SERVER_ROOT = join(import.meta.dir, '..', '..', '..');
const ADMIN_ROOT = join(SERVER_ROOT, '..', 'admin');
const SCHEMA_DIR = join(SERVER_ROOT, 'database/schema');
const SQL_DIR = join(SERVER_ROOT, 'database/sql');

interface CodegenPayload {
    mode: 'schema' | 'full';
    slug: string;
    tag?: string;
    schema?: string;
    tableConfig?: TableConfig;
    menuType?: 'list' | 'tree';
    parentPath?: string;
    icon?: string;
    roleCodes?: string[];
    usage?: UsageConfig;
    dictFields?: Record<string, string>;
};

interface GeneratedFile {
    /** 相对仓库根的展示路径，如 server/src/modules/x-y/route.ts */
    path: string;
    /** 写入用的绝对路径 */
    absolutePath: string;
    content: string;
};

/** 读取请求体中的生成参数（dto 已校验） */
function readPayload(ctx: AppContext): CodegenPayload {
    const body = (ctx.body || {}) as CodegenPayload;
    return {
        mode: body.mode,
        slug: body.slug,
        tag: body.tag,
        schema: body.schema,
        tableConfig: body.tableConfig,
        menuType: body.menuType === 'tree' ? 'tree' : 'list',
        parentPath: body.parentPath,
        icon: body.icon,
        roleCodes: body.roleCodes ?? [],
        usage: body.usage,
        dictFields: body.dictFields ?? {},
    };
};

/**
 * 校验 schema 名称，避免路径穿越
 * @param name schema 文件名（不含 .ts）
 * @returns 是否合法
 */
function isSafeSchemaName(name: string): boolean {
    return /^[a-z0-9_]+$/.test(name);
};

/**
 * 解析 schema 来源：新建表设计 → 内存构造；已有 schema → 解析文件
 * @param payload 生成参数
 * @returns 解析结果与（新建时的）schema 文件
 */
function resolveSchemaSource(payload: CodegenPayload) {
    if (payload.tableConfig && payload.tableConfig.fields.length > 0) {
        const parsed = buildParsedSchemaFromConfig(payload.slug, payload.tableConfig, payload.menuType ?? 'list');
        const content = renderSchemaFile(payload.slug, payload.tableConfig, payload.menuType ?? 'list');
        const fileName = `${parsed.schemaImportPath}.ts`;
        return {
            parsed,
            schemaFile: {
                path: `server/database/schema/${fileName}`,
                absolutePath: join(SCHEMA_DIR, fileName),
                content,
            } as GeneratedFile,
        };
    };
    const name = payload.schema;
    if (!name || !isSafeSchemaName(name)) {
        throw new Error('请选择已有 Schema 或填写表设计');
    };
    const { schemaFilePath, schemaImportPath } = resolveSchemaPath(SERVER_ROOT, payload.slug, name);
    return { parsed: parseSchemaFile(schemaFilePath, schemaImportPath) };
};

/**
 * 按字段用途配置过滤 schema（搜索/新增字段集），未配置时原样返回
 * 1. 搜索字段从主键 + 业务字段 + 公共字段中按 usage.search 选取
 * 2. 仅保留生成器支持的搜索类型（字符串 / 布尔）
 * @param parsed schema 解析结果
 * @param usage 用途配置
 * @returns 过滤后的 schema
 */
function applyUsage(
    parsed: ReturnType<typeof parseSchemaFile>,
    usage?: UsageConfig,
) {
    if (!usage) return parsed;
    return {
        ...parsed,
        requiredFields: parsed.requiredFields.filter((name) => usage.create.includes(name)),
        listQueryFields: usageFieldPool(parsed).filter(
            (field) => usage.search.includes(field.name) && isSearchableField(field),
        ),
    };
};

/**
 * 生成产物文件清单
 * @param payload 生成参数
 * @returns 文件列表（schema 文件 + 后端模块 + 前端页面 + handoff SQL）
 */
function buildFiles(payload: CodegenPayload): GeneratedFile[] {
    const { group, name } = slugToParts(payload.slug);
    const { parsed, schemaFile } = resolveSchemaSource(payload);
    const used = applyUsage(parsed, payload.usage);

    const files: GeneratedFile[] = [];
    if (schemaFile) files.push(schemaFile);

    if (payload.mode === 'schema') return files;

    if (!payload.tag) throw new Error('模块中文名不能为空');

    if (payload.menuType === 'tree') {
        const backend = renderTreeBackendModule({ slug: payload.slug, tag: payload.tag, schema: used, usage: payload.usage });
        for (const [filename, content] of Object.entries(backend)) {
            files.push({
                path: `server/src/modules/${payload.slug}/${filename}`,
                absolutePath: join(SERVER_ROOT, 'src/modules', payload.slug, filename),
                content,
            });
        };
        const admin = renderTreeAdminPage({
            group,
            name,
            tag: payload.tag,
            schema: used,
            dictFields: payload.dictFields,
            usage: payload.usage,
        });
        for (const [relPath, content] of Object.entries(admin)) {
            files.push({ path: `admin/${relPath}`, absolutePath: join(ADMIN_ROOT, relPath), content });
        };
    } else {
        const backend = renderBackendModule({ slug: payload.slug, tag: payload.tag, schema: used, usage: payload.usage });
        for (const [filename, content] of Object.entries(backend)) {
            files.push({
                path: `server/src/modules/${payload.slug}/${filename}`,
                absolutePath: join(SERVER_ROOT, 'src/modules', payload.slug, filename),
                content,
            });
        };
        const admin = renderAdminPage({
            group,
            name,
            tag: payload.tag,
            schema: used,
            dictFields: payload.dictFields,
            usage: payload.usage,
        });
        for (const [relPath, content] of Object.entries(admin)) {
            files.push({ path: `admin/${relPath}`, absolutePath: join(ADMIN_ROOT, relPath), content });
        };
    };

    files.push({
        path: `server/database/sql/${payload.slug}-init.sql`,
        absolutePath: join(SQL_DIR, `${payload.slug}-init.sql`),
        content: renderHandoffSql({
            slug: payload.slug,
            tag: payload.tag,
            parentPath: payload.parentPath || `/${group}`,
            icon: payload.icon || '',
            dictTypes: [...new Set(Object.values(payload.dictFields ?? {}))],
            roleCodes: payload.roleCodes ?? [],
        }),
    });

    return files;
};

/**
 * 找到产物中的 handoff SQL 文本
 * @param payload 生成参数
 * @returns SQL 文本
 */
function buildHandoffSqlText(payload: CodegenPayload): string {
    const files = buildFiles(payload);
    const sqlFile = files.find((file) => file.path.endsWith('-init.sql'));
    if (!sqlFile) throw new Error('当前模式未生成菜单 SQL（仅 Schema 模式无 SQL）');
    return sqlFile.content;
};

/** 去掉注释后是否含显式事务关键字（postgres.js 禁止 unsafe 发 BEGIN/COMMIT） */
function hasExplicitTransaction(sqlText: string): boolean {
    const withoutLineComments = sqlText.replace(/--[^\n]*/g, ' ');
    const withoutBlockComments = withoutLineComments.replace(/\/\*[\s\S]*?\*\//g, ' ');
    return /\b(BEGIN|COMMIT|ROLLBACK)\b/i.test(withoutBlockComments);
};

/** 将含 BEGIN/COMMIT 的脚本拆成：事务体内语句 + COMMIT 之后语句 */
function splitTransactionScript(sqlText: string): { inside: string; after: string } {
    const beginMatch = sqlText.match(/\bBEGIN\s*;/i);
    const commitMatch = sqlText.match(/\bCOMMIT\s*;/i);
    if (!beginMatch || beginMatch.index === undefined) {
        return {
            inside: sqlText.replace(/\bBEGIN\s*;/gi, '').replace(/\bCOMMIT\s*;/gi, '').replace(/\bROLLBACK\s*;/gi, '').trim(),
            after: '',
        };
    };
    const afterBegin = sqlText.slice(beginMatch.index + beginMatch[0].length);
    if (!commitMatch || commitMatch.index === undefined || commitMatch.index < beginMatch.index) {
        return { inside: afterBegin.replace(/\bROLLBACK\s*;/gi, '').trim(), after: '' };
    };
    const commitOffsetInAfter = commitMatch.index - (beginMatch.index + beginMatch[0].length);
    const inside = afterBegin.slice(0, commitOffsetInAfter).trim();
    const after = afterBegin.slice(commitOffsetInAfter + commitMatch[0].length).trim();
    return { inside, after };
};

/**
 * 列出可用的 Drizzle Schema 文件（排除 base-schema 与记录表）
 * @returns 文件名数组（不含 .ts）
 */
export async function listSchemas() {
    try {
        const names = readdirSync(SCHEMA_DIR)
            .filter((file) => file.endsWith('.ts') && file !== 'base-schema.ts' && file !== 'dev_codegen_record.ts')
            .map((file) => file.replace(/\.ts$/, ''))
            .sort();
        return BaseResultData.ok(names);
    } catch (error: unknown) {
        logServerError('dev-codegen/listSchemas', error);
        return BaseResultData.fail(500, '读取 Schema 目录失败');
    }
};

/**
 * 解析指定 Schema 的字段摘要（供向导配置已有表）
 * @param ctx 请求上下文，params.name 为 schema 文件名
 * @returns 字段列表
 */
export async function getSchemaDetail(ctx: AppContext) {
    const name = String((ctx.params as { name?: string })?.name || '');
    if (!isSafeSchemaName(name)) return BaseResultData.fail(400, 'Schema 名称不合法');
    try {
        const { schemaFilePath, schemaImportPath } = resolveSchemaPath(SERVER_ROOT, 'x-y', name);
        const parsed = parseSchemaFile(schemaFilePath, schemaImportPath);
        return BaseResultData.ok({
            schema: name,
            pkField: parsed.pkField.name,
            requiredFields: parsed.requiredFields,
            listQueryFields: parsed.listQueryFields.map((field) => field.name),
            fields: [parsed.pkField, ...parsed.businessFields].map((field) => ({
                name: field.name,
                label: field.label,
                tsType: field.tsType,
                drizzleType: field.drizzleType,
                isPrimaryKey: field.isPrimaryKey,
                isRequired: field.isNotNull,
                schemaDefault: field.schemaDefault,
            })),
        });
    } catch (error: unknown) {
        logServerError('dev-codegen/getSchemaDetail', error);
        const msg = error instanceof Error ? error.message : String(error);
        return BaseResultData.fail(400, msg || 'Schema 解析失败');
    }
};

/**
 * 向导所需元数据：父级菜单、字典类型、角色
 * @returns 三个下拉数据源
 */
export async function getMeta() {
    try {
        const [parentMenus, dictTypes, roles] = await Promise.all([
            GetTopMenuOptions(),
            GetDictTypeOptions(),
            GetRoleOptions(),
        ]);
        return BaseResultData.ok({ parentMenus, dictTypes, roles });
    } catch (error: unknown) {
        logServerError('dev-codegen/getMeta', error);
        return BaseResultData.fail(500, '读取生成元数据失败');
    }
};

/**
 * 按 slug 保存/更新生成记录（同 slug 未软删则更新，否则新增）
 * 1. 查询未软删的同 slug 记录
 * 2. 已存在则更新配置，否则插入新记录
 * @param payload 生成参数
 * @param userId 当前用户
 */
async function upsertRecord(payload: CodegenPayload, userId?: string) {
    const where = CreateQueryBuilder(devCodegenRecordSchema)
        .eq('slug', payload.slug)
        .eq('delFlag', false)
        .build();
    const existing = await FindAll(devCodegenRecordSchema, where);
    const data = {
        slug: payload.slug,
        tag: payload.tag ?? null,
        mode: payload.mode,
        menuType: payload.menuType ?? 'list',
        parentPath: payload.parentPath ?? null,
        icon: payload.icon ?? null,
        roleCodes: payload.roleCodes ?? [],
        tableConfig: payload.tableConfig ?? null,
        usageConfig: payload.usage ?? null,
        dictFields: payload.dictFields ?? {},
        updateTime: new Date(),
        ...(userId ? { updateBy: userId } : {}),
    };
    if (existing.length > 0) {
        await UpdateByKey(devCodegenRecordSchema, 'recordId', null, {
            ...data,
            recordId: existing[0].recordId,
        });
        return;
    };
    await InsertOne(devCodegenRecordSchema, null, {
        ...data,
        ...(userId ? { createBy: userId } : {}),
    });
};

/**
 * 写入项目成功后保存/更新生成记录（同 slug 未软删则更新）
 * @param payload 生成参数
 * @param userId 当前用户
 */
async function saveRecordOnWrite(payload: CodegenPayload, userId?: string) {
    try {
        await upsertRecord(payload, userId);
    } catch (error: unknown) {
        // 记录保存失败不阻断写入流程
        logServerError('dev-codegen/saveRecordOnWrite', error);
    }
};

/**
 * 保存生成配置到记录表（不写磁盘、不生成文件）
 * @param ctx 请求上下文，body 见 GenerateDto
 * @returns BaseResultData.ok()
 */
export async function saveRecord(ctx: AppContext) {
    try {
        await upsertRecord(readPayload(ctx), ctx?.user?.userId);
        return BaseResultData.ok();
    } catch (error: unknown) {
        logServerError('dev-codegen/saveRecord', error);
        return BaseResultData.fail(500, '保存生成记录失败');
    }
};

/**
 * 预览生成结果（不写磁盘、不落库）
 * @param ctx 请求上下文，body 见 GenerateDto
 * @returns 文件清单与已存在的冲突路径
 */
export async function preview(ctx: AppContext) {
    try {
        const files = buildFiles(readPayload(ctx));
        const conflicts = files.filter((file) => existsSync(file.absolutePath)).map((f) => f.path);
        return BaseResultData.ok({
            files: files.map(({ path, content }) => ({ path, content })),
            conflicts,
        });
    } catch (error: unknown) {
        logServerError('dev-codegen/preview', error);
        const msg = error instanceof Error ? error.message : String(error);
        return BaseResultData.fail(400, msg || '生成预览失败');
    }
};

/**
 * 写入生成结果（确认后调用），并保存生成记录
 * 1. 重新生成文件清单
 * 2. 任一目标已存在：force=true 时覆盖写入，否则整体拒绝
 * 3. 逐个创建目录并写入
 * @param ctx 请求上下文，body 见 GenerateDto（force=true 时覆盖已存在文件）
 * @returns 已写入路径、handoff SQL 路径与记录ID
 */
export async function write(ctx: AppContext) {
    try {
        const payload = readPayload(ctx);
        const force = ((ctx.body || {}) as { force?: boolean }).force === true;
        const files = buildFiles(payload);
        const conflicts = files.filter((file) => existsSync(file.absolutePath)).map((f) => f.path);
        if (conflicts.length > 0 && !force) {
            return BaseResultData.fail(409, `以下文件已存在，请先手动处理或在写入时选择强制覆盖：${conflicts.join('、')}`);
        };
        for (const file of files) {
            mkdirSync(dirname(file.absolutePath), { recursive: true });
            writeFileSync(file.absolutePath, file.content, 'utf-8');
        };
        await saveRecordOnWrite(payload, ctx?.user?.userId);
        return BaseResultData.ok({
            written: files.map((file) => file.path),
            sqlPath: payload.mode === 'full' ? `server/database/sql/${payload.slug}-init.sql` : null,
        });
    } catch (error: unknown) {
        logServerError('dev-codegen/write', error);
        const msg = error instanceof Error ? error.message : String(error);
        return BaseResultData.fail(500, msg || '写入失败');
    }
};

/**
 * 打包生成产物为 ZIP（base64 返回，不落盘）
 * @param ctx 请求上下文，body 见 GenerateDto
 * @returns 文件名与 zip base64
 */
export async function download(ctx: AppContext) {
    try {
        const payload = readPayload(ctx);
        const files = buildFiles(payload);
        const zip = createZip(files.map((file) => ({ path: file.path, content: file.content })));
        return BaseResultData.ok({
            filename: `${payload.slug}-codegen.zip`,
            base64: Buffer.from(zip).toString('base64'),
        });
    } catch (error: unknown) {
        logServerError('dev-codegen/download', error);
        const msg = error instanceof Error ? error.message : String(error);
        return BaseResultData.fail(400, msg || '打包失败');
    }
};

/**
 * 执行 bun run db:push（仅开发环境；将 schema 同步到数据库）
 * @returns 退出码与输出
 */
export async function pushDb() {
    try {
        const proc = Bun.spawn(['bun', 'run', 'db:push'], {
            cwd: SERVER_ROOT,
            stdout: 'pipe',
            stderr: 'pipe',
        });
        const exitCode = await proc.exited;
        const stdout = await new Response(proc.stdout).text();
        const stderr = await new Response(proc.stderr).text();
        if (exitCode !== 0) {
            return BaseResultData.fail(500, `db:push 失败（退出码 ${exitCode}）：${stderr || stdout}`.slice(0, 2000));
        };
        return BaseResultData.ok({ output: (stdout + stderr).slice(-2000) });
    } catch (error: unknown) {
        logServerError('dev-codegen/pushDb', error);
        const msg = error instanceof Error ? error.message : String(error);
        return BaseResultData.fail(500, msg || 'db:push 执行失败');
    }
};

/**
 * 执行菜单 SQL（仅开发环境；与 SQL 控制台相同的事务处理）
 * @param ctx 请求上下文，body.sql 为完整 SQL 文本
 * @returns 执行结果
 */
export async function executeSql(ctx: AppContext) {
    const { sql: sqlText } = (ctx.body || {}) as { sql?: string };
    const text = typeof sqlText === 'string' ? sqlText.trim() : '';
    if (!text) return BaseResultData.fail(400, 'SQL不能为空');
    try {
        if (hasExplicitTransaction(text)) {
            const { inside, after } = splitTransactionScript(text);
            if (inside) await pgClient.begin((tx) => tx.unsafe(inside));
            if (after) await pgClient.unsafe(after);
        } else {
            await pgClient.unsafe(text);
        };
        return BaseResultData.ok({ executed: true });
    } catch (error: unknown) {
        logServerError('dev-codegen/executeSql', error);
        const msg = error instanceof Error ? error.message : String(error);
        return BaseResultData.fail(500, msg || 'SQL执行失败');
    }
};

/**
 * 生成记录分页列表（排除软删，按记录ID倒序）
 * 1. 组合查询条件：模块标识/中文名模糊、生成模式/数据类型精确、创建时间范围
 * 2. 分页查询并返回 list + total
 * @param ctx 请求上下文，query 见 RecordListDto
 * @returns 分页记录列表
 */
export async function findRecords(ctx: AppContext) {
    try {
        const {
            pageNum = 1,
            pageSize = 10,
            orderByColumn = 'recordId',
            sortRule = 'desc',
            startTime,
            endTime,
            slug,
            tag,
            mode,
            menuType,
        } = ctx.query;
        const where = CreateQueryBuilder(devCodegenRecordSchema)
            .eq('delFlag', false)
            .like('slug', slug)
            .like('tag', tag)
            .eq('mode', mode)
            .eq('menuType', menuType)
            .dateRange('createTime', startTime, endTime)
            .build();
        const { list, total } = await FindPage(devCodegenRecordSchema, where, {
            pageNum,
            pageSize,
            orderByColumn,
            sortRule,
        });
        return BaseResultData.ok({ list, total });
    } catch (error: unknown) {
        logServerError('dev-codegen/findRecords', error);
        return BaseResultData.fail(500, '读取生成记录失败');
    }
};

/**
 * 生成记录详情（含完整配置，供编辑回填）
 * @param ctx 请求上下文，params.id 为记录ID
 * @returns 记录详情
 */
export async function findOneRecord(ctx: AppContext) {
    try {
        const id = Number(ctx.params.id);
        const data = await FindOneByKey(devCodegenRecordSchema, 'recordId', id);
        if (!data || data.delFlag) return BaseResultData.fail(404, '记录不存在');
        return BaseResultData.ok(data);
    } catch (error: unknown) {
        logServerError('dev-codegen/findOneRecord', error);
        return BaseResultData.fail(500, '读取生成记录失败');
    }
};

/**
 * 修改生成记录（可更新中文名/数据类型/菜单配置/字段用途/字典绑定）
 * @param ctx 请求上下文，body 见 RecordUpdateDto
 * @returns BaseResultData.ok()
 */
export async function updateRecord(ctx: AppContext) {
    try {
        const body = (ctx.body || {}) as Record<string, unknown>;
        const recordId = Number(body.recordId);
        const data = await FindOneByKey(devCodegenRecordSchema, 'recordId', recordId);
        if (!data || data.delFlag) return BaseResultData.fail(404, '记录不存在');
        await UpdateByKey(devCodegenRecordSchema, 'recordId', ctx);
        return BaseResultData.ok();
    } catch (error: unknown) {
        logServerError('dev-codegen/updateRecord', error);
        return BaseResultData.fail(500, '更新生成记录失败');
    }
};

/**
 * 软删除生成记录（不删除已生成的文件）
 * @param ctx 请求上下文，params.ids 为记录ID（可批量）
 * @returns BaseResultData.ok()
 */
export async function removeRecord(ctx: AppContext) {
    try {
        await SoftDeleteByKeys(devCodegenRecordSchema, 'recordId', ctx);
        return BaseResultData.ok();
    } catch (error: unknown) {
        logServerError('dev-codegen/removeRecord', error);
        return BaseResultData.fail(500, '删除生成记录失败');
    }
};