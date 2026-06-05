import mongoose from 'mongoose';
import { config } from './config';
import { httpServer } from './app';
import { connectDatabase } from './config/database';
import { getRedis } from './config/redis';
import { initJobs } from './jobs';
import { arenaService } from './services';
import { TeamRoom, Character } from './models';
import { getIO } from './socket';

async function main() {
  try {
    // Connect to database
    await connectDatabase();
    console.log('[Server] MongoDB connected.');

    // Warn if JWT_SECRET is using default value in production
    if (!process.env.JWT_SECRET) {
      if (config.nodeEnv === 'production') {
        console.warn('[Server] WARNING: JWT_SECRET not set! Using insecure default. Set JWT_SECRET environment variable.');
      } else {
        console.log('[Server] Using default JWT_SECRET for development. Set JWT_SECRET for production.');
      }
    }

    // Reset orphaned teams stuck in 'fighting' status from last server shutdown
    const stuckTeams = await TeamRoom.updateMany(
      { status: 'fighting' },
      { $set: { status: 'recruiting' } }
    );
    if (stuckTeams.modifiedCount > 0) {
      console.log(`[Server] Reset ${stuckTeams.modifiedCount} team(s) stuck in fighting status from previous session`);
    }


    // Migrate existing characters' maxStamina from 1000 → 200
    const migrateResult = await Character.updateMany(
      { maxStamina: { $gt: 200 } },
      { $set: { maxStamina: 200, stamina: 200 } }
    );
    if (migrateResult.modifiedCount > 0) {
      console.log(`[Server] Migrated ${migrateResult.modifiedCount} character(s) maxStamina from old value to 200`);
    }

    // Migrate old monthly card holders to new card system
    const cardMigrate = await Character.updateMany(
      { monthlyCardExpiresAt: { $ne: null }, cardType: 'none' },
      { $set: { cardType: 'monthly' } }
    );
    if (cardMigrate.modifiedCount > 0) {
      console.log(`[Server] Migrated ${cardMigrate.modifiedCount} character(s) to new card system`);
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

  // Force exit after 10s regardless
  const forceExit = setTimeout(() => {
    console.error('[Server] Forced shutdown after timeout');
    process.exit(1);
  }, 10000).unref();

  // 1. Close Socket.IO first (disconnects all clients, freeing HTTP connections)
  try {
    const io = getIO();
    io.close(() => {
      console.log('[Server] Socket.IO closed.');
      // 2. Then close HTTP server
      httpServer.close(async () => {
        try {
          // 3. Disconnect MongoDB
          await mongoose.disconnect();
          console.log('[Server] MongoDB disconnected.');
        } catch {}

        try {
          const redis = getRedis();
          redis.disconnect();
          console.log('[Server] Redis disconnected.');
        } catch {}

        clearTimeout(forceExit);
        console.log('[Server] Closed.');
        process.exit(0);
      });
    });
  } catch {
    // Socket.IO not initialized — close HTTP directly
    httpServer.close(async () => {
      try {
        await mongoose.disconnect();
      } catch {}
      try {
        getRedis().disconnect();
      } catch {}
      clearTimeout(forceExit);
      process.exit(0);
    });
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Global error handlers — prevent silent process death
process.on('unhandledRejection', (reason, promise) => {
  console.error('[FATAL] Unhandled Rejection at:', promise, 'reason:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[FATAL] Uncaught Exception:', err);
  process.exit(1); // 未捕获异常后进程状态不可靠，必须退出
});
