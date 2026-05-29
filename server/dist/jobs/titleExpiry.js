"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.initTitleExpiryCheck = initTitleExpiryCheck;
const node_cron_1 = __importDefault(require("node-cron"));
const TitleService_1 = require("../services/TitleService");
/**
 * 称号到期检查 — 每6小时运行一次
 * 处理已过期称号的移除、通知；以及到期前3天提醒
 */
function initTitleExpiryCheck() {
    // 每6小时（在第7分钟启动，避免和整点任务冲突）
    node_cron_1.default.schedule('7 */6 * * *', async () => {
        console.log('[Cron] Running title expiry check...');
        try {
            const result = await TitleService_1.titleService.processAllExpiredTitles();
            if (result.removedCount > 0 || result.remindedCount > 0) {
                console.log(`[Cron] Title expiry: removed ${result.removedCount}, reminded ${result.remindedCount}`);
            }
        }
        catch (error) {
            console.error('[Cron] Title expiry check failed:', error);
        }
    });
    console.log('[Jobs] Title expiry check initialized (every 6 hours)');
}
//# sourceMappingURL=titleExpiry.js.map