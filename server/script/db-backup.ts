/**
 * 立即备份当前开发库（不依赖 pg_dump，也不看 backup.enabled）
 *
 * 用法（在 server/ 下执行）:
 *   bun run db:backup
 */
import { CleanupIncompleteBackups, DumpCurrentDatabase } from '../src/infrastructure/db-backup/dump';

if ((process.env.NODE_ENV || 'development') === 'production') {
    console.error('db:backup 仅用于开发环境');
    process.exit(1);
};

const cleanupAndExit = (code: number) => {
    CleanupIncompleteBackups();
    process.exit(code);
};

process.on('SIGINT', () => cleanupAndExit(1));
process.on('SIGTERM', () => cleanupAndExit(1));

try {
    const path = await DumpCurrentDatabase();
    console.log(`备份完成: ${path}`);
    process.exit(0);
} catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`备份失败: ${message}`);
    CleanupIncompleteBackups();
    process.exit(1);
};