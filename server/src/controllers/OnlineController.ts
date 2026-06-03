import { Request, Response, NextFunction } from 'express';
import { Character } from '../models';
import { getRedis } from '../config/redis';

export class OnlineController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const redis = getRedis();
      const userIds = await redis.smembers('online:users');

      if (userIds.length === 0) {
        return res.json({ code: 0, message: '成功', data: [] });
      }

      const characters = await Character.find(
        { userId: { $in: userIds } },
        'userId name realm realmLevel'
      ).lean();

      const onlinePlayers = characters.map(c => ({
        userId: c.userId,
        name: c.name,
        realm: c.realm,
        realmLevel: c.realmLevel,
      }));

      res.json({ code: 0, message: '成功', data: onlinePlayers });
    } catch (error) {
      next(error);
    }
  }
}

export const onlineController = new OnlineController();
