"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.initDailyReset = initDailyReset;
const node_cron_1 = __importDefault(require("node-cron"));
const models_1 = require("../models");
const TitleService_1 = require("../services/TitleService");
/**
 * Daily reset job - runs at 6:00 AM every day
 * Resets: stamina, daily limits, free draws
 * Also checks: sect level ranking titles
 */
function initDailyReset() {
    node_cron_1.default.schedule('0 6 * * *', async () => {
        console.log('[Cron] Running daily reset...');
        try {
            // Reset stamina to max for all characters
            // NOTE: isCultivating is preserved so players aren't interrupted
            await models_1.Character.updateMany({}, [{
                    $set: {
                        stamina: '$maxStamina',
                        staminaPillUsed: 0,
                    },
                }]);
            // Delete old daily records (keep last 7 days for analytics)
            const sevenDaysAgo = new Date();
            sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
            await models_1.DailyRecord.deleteMany({
                createdAt: { $lt: sevenDaysAgo },
            });
            // Check sect level ranking titles (top 3)
            const titleResult = await TitleService_1.titleService.checkSectLevelTitles();
            console.log('[Cron] Sect level titles checked:', titleResult);
            console.log('[Cron] Daily reset completed');
        }
        catch (error) {
            console.error('[Cron] Daily reset failed:', error);
        }
    });
    console.log('[Cron] Daily reset scheduled for 06:00');
}
//# sourceMappingURL=dailyReset.js.map