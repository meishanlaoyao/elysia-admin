interface TtlEntry<T> {
    value: T;
    expireAt: number;
};

const MAX_SIZE = 1000;

/**
 * 进程内短 TTL 缓存（不缓存空值）
 */
export class TtlCache<T> {
    private store = new Map<string, TtlEntry<T>>();

    get(key: string): T | undefined {
        const entry = this.store.get(key);
        if (!entry) return undefined;
        if (Date.now() >= entry.expireAt) {
            this.store.delete(key);
            return undefined;
        };
        return entry.value;
    }

    set(key: string, value: T, ttlMs: number): void {
        if (this.store.size >= MAX_SIZE) this.sweep();
        this.store.set(key, { value, expireAt: Date.now() + ttlMs });
    }

    /** 清扫过期项；仍超上限则按插入顺序淘汰最旧项 */
    private sweep(): void {
        const now = Date.now();
        for (const [k, e] of this.store) {
            if (now >= e.expireAt) this.store.delete(k);
        };
        for (const k of this.store.keys()) {
            if (this.store.size < MAX_SIZE) break;
            this.store.delete(k);
        };
    }

    delete(key: string): void {
        this.store.delete(key);
    }
};