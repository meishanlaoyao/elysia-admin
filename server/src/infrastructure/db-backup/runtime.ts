import { Cron } from 'croner';
import config from '@/config';
import { RedisLock } from '@/core/database/redis-lock';
import { logger } from '@/shared/logger';
import { CleanupIncompleteBackups, DumpCurrentDatabase } from './dump';

const JOB_NAME = 'db-backup';
/** 备份可能较久，锁 TTL 2 小时 */
const LOCK_TTL_SEC = 7200;

let cronJob: Cron | undefined;
let running = false;
let runningPromise: Promise<void> | undefined;

function parseBackupTime(time: string): { hour: number; minute: number } {
    const [hourText, minuteText] = time.split(':');
    return { hour: Number(hourText), minute: Number(minuteText) };
};

async function runBackupJob(): Promise<void> {
    if (running) {
        logger.warn('数据库备份仍在执行，跳过本轮');
        return;
    };
    const lock = new RedisLock(JOB_NAME, LOCK_TTL_SEC);
    const acquired = await lock.acquire();
    if (!acquired) {
        logger.warn('数据库备份已被其他实例锁定，跳过执行');
        return;
    };
    running = true;
    try {
        logger.info('数据库备份开始');
        await DumpCurrentDatabase();
        logger.info('数据库备份完成');
    } catch (error: unknown) {
        logger.error('数据库备份失败', {
            error: error instanceof Error ? error.message : String(error),
        });
    } finally {
        running = false;
        await lock.release();
    };
};

function startBackupJob(): void {
    runningPromise = runBackupJob().finally(() => {
        runningPromise = undefined;
    });
};

/**
 * 按 yaml 配置启动每日数据库备份定时任务
 * 若发现上次中断留下的临时文件，会先删除再立即补做一次备份
 * @returns 未开启时直接返回
 */
export async function StartDbBackup(): Promise<void> {
    if (!config.backup.enabled) return;
    if (cronJob) return;
    const removed = CleanupIncompleteBackups();
    const { hour, minute } = parseBackupTime(config.backup.time);
    const cronExpression = `${minute} ${hour} * * *`;
    cronJob = new Cron(cronExpression, () => {
        startBackupJob();
    });
    const next = cronJob.nextRun();
    logger.info(`数据库自动备份已开启，每天 ${config.backup.time}，目录 ${config.backup.dir}，保留 ${config.backup.keep} 份${next ? `，下次 ${next.toLocaleString()}` : ''}`);
    if (removed > 0) {
        logger.warn(`发现 ${removed} 个未完成备份，启动后重新备份`);
        startBackupJob();
    };
};

/**
 * 停止数据库备份定时任务，并清理未完成的临时文件
 */
export async function StopDbBackup(): Promise<void> {
    if (cronJob) {
        cronJob.stop();
        cronJob = undefined;
        logger.info('数据库自动备份已停止');
    };
    if (runningPromise) {
        try {
            await runningPromise;
        } catch {
            /* 失败已在任务内记录 */
        }
    };
    CleanupIncompleteBackups();
};