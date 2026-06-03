import cron from 'node-cron';
import { Character } from '../models/Character';

/**
 * 月卡到期检查 — 每6小时运行一次
 * 清理已过期但未标记的卡牌
 */
export function initMonthlyCardExpiry() {
  cron.schedule('19 */6 * * *', async () => {
    console.log('[Cron] Running monthly card expiry check...');

    try {
      const result = await Character.updateMany(
        { monthlyCardExpiresAt: { $lt: new Date() }, cardType: { $ne: 'none' } },
        { $set: { nameEffect: '', cardType: 'none', monthlyCardExpiresAt: null } }
      );

      if (result.modifiedCount > 0) {
        console.log(`[Cron] Monthly card expiry: cleaned ${result.modifiedCount} expired cards`);
      }
    } catch (error) {
      console.error('[Cron] Monthly card expiry check failed:', error);
    }
  });

  console.log('[Jobs] Monthly card expiry check initialized (every 6 hours)');
}
