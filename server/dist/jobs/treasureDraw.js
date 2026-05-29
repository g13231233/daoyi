"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initTreasureDraw = initTreasureDraw;
const TreasureService_1 = require("../services/TreasureService");
/**
 * Treasure auto-draw job - runs every 5 minutes
 * Draws a winner from current treasure participants and awards the item
 */
function initTreasureDraw() {
    // Run every 5 minutes
    setInterval(async () => {
        try {
            const result = await TreasureService_1.treasureService.autoDrawWinner();
            if (result) {
                console.log(`[Treasure] Winner drawn: ${result.winnerName} won ${result.item.name} (${result.totalParticipants} participants)`);
            }
        }
        catch (error) {
            console.error('[Treasure] Auto-draw error:', error);
        }
    }, 5 * 60 * 1000); // 5 minutes
    console.log('[Treasure] Auto-draw job started (every 5 minutes)');
}
//# sourceMappingURL=treasureDraw.js.map