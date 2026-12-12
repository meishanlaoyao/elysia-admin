import type { AppContext } from '@/types/app-context';
import { GetClientIp } from '@/shared/ip';
import { BaseResultData } from '@/core/result';
import { IsIpBlacklisted } from '@/modules/system-ip-black/handle';

/**
 * ip黑名单
 */
export async function IpBlackGuard(ctx: AppContext) {
    const clientIp = GetClientIp(ctx);
    ctx.ip = clientIp;
    if (await IsIpBlacklisted(clientIp)) return BaseResultData.fail(403);
};