import cron from 'node-cron';
import { Character } from '../models';
import { REALM_CONFIG, REALMS, getExpRequired } from '../types/game';
import { characterService } from '../services/CharacterService';

/**
 * 自动突破定时任务 — 每2分钟运行一次
 * 为有月卡/季卡/年卡且经验充足的离线角色执行自动突破
 */
export function initAutoBreakthrough() {
  cron.schedule('*/2 * * * *', async () => {
    console.log('[Cron] Running auto-breakthrough check...');

    try {
      const now = new Date();
      const characters = await Character.find({
        monthlyCardExpiresAt: { $gt: now },
        cardType: { $ne: 'none' },
      });

      let processedCount = 0;

      for (const character of characters) {
        try {
          const realmCfg = REALM_CONFIG.find(r => r.name === character.realm);
          if (!realmCfg) continue;

          const realmIdx = REALMS.indexOf(character.realm as typeof REALMS[number]);
          if (realmIdx < 0) continue;
          if (realmIdx >= REALMS.length - 1 && character.realmLevel >= 9) continue;

          const expRequired = getExpRequired(realmCfg.baseExp, character.realmLevel);
          if (character.exp < expRequired) continue;

          await characterService.autoBreakthrough(character);
          processedCount++;
        } catch (charError) {
          console.error(`[Cron] Auto-breakthrough failed for character ${character._id}:`, charError);
        }
      }

      if (processedCount > 0) {
        console.log(`[Cron] Auto-breakthrough: processed ${processedCount} characters`);
      }
    } catch (error) {
      console.error('[Cron] Auto-breakthrough check failed:', error);
    }
  });

  console.log('[Jobs] Auto-breakthrough check initialized (every 2 minutes)');
}
