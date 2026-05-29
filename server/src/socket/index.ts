import { Server as SocketIOServer } from 'socket.io';
import { Server as HTTPServer } from 'http';
import { verifyToken } from '../utils/jwt';
import { getRedis } from '../config/redis';
import { Character } from '../models';
import { chatHandler } from './chatHandler';
import { arenaHandler } from './arenaHandler';
import { teamHandler } from './teamHandler';
import { worldBossHandler } from './worldBossHandler';
import { TITLE_CONFIG_MAP } from '../data/titles';

let io: SocketIOServer;

export function initSocket(httpServer: HTTPServer) {
  io = new SocketIOServer(httpServer, {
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
      const decoded = verifyToken(token);
      (socket as any).user = decoded;
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', async (socket) => {
    const user = (socket as any).user;
    console.log(`[Socket] User connected: ${user.username}`);

    // Initialize handlers FIRST so they're ready for any incoming events
    chatHandler(io, socket);
    arenaHandler(io, socket);
    teamHandler(io, socket);
    worldBossHandler(io, socket);

    // Then do async DB lookups
    try {
      const character = await Character.findOne({ userId: user.userId }).select('_id name activeTitle');
      if (character) {
        (socket as any).characterId = character._id.toString();
        (socket as any).characterName = character.name;
        (socket as any).activeTitle = character.activeTitle;
        (socket as any).activeTitleName = character.activeTitle ? (TITLE_CONFIG_MAP[character.activeTitle]?.name || character.activeTitle) : null;
      } else {
        (socket as any).characterId = null;
        (socket as any).characterName = user.username;
        (socket as any).activeTitle = null;
        (socket as any).activeTitleName = null;
      }
    } catch {
      (socket as any).characterId = null;
      (socket as any).characterName = user.username;
    }

    // Track online users in Redis (supports multiple sockets per user)
    const redis = getRedis();
    await redis.sadd('online:users', user.userId);
    await redis.sadd(`user:${user.userId}:sockets`, socket.id);

    // Broadcast updated online count
    const count = await redis.scard('online:users');
    io.emit('online:count', count);

    // Handle disconnect
    socket.on('disconnect', async () => {
      console.log(`[Socket] User disconnected: ${user.username}`);
      await redis.srem('online:users', user.userId);
      await redis.srem(`user:${user.userId}:sockets`, socket.id);
      const newCount = await redis.scard('online:users');
      io.emit('online:count', newCount);
    });

    // Heartbeat
    socket.on('ping', () => {
      socket.emit('pong');
    });
  });

  return io;
}

export function getIO(): SocketIOServer {
  if (!io) throw new Error('Socket.IO not initialized');
  return io;
}
