import Redis from 'ioredis';
import { config } from './index';

let redis: Redis | null = null;

export function getRedis(): Redis {
  if (!redis) {
    redis = new Redis(config.redisUrl, {
      maxRetriesPerRequest: 3,
      retryStrategy(times) {
        if (times > 3) {
          console.error('[Redis] Max retries reached');
          return null;
        }
        return Math.min(times * 200, 2000);
      },
    });

    redis.on('connect', () => console.log('[Redis] Connected'));
    redis.on('error', (err) => {
      console.error('[Redis] Error:', err.message);
      // If connection is broken, set redis to null so getRedis() retries fresh
      if (redis && redis.status === 'end') {
        redis = null;
      }
    });
    redis.on('end', () => {
      console.log('[Redis] Connection closed');
      redis = null;
    });
  }
  return redis;
}

export async function closeRedis(): Promise<void> {
  if (redis) {
    await redis.quit();
    redis = null;
  }
}
