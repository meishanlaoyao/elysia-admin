import type { AppContext } from '@/types/app-context';
import { BaseResultData } from '@/core/result';
import { GetClientIp } from '@/shared/ip';
import { CacheEnum } from '@/constants/enum';
import { redis } from '@/core/database/redis';

const INCR_EXPIRE_LUA = `local n = redis.call('INCR', KEYS[1])
if n == 1 or redis.call('TTL', KEYS[1]) < 0 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return n`;

/**
 * ip接口限流守卫（Redis INCR + EXPIRE，原子计数）
 */
export async function IpRateLimitGuard(ctx: AppContext) {
    const limitInfo = ctx?.routeInfo?.meta?.ipRateLimit;
    if (!limitInfo) return;
    const [time, count] = limitInfo.split(':');
    const windowSec = Number(time);
    const maxCount = Number(count);
    if (!Number.isFinite(windowSec) || windowSec <= 0 || !Number.isFinite(maxCount) || maxCount <= 0) return;
    const routeKey = ctx?.routeKey;
    const ip = GetClientIp(ctx);
    const key = CacheEnum.IP_RATE_LIMIT + ip + ':' + routeKey;
    // Lua 保证 INCR 与首次 EXPIRE 原子完成
    const n = Number(await redis.eval(INCR_EXPIRE_LUA, 1, key, windowSec));
    if (n > maxCount) return BaseResultData.fail(429);
};

/**
 * ip接口限流记录（计数已在守卫中原子完成，此处保留钩子以兼容中间件链）
 */
export async function IpRateLimitRecord(_ctx: AppContext) {
    return;
};