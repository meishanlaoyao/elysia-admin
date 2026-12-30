import config from '@/config';

let stopFn: (() => void | Promise<void>) | undefined;

/**
 * 启动数据库自动备份（开发环境入口；生产构建可替换为空实现）
 */
export async function StartDbBackup(): Promise<void> {
    if (!config.backup.enabled) return;
    const runtime = await import('./runtime');
    stopFn = runtime.StopDbBackup;
    await runtime.StartDbBackup();
}

/**
 * 停止数据库自动备份
 */
export async function StopDbBackup(): Promise<void> {
    await stopFn?.();
    stopFn = undefined;
}
