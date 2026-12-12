import { Context } from 'elysia';
import { BaseResultData } from '@/core/result';
import { IsApiDisabled } from '@/modules/system-api/handle';

/**
 * api开关守卫
 */
export async function ApiGuard(ctx: Context) {
    if (await IsApiDisabled(ctx.request.method, ctx.route)) return BaseResultData.fail(503);
};