import { initDailyReset } from './dailyReset';
import { initStaminaRegen } from './staminaRegen';
import { initTreasureDraw } from './treasureDraw';
import { initTitleExpiryCheck } from './titleExpiry';
import { initWorldBoss } from './worldBoss';

export function initJobs() {
  initDailyReset();
  initStaminaRegen();
  initTreasureDraw();
  initTitleExpiryCheck();
  initWorldBoss();
  console.log('[Jobs] All scheduled tasks initialized');
}
