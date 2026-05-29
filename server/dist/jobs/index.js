"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initJobs = initJobs;
const dailyReset_1 = require("./dailyReset");
const staminaRegen_1 = require("./staminaRegen");
const treasureDraw_1 = require("./treasureDraw");
const titleExpiry_1 = require("./titleExpiry");
const worldBoss_1 = require("./worldBoss");
function initJobs() {
    (0, dailyReset_1.initDailyReset)();
    (0, staminaRegen_1.initStaminaRegen)();
    (0, treasureDraw_1.initTreasureDraw)();
    (0, titleExpiry_1.initTitleExpiryCheck)();
    (0, worldBoss_1.initWorldBoss)();
    console.log('[Jobs] All scheduled tasks initialized');
}
//# sourceMappingURL=index.js.map