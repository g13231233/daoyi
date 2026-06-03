"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initJobs = initJobs;
const dailyReset_1 = require("./dailyReset");
const titleExpiry_1 = require("./titleExpiry");
const monthlyCardExpiry_1 = require("./monthlyCardExpiry");
const autoBreakthrough_1 = require("./autoBreakthrough");
const arenaCheck_1 = require("./arenaCheck");
function initJobs() {
    (0, dailyReset_1.initDailyReset)();
    // initStaminaRegen(); — 体力不自然恢复，只靠每日重置和体力丹
    (0, titleExpiry_1.initTitleExpiryCheck)();
    (0, monthlyCardExpiry_1.initMonthlyCardExpiry)();
    (0, autoBreakthrough_1.initAutoBreakthrough)();
    (0, arenaCheck_1.initArenaCheck)();
    console.log('[Jobs] All scheduled tasks initialized');
}
//# sourceMappingURL=index.js.map