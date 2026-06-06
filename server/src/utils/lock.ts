import { getRedis } from '../config/redis';
import { AppError } from '../middleware/errorHandler';

/**
 * 分布式锁工具
 * 使用 Redis SET NX + Lua 脚本实现，确保竞态条件下操作互斥。
 * @param key 锁的唯一标识（如 `breakthrough:${characterId}`）
 * @param ttl 锁自动释放时间（毫秒），默认 3000ms
 * @param fn 需要互斥执行的回调
 */
export async function withLock<T>(key: string, fn: () => Promise<T>, ttl: number = 3000): Promise<T> {
  const redis = getRedis();
  const lockKey = `lock:${key}`;
  const lockValue = `${Date.now()}_${Math.random().toString(36).slice(2)}`;

  const acquired: string | null = await (redis as any).set(lockKey, lockValue, 'PX', ttl, 'NX');
  if (!acquired) {
    throw new AppError(1005, '操作过于频繁，请稍后重试');
  }

  try {
    return await fn();
  } finally {
    // Lua 脚本：仅当锁的值匹配时才释放（防止误删他人的锁）
    const script = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;
    try {
      await redis.eval(script, 1, lockKey, lockValue);
    } catch {
      // 锁释放失败不影响主流程
    }
  }
}
