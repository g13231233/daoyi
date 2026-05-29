import { treasureService } from '../services/TreasureService';

/**
 * Treasure auto-draw job - runs every 5 minutes
 * Draws a winner from current treasure participants and awards the item
 */
export function initTreasureDraw() {
  // Run every 5 minutes
  setInterval(async () => {
    try {
      const result = await treasureService.autoDrawWinner();
      if (result) {
        console.log(`[Treasure] Winner drawn: ${result.winnerName} won ${result.item.name} (${result.totalParticipants} participants)`);
      }
    } catch (error) {
      console.error('[Treasure] Auto-draw error:', error);
    }
  }, 5 * 60 * 1000); // 5 minutes

  console.log('[Treasure] Auto-draw job started (every 5 minutes)');
}
