import cron from 'node-cron';
import { Character, DailyRecord } from '../models';

/**
 * Daily reset job - runs at 6:00 AM every day
 * Resets: stamina, daily limits, free draws
 */
export function initDailyReset() {
  cron.schedule('0 6 * * *', async () => {
    console.log('[Cron] Running daily reset...');

    try {
      // Reset stamina to max for all characters
      // NOTE: isCultivating is preserved so players aren't interrupted
      await Character.updateMany(
        {},
        [{
          $set: {
            stamina: '$maxStamina',
            staminaPillUsed: 0,
          },
        }],
      );

      // Delete old daily records (keep last 7 days for analytics)
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      await DailyRecord.deleteMany({
        createdAt: { $lt: sevenDaysAgo },
      });

      console.log('[Cron] Daily reset completed');
    } catch (error) {
      console.error('[Cron] Daily reset failed:', error);
    }
  });

  console.log('[Cron] Daily reset scheduled for 06:00');
}
