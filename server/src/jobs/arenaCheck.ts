import { daoYiService } from '../services/DaoYiService';

/**
 * Arena hold reward check - runs every 30 seconds
 * Detects when a DaoYi arena holder has held for 30 minutes and distributes reward
 */
export function initArenaCheck() {
  setInterval(async () => {
    try {
      await daoYiService.checkHoldReward();
    } catch (error) {
      console.error('[Arena] Hold check error:', error);
    }
  }, 30 * 1000); // every 30 seconds

  console.log('[Arena] Hold reward check job started (every 30 seconds)');
}
