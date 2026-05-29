import { httpServer } from './app';
import { config } from './config';
import { connectDatabase } from './config/database';
import { getRedis } from './config/redis';
import { initJobs } from './jobs';
import { arenaService } from './services';
import { TeamRoom, Character } from './models';

async function main() {
  try {
    // Connect to database
    await connectDatabase();
    console.log(`[Server] MongoDB connected: ${config.mongodbUri}`);

    // Reset orphaned teams stuck in 'fighting' status from last server shutdown
    const stuckTeams = await TeamRoom.updateMany(
      { status: 'fighting' },
      { $set: { status: 'recruiting' } }
    );
    if (stuckTeams.modifiedCount > 0) {
      console.log(`[Server] Reset ${stuckTeams.modifiedCount} team(s) stuck in fighting status from previous session`);
    }

    // Reset characters stuck in adventuring from last server shutdown (timers were lost)
    const stuckAdventurers = await Character.updateMany(
      { isAdventuring: true },
      { $set: { isAdventuring: false, adventureStartedAt: null, adventureItems: [], adventureLog: [] } }
    );
    if (stuckAdventurers.modifiedCount > 0) {
      console.log(`[Server] Reset ${stuckAdventurers.modifiedCount} character(s) stuck in adventuring from previous session`);
    }

    // Migrate existing characters' maxStamina from 100 → 1000
    const migrateResult = await Character.updateMany(
      { maxStamina: { $lt: 1000 } },
      { $set: { maxStamina: 1000 } }
    );
    if (migrateResult.modifiedCount > 0) {
      console.log(`[Server] Migrated ${migrateResult.modifiedCount} character(s) maxStamina from 100 to 1000`);
    }

    // Initialize arena ranking slots
    await arenaService.initSlots();

    // Initialize cron jobs
    initJobs();

    // Start HTTP server
    httpServer.listen(config.port, () => {
      console.log(`[Server] Running on port ${config.port}`);
      console.log(`[Server] Environment: ${config.nodeEnv}`);
      console.log(`[Server] CORS origin: ${config.corsOrigin}`);
    });
  } catch (error) {
    console.error('[Server] Failed to start:', error);
    process.exit(1);
  }
}

main();

/**
 * Graceful shutdown
 */
function shutdown(signal: string) {
  console.log(`[Server] Received ${signal}, shutting down gracefully...`);
  httpServer.close(async () => {
    try {
      const redis = getRedis();
      redis.disconnect();
    } catch {}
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
