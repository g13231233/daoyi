"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initSocket = initSocket;
exports.getIO = getIO;
const socket_io_1 = require("socket.io");
const jwt_1 = require("../utils/jwt");
const redis_1 = require("../config/redis");
const models_1 = require("../models");
const chatHandler_1 = require("./chatHandler");
const arenaHandler_1 = require("./arenaHandler");
const teamHandler_1 = require("./teamHandler");
const titles_1 = require("../data/titles");
let io;
function initSocket(httpServer) {
    // 服务端重启时清理 Redis 残留在线状态，避免旧 socket 数据未正确清理
    const redis = (0, redis_1.getRedis)();
    redis.del('online:users').catch(() => { });
    // 扫描并清理所有 user socket 集，防止旧 socket ID 导致 SCARD 永不归零
    const cleanSocketSets = async () => {
        let cursor = '0';
        do {
            const [next, keys] = await redis.scan(cursor, 'MATCH', 'user:*:sockets', 'COUNT', 100);
            cursor = next;
            if (keys.length > 0)
                await redis.del(...keys);
        } while (cursor !== '0');
    };
    cleanSocketSets().catch(() => { });
    io = new socket_io_1.Server(httpServer, {
        cors: {
            origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
            credentials: true,
        },
        pingInterval: 30000,
        pingTimeout: 10000,
    });
    // Auth middleware
    io.use((socket, next) => {
        const token = socket.handshake.auth?.token;
        if (!token) {
            return next(new Error('Authentication required'));
        }
        try {
            const decoded = (0, jwt_1.verifyToken)(token);
            socket.user = decoded;
            next();
        }
        catch (err) {
            next(new Error('Invalid token'));
        }
    });
    io.on('connection', async (socket) => {
        const user = socket.user;
        console.log(`[Socket] User connected: ${user.username}`);
        // Initialize handlers FIRST so they're ready for any incoming events
        (0, chatHandler_1.chatHandler)(io, socket);
        (0, arenaHandler_1.arenaHandler)(io, socket);
        (0, teamHandler_1.teamHandler)(io, socket);
        // Then do async DB lookups
        try {
            const character = await models_1.Character.findOne({ userId: user.userId }).select('_id name activeTitle');
            if (character) {
                socket.characterId = character._id.toString();
                socket.characterName = character.name;
                socket.activeTitle = character.activeTitle;
                socket.activeTitleName = character.activeTitle ? (titles_1.TITLE_CONFIG_MAP[character.activeTitle]?.name || character.activeTitle) : null;
            }
            else {
                socket.characterId = null;
                socket.characterName = user.username;
                socket.activeTitle = null;
                socket.activeTitleName = null;
            }
        }
        catch {
            socket.characterId = null;
            socket.characterName = user.username;
        }
        // Track online users in Redis (supports multiple sockets per user)
        const redis = (0, redis_1.getRedis)();
        await redis.sadd('online:users', user.userId);
        await redis.sadd(`user:${user.userId}:sockets`, socket.id);
        // Broadcast updated online count
        const count = await redis.scard('online:users');
        io.emit('online:count', count);
        // Handle disconnect
        socket.on('disconnect', async () => {
            console.log(`[Socket] User disconnected: ${user.username}`);
            try {
                await redis.srem(`user:${user.userId}:sockets`, socket.id);
                const remainingSockets = await redis.scard(`user:${user.userId}:sockets`);
                if (remainingSockets === 0) {
                    await redis.srem('online:users', user.userId);
                }
                const newCount = await redis.scard('online:users');
                io.emit('online:count', newCount);
            }
            catch (err) {
                console.error(`[Socket] Disconnect cleanup failed for ${user.username}:`, err);
                // 即使 Redis 操作失败，也尝试直接从在线集合移除，防止僵尸记录
                try {
                    await redis.srem('online:users', user.userId);
                }
                catch { }
            }
        });
        // Heartbeat
        socket.on('ping', () => {
            socket.emit('pong');
        });
    });
    return io;
}
function getIO() {
    if (!io)
        throw new Error('Socket.IO not initialized');
    return io;
}
//# sourceMappingURL=index.js.map