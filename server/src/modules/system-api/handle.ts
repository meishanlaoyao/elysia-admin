import type { AppContext } from '@/types/app-context';
import { BaseResultData } from '@/core/result';
import {
    InsertOne,
    FindOneByKey,
    UpdateByKey,
    SoftDeleteByKeys,
    CreateQueryBuilder,
    FindPage,
    FindAll,
} from '@/core/database/repository';
import { systemApiSchema } from '@database/schema/system_api';
import { CacheEnum } from '@/constants/enum';
import { Del, Exists, Keys, SAdd, SMembers, SRem, Set as RedisSet } from '@/core/database/redis';
import { SYSTEM_API_METHOD } from '@/constants/dict';
import { CreateSetSnapshot } from '@/shared/set-snapshot';

const HTTP_METHOD_BY_CODE = Object.fromEntries(
    Object.entries(SYSTEM_API_METHOD).map(([method, code]) => [code, method])
);

/** 升级前的逐接口键是否已收进 SET。每个进程只检查一次。 */
let fallbackLegacyChecked = false;

/**
 * 熔断成员：HTTP 方法 + 接口路径
 * @param apiMethod 字典方法编码（1/2/3/4）
 * @param apiPath 接口路径
 * @returns METHOD:path；无法识别时返回 null
 */
function toFallbackMember(apiMethod?: string | null, apiPath?: string | null): string | null {
    if (!apiMethod || !apiPath) return null;
    const method = HTTP_METHOD_BY_CODE[apiMethod];
    if (!method) return null;
    return `${method}:${apiPath}`;
};

/**
 * 读取熔断名单。首次把旧的逐接口键迁入 SET，之后只 SMEMBERS。
 * @returns 已熔断的 METHOD:path 列表
 */
async function loadFallbackMembers(): Promise<string[]> {
    if (!fallbackLegacyChecked) {
        const migrated = await Exists(CacheEnum.FALLBACK_API_MIGRATED);
        if (migrated) {
            fallbackLegacyChecked = true;
        } else {
            // 升级前的熔断键不在 SET 里。每个进程最多 SCAN 一次，写完标记后不再扫。
            const legacyKeys = await Keys(CacheEnum.FALLBACK_API);
            const members = legacyKeys
                .map(key => key.slice(CacheEnum.FALLBACK_API.length))
                .filter(member => member.length > 0);
            if (members.length) await SAdd(CacheEnum.FALLBACK_API_SET, members);
            if (legacyKeys.length) await Del(legacyKeys);
            const marked = await RedisSet(CacheEnum.FALLBACK_API_MIGRATED, '1');
            if (marked) fallbackLegacyChecked = true;
        };
    };
    return SMembers(CacheEnum.FALLBACK_API_SET);
};

const fallbackSnapshot = CreateSetSnapshot(loadFallbackMembers);

/**
 * 判断接口是否已熔断。进程内快照约 2 秒刷新一次。
 * @param method HTTP 方法
 * @param route 路由路径
 * @returns 已熔断返回 true
 */
export async function IsApiDisabled(method: string, route: string): Promise<boolean> {
    if (!method || !route) return false;
    return fallbackSnapshot.has(`${method.toUpperCase()}:${route}`);
};

/**
 * 按变更同步熔断 SET，并清掉本进程快照
 * @param prev 更新前的方法与路径
 * @param next 更新后的方法、路径与状态（status 为真表示开启）
 */
async function syncFallbackApi(
    prev: { apiMethod?: string | null; apiPath?: string | null } | null,
    next: { apiMethod?: string | null; apiPath?: string | null; status?: boolean | null }
): Promise<void> {
    const oldMember = prev ? toFallbackMember(prev.apiMethod, prev.apiPath) : null;
    const nextMember = toFallbackMember(next.apiMethod, next.apiPath);
    const disabled = !next.status;
    const remove = new Set<string>();
    if (oldMember && (!disabled || oldMember !== nextMember)) remove.add(oldMember);
    if (!disabled && nextMember) remove.add(nextMember);
    if (remove.size) {
        const members = [...remove];
        await SRem(CacheEnum.FALLBACK_API_SET, members);
        await Del(members.map(member => CacheEnum.FALLBACK_API + member));
    };
    if (disabled && nextMember) {
        await SAdd(CacheEnum.FALLBACK_API_SET, nextMember);
        await Del(CacheEnum.FALLBACK_API + nextMember);
    };
    fallbackSnapshot.clear();
};

export async function create(ctx: AppContext) {
    await InsertOne(systemApiSchema, ctx);
    return BaseResultData.ok();
};

export async function findList(ctx: AppContext) {
    const {
        pageNum = 1,
        pageSize = 10,
        orderByColumn = "createTime",
        sortRule = "desc",
        startTime,
        endTime,
        apiName,
        apiPath,
        apiMethod,
    } = ctx.query;
    const whereCondition = CreateQueryBuilder(systemApiSchema)
        .eq('delFlag', false)
        .like('apiName', apiName)
        .like('apiPath', apiPath)
        .eq('apiMethod', apiMethod)
        .dateRange('createTime', startTime, endTime)
        .build();
    const res = await FindPage(systemApiSchema, whereCondition, {
        pageNum,
        pageSize,
        orderByColumn,
        sortRule
    });
    return BaseResultData.ok(res);
};

export async function findOne(ctx: AppContext) {
    const id = Number(ctx.params.id);
    const data = await FindOneByKey(systemApiSchema, 'apiId', id);
    if (!data || data.delFlag) return BaseResultData.fail(404);
    return BaseResultData.ok(data);
};

export async function update(ctx: AppContext) {
    const data = ctx.body as typeof systemApiSchema.$inferSelect;
    const prev = data.apiId ? await FindOneByKey(systemApiSchema, 'apiId', data.apiId) : null;
    await UpdateByKey(systemApiSchema, 'apiId', ctx);
    await syncFallbackApi(prev, data);
    return BaseResultData.ok();
};

export async function remove(ctx: AppContext) {
    const ids = String(ctx.params?.ids ?? '').split(',').map(id => Number(id)).filter(id => Number.isFinite(id));
    let members: string[] = [];
    if (ids.length) {
        const where = CreateQueryBuilder(systemApiSchema).in('apiId', ids).build();
        const rows = await FindAll(systemApiSchema, where);
        members = rows
            .map(row => toFallbackMember(row.apiMethod, row.apiPath))
            .filter((member): member is string => !!member);
    };
    await SoftDeleteByKeys(systemApiSchema, 'apiId', ctx);
    if (members.length) {
        await SRem(CacheEnum.FALLBACK_API_SET, members);
        await Del(members.map(member => CacheEnum.FALLBACK_API + member));
    };
    fallbackSnapshot.clear();
    return BaseResultData.ok();
};