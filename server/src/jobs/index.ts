import { initDailyReset } from './dailyReset';
import { initStaminaRegen } from './staminaRegen';
import { initTitleExpiryCheck } from './titleExpiry';
import { initMonthlyCardExpiry } from './monthlyCardExpiry';
import { initAutoBreakthrough } from './autoBreakthrough';
import { initArenaCheck } from './arenaCheck';

export function initJobs() {
  initDailyReset();
  // initStaminaRegen(); — 体力不自然恢复，只靠每日重置和体力丹
  initTitleExpiryCheck();
  initMonthlyCardExpiry();
  initAutoBreakthrough();
  initArenaCheck();
  console.log('[Jobs] All scheduled tasks initialized');
}
