import { describe, expect, it } from 'bun:test';
import { mapPgError } from '@/shared/server-error';

function pgError(code: string, message = '', viaCause = false): Error {
    const err = new Error(viaCause ? 'Failed query' : message) as Error & {
        code?: string;
        cause?: { code: string; message: string };
    };
    if (viaCause) err.cause = { code, message };
    else err.code = code;
    return err;
}

describe('mapPgError', () => {
    it('maps unique violation to 409', () => {
        expect(mapPgError(pgError('23505', '', true))).toEqual({
            httpStatus: 409,
            message: '数据已存在',
        });
    });

    it('maps missing foreign key to 409', () => {
        const message = 'insert or update on table "orders" violates foreign key constraint "fk"';
        expect(mapPgError(pgError('23503', message, true))).toEqual({
            httpStatus: 409,
            message: '关联数据不存在',
        });
    });

    it('maps referenced foreign key to 409', () => {
        const message = 'update or delete on table "dept" violates foreign key constraint "fk"';
        expect(mapPgError(pgError('23503', message))).toEqual({
            httpStatus: 409,
            message: '数据仍被引用，无法操作',
        });
    });

    it('maps not-null and check violations to 400', () => {
        expect(mapPgError(pgError('23502'))?.httpStatus).toBe(400);
        expect(mapPgError(pgError('23514'))?.httpStatus).toBe(400);
    });

    it('maps serialization failure and deadlock to 503', () => {
        expect(mapPgError(pgError('40001'))).toEqual({
            httpStatus: 503,
            message: '操作冲突，请稍后重试',
        });
        expect(mapPgError(pgError('40P01', '', true))?.httpStatus).toBe(503);
    });

    it('leaves unknown codes and non-errors unmapped', () => {
        expect(mapPgError(pgError('42P01'))).toBeUndefined();
        expect(mapPgError(new Error('boom'))).toBeUndefined();
        expect(mapPgError(null)).toBeUndefined();
    });
});
