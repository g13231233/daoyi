"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("./app");
const config_1 = require("./config");
const database_1 = require("./config/database");
const redis_1 = require("./config/redis");
const jobs_1 = require("./jobs");
const services_1 = require("./services");
const models_1 = require("./models");
async function main() {
    try {
        // Connect to database
        await (0, database_1.connectDatabase)();
        console.log(`[Server] MongoDB connected: ${config_1.config.mongodbUri}`);
        // Warn if JWT_SECRET is using default value in production
        if (!process.env.JWT_SECRET) {
            if (config_1.config.nodeEnv === 'production') {
                console.warn('[Server] WARNING: JWT_SECRET not set! Using insecure default. Set JWT_SECRET environment variable.');
            }
            else {
                console.log('[Server] Using default JWT_SECRET for development. Set JWT_SECRET for production.');
            }
        }
        // Reset orphaned teams stuck in 'fighting' status from last server shutdown
        const stuckTeams = await models_1.TeamRoom.updateMany({ status: 'fighting' }, { $set: { status: 'recruiting' } });
        if (stuckTeams.modifiedCount > 0) {
            console.log(`[Server] Reset ${stuckTeams.modifiedCount} team(s) stuck in fighting status from previous session`);
        }
        // Reset characters stuck in adventuring from last server shutdown (timers were lost)
        const stuckAdventurers = await models_1.Character.updateMany({ isAdventuring: true }, { $set: { isAdventuring: false, adventureStartedAt: null, adventureItems: [], adventureLog: [] } });
        if (stuckAdventurers.modifiedCount > 0) {
            console.log(`[Server] Reset ${stuckAdventurers.modifiedCount} character(s) stuck in adventuring from previous session`);
        }
        // Migrate existing characters' maxStamina from 1000 → 200
        const migrateResult = await models_1.Character.updateMany({ maxStamina: { $gt: 200 } }, { $set: { maxStamina: 200, stamina: 200 } });
        if (migrateResult.modifiedCount > 0) {
            console.log(`[Server] Migrated ${migrateResult.modifiedCount} character(s) maxStamina from old value to 200`);
        }
        // Migrate old monthly card holders to new card system
        const cardMigrate = await models_1.Character.updateMany({ monthlyCardExpiresAt: { $ne: null }, cardType: 'none' }, { $set: { cardType: 'monthly' } });
        if (cardMigrate.modifiedCount > 0) {
            console.log(`[Server] Migrated ${cardMigrate.modifiedCount} character(s) to new card system`);
        }
        // Initialize arena ranking slots
        await services_1.arenaService.initSlots();
        // Initialize cron jobs
        (0, jobs_1.initJobs)();
        // Start HTTP server
        app_1.httpServer.listen(config_1.config.port, () => {
            console.log(`[Server] Running on port ${config_1.config.port}`);
            console.log(`[Server] Environment: ${config_1.config.nodeEnv}`);
            console.log(`[Server] CORS origin: ${config_1.config.corsOrigin}`);
        });
    }
    catch (error) {
        console.error('[Server] Failed to start:', error);
        process.exit(1);
    }
}
main();
/**
 * Graceful shutdown
 */
function shutdown(signal) {
    console.log(`[Server] Received ${signal}, shutting down gracefully...`);
    app_1.httpServer.close(async () => {
        try {
            const redis = (0, redis_1.getRedis)();
            redis.disconnect();
        }
        catch { }
        console.log('[Server] Closed.');
        process.exit(0);
    });
    // Force exit after 10s regardless
    setTimeout(() => {
        console.error('[Server] Forced shutdown after timeout');
        process.exit(1);
    }, 10000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
//# sourceMappingURL=index.js.map