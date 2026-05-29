"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initWorldBoss = initWorldBoss;
const WorldBossService_1 = require("../services/WorldBossService");
function initWorldBoss() {
    // Initialize the world boss schedule
    // The service handles all timing internally
    WorldBossService_1.worldBossService.initScheduler();
    console.log('[WorldBoss] Scheduler initialized');
}
//# sourceMappingURL=worldBoss.js.map