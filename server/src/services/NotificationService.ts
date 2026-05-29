import mongoose from 'mongoose';
import { getRedis } from '../config/redis';
import { getIO } from '../socket';
import { Character, Mail } from '../models';

export class NotificationService {
  /**
   * Send a real-time notification to a character via Socket.IO
   */
  async sendNotification(characterId: string, data: {
    type: string;
    title: string;
    message: string;
    data?: any;
  }) {
    const character = await Character.findById(characterId).select('userId');
    if (!character) return;

    const redis = getRedis();
    const socketIds = await redis.smembers(`user:${character.userId.toString()}:sockets`);

    if (socketIds.length > 0) {
      const io = getIO();
      for (const sid of socketIds) {
        io.to(sid).emit('notification:update', data);
      }
    }
  }

  async pushMailNotification(characterId: mongoose.Types.ObjectId) {
    const unreadCount = await Mail.countDocuments({
      characterId,
      isRead: false,
      expiredAt: { $gt: new Date() },
    });

    const character = await Character.findById(characterId).select('userId');
    if (!character) return;

    const userId = character.userId.toString();
    const redis = getRedis();
    const socketIds = await redis.smembers(`user:${userId}:sockets`);

    if (socketIds.length > 0) {
      const io = getIO();
      for (const sid of socketIds) {
        io.to(sid).emit('notification:update', {
          type: 'mail',
          count: unreadCount,
        });
      }
    }
  }
}

export const notificationService = new NotificationService();
