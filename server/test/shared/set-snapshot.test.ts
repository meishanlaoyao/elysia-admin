import { describe, expect, it } from 'bun:test';
import { CreateSetSnapshot } from '@/shared/set-snapshot';

describe('CreateSetSnapshot', () => {
    it('caches an empty set and does not reload within ttl', async () => {
        let calls = 0;
        const snapshot = CreateSetSnapshot(async () => {
            calls++;
            return [];
        }, 5_000);
        expect(await snapshot.has('1.1.1.1')).toBe(false);
        expect(await snapshot.has('1.1.1.1')).toBe(false);
        expect(calls).toBe(1);
    });

    it('answers from memory after the first load', async () => {
        let calls = 0;
        const snapshot = CreateSetSnapshot(async () => {
            calls++;
            return ['10.0.0.8'];
        }, 5_000);
        expect(await snapshot.has('10.0.0.8')).toBe(true);
        expect(await snapshot.has('10.0.0.9')).toBe(false);
        expect(calls).toBe(1);
    });

    it('reloads after clear', async () => {
        let calls = 0;
        const snapshot = CreateSetSnapshot(async () => {
            calls++;
            return calls === 1 ? ['old'] : ['new'];
        }, 5_000);
        expect(await snapshot.has('old')).toBe(true);
        snapshot.clear();
        expect(await snapshot.has('old')).toBe(false);
        expect(await snapshot.has('new')).toBe(true);
        expect(calls).toBe(2);
    });

    it('shares one load across concurrent reads', async () => {
        let calls = 0;
        const snapshot = CreateSetSnapshot(async () => {
            calls++;
            await Bun.sleep(30);
            return ['GET:/api/demo'];
        }, 5_000);
        const results = await Promise.all([
            snapshot.has('GET:/api/demo'),
            snapshot.has('GET:/api/demo'),
            snapshot.has('POST:/api/demo'),
        ]);
        expect(results).toEqual([true, true, false]);
        expect(calls).toBe(1);
    });

    it('drops a load that finishes after clear', async () => {
        let release: () => void = () => { };
        let calls = 0;
        const snapshot = CreateSetSnapshot(async () => {
            calls++;
            if (calls === 1) {
                await new Promise<void>(resolve => {
                    release = resolve;
                });
                return ['stale'];
            }
            return ['fresh'];
        }, 5_000);
        const first = snapshot.has('stale');
        await Bun.sleep(10);
        snapshot.clear();
        release();
        expect(await first).toBe(false);
        expect(await snapshot.has('fresh')).toBe(true);
        expect(calls).toBe(2);
    });
});
