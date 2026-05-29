import cron from 'node-cron';
import { titleService } from '../services/TitleService';

/**
 * 称号到期检查 — 每6小时运行一次
 * 处理已过期称号的移除、通知；以及到期前3天提醒
 */
export function initTitleExpiryCheck() {
  // 每6小时（在第7分钟启动，避免和整点任务冲突）
  cron.schedule('7 */6 * * *', async () => {
    console.log('[Cron] Running title expiry check...');

    try {
      const result = await titleService.processAllExpiredTitles();
      if (result.removedCount > 0 || result.remindedCount > 0) {
        console.log(`[Cron] Title expiry: removed ${result.removedCount}, reminded ${result.remindedCount}`);
      }
    } catch (error) {
      console.error('[Cron] Title expiry check failed:', error);
    }
  });

  console.log('[Jobs] Title expiry check initialized (every 6 hours)');
}
