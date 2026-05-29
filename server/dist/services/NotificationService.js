"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notificationService = exports.NotificationService = void 0;
const redis_1 = require("../config/redis");
const socket_1 = require("../socket");
const models_1 = require("../models");
class NotificationService {
    /**
     * Send a real-time notification to a character via Socket.IO
     */
    async sendNotification(characterId, data) {
        const character = await models_1.Character.findById(characterId).select('userId');
        if (!character)
            return;
        const redis = (0, redis_1.getRedis)();
        const socketIds = await redis.smembers(`user:${character.userId.toString()}:sockets`);
        if (socketIds.length > 0) {
            const io = (0, socket_1.getIO)();
            for (const sid of socketIds) {
                io.to(sid).emit('notification:update', data);
            }
        }
    }
    async pushMailNotification(characterId) {
        const unreadCount = await models_1.Mail.countDocuments({
            characterId,
            isRead: false,
            expiredAt: { $gt: new Date() },
        });
        const character = await models_1.Character.findById(characterId).select('userId');
        if (!character)
            return;
        const userId = character.userId.toString();
        const redis = (0, redis_1.getRedis)();
        const socketIds = await redis.smembers(`user:${userId}:sockets`);
        if (socketIds.length > 0) {
            const io = (0, socket_1.getIO)();
            for (const sid of socketIds) {
                io.to(sid).emit('notification:update', {
                    type: 'mail',
                    count: unreadCount,
                });
            }
        }
    }
}
exports.NotificationService = NotificationService;
exports.notificationService = new NotificationService();
//# sourceMappingURL=NotificationService.js.map