import { logger } from '@/shared/logger';

type ErrorWithHttpStatus = Error & { httpStatus?: number };
type ErrorWithPgCode = Error & { code?: string; cause?: { code?: string } };

/** 读取业务层挂在 Error 上的 HTTP 状态码（如 RegisterUser 抛出的 409） */
export function getHttpStatus(error: unknown): number | undefined {
    if (typeof error !== 'object' || error === null) return undefined;
    const status = (error as ErrorWithHttpStatus).httpStatus;
    return typeof status === 'number' ? status : undefined;
};

/** 读取 Postgres 驱动错误码（优先 cause.code，如唯一约束 23505） */
export function getPgErrorCode(error: unknown): string | undefined {
    if (typeof error !== 'object' || error === null) return undefined;
    const e = error as ErrorWithPgCode;
    const code = e.cause?.code ?? e.code;
    return typeof code === 'string' ? code : undefined;
};

export type PgErrorMapping = { httpStatus: number; message: string };

/** 改参数即可解决的约束错误；23503 按原文区分「被引用」和「关联不存在」 */
const PG_CLIENT_ERRORS: Record<string, PgErrorMapping> = {
    '23505': { httpStatus: 409, message: '数据已存在' },
    '23502': { httpStatus: 400, message: '必填字段不能为空' },
    '23514': { httpStatus: 400, message: '数据不符合约束' },
};

/** 同一请求重试可能成功：序列化失败、死锁 */
const PG_RETRY_ERRORS: Record<string, PgErrorMapping> = {
    '40001': { httpStatus: 503, message: '操作冲突，请稍后重试' },
    '40P01': { httpStatus: 503, message: '操作冲突，请稍后重试' },
};

function pgErrorText(error: unknown): string {
    if (typeof error !== 'object' || error === null) return '';
    const e = error as { message?: unknown; cause?: { message?: unknown } };
    const causeText = typeof e.cause?.message === 'string' ? e.cause.message : '';
    const ownText = typeof e.message === 'string' ? e.message : '';
    return `${causeText} ${ownText}`;
};

/**
 * 把可预期的 Postgres 错误码映射为 HTTP 状态与中文提示。
 * 409/400 表示调用方应修改参数或关联数据；503 表示可原样重试。
 * @param error 驱动或被包装后的异常
 * @returns 映射结果；未知错误码返回 undefined
 */
export function mapPgError(error: unknown): PgErrorMapping | undefined {
    const code = getPgErrorCode(error);
    if (!code) return undefined;
    if (code === '23503') {
        const referenced = /update or delete/i.test(pgErrorText(error));
        return {
            httpStatus: 409,
            message: referenced ? '数据仍被引用，无法操作' : '关联数据不存在',
        };
    };
    return PG_CLIENT_ERRORS[code] ?? PG_RETRY_ERRORS[code];
};

/** 服务端统一错误日志：保留 message 与 stack，不返回给客户端 */
export function logServerError(message: string, error: unknown): void {
    logger.error(message, {
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        code: getPgErrorCode(error),
        httpStatus: getHttpStatus(error),
    });
};