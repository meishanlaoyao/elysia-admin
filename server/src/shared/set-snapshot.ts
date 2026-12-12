const TTL_MS = 2000;

interface SetSnapshot {
    has(member: string): Promise<boolean>;
    clear(): void;
}

/**
 * 进程内 Set 快照。TTL 内只查内存；过期后合并为一次 load。
 * clear 会使进行中的 load 作废，避免把旧数据写回内存。
 * @param load 回源函数，返回成员列表（空列表也会缓存）
 * @param ttlMs 快照有效期（毫秒），默认 2000
 * @returns 查询与清除方法
 */
export function CreateSetSnapshot(load: () => Promise<Iterable<string>>, ttlMs = TTL_MS): SetSnapshot {
    let data: Set<string> | null = null;
    let expireAt = 0;
    let generation = 0;
    let pending: Promise<void> | null = null;

    function clear(): void {
        data = null;
        expireAt = 0;
        generation++;
    };

    async function ensure(): Promise<void> {
        while (!data || Date.now() >= expireAt) {
            if (!pending) {
                const gen = generation;
                pending = (async () => {
                    const members = await load();
                    if (gen !== generation) return;
                    data = new Set(members);
                    expireAt = Date.now() + ttlMs;
                })().finally(() => {
                    pending = null;
                });
            }
            await pending;
        };
    };

    return {
        /**
         * 成员是否在当前快照中
         * @param member 集合成员
         * @returns 存在返回 true
         */
        async has(member: string): Promise<boolean> {
            await ensure();
            return data!.has(member);
        },
        clear,
    };
};