import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HTTPServer } from 'http';
import { verifyToken } from '../utils/jwt';
import { getRedis } from '../config/redis';
import { Character, User, TeamRoom } from '../models';
import { teamBattleService } from '../services/TeamBattleService';
import { chatHandler } from './chatHandler';
import { arenaHandler } from './arenaHandler';
import { teamHandler } from './teamHandler';
import { TITLE_CONFIG_MAP } from '../data/titles';

let io: SocketIOServer;

// In-memory user socket tracking, keyed by userId → socket[]
// Used for force-disconnecting old sessions on multi-device login
const userSocketMap = new Map<string, Socket[]>();

/**
 * Get all currently connected sockets for a user from in-memory map.
 */
function getUserSockets(userId: string): Socket[] {
  return userSocketMap.get(userId) || [];
}

/**
 * Register a socket for a user. If any existing socket has a lower tokenVersion,
 * emit force_logout and disconnect it (multi-device login detection).
 */
function registerUserSocket(userId: string, newSocket: Socket): void {
  const newTokenVersion = (newSocket as any).user?.tokenVersion ?? 0;
  const existing = userSocketMap.get(userId) || [];

  // Check for stale sessions (lower tokenVersion = old login)
  const remaining: Socket[] = [];
  for (const sock of existing) {
    if (sock.id === newSocket.id) {
      remaining.push(sock);
      continue;
    }
    const oldTokenVersion = (sock as any).user?.tokenVersion ?? 0;
    if (newTokenVersion > oldTokenVersion) {
      console.log(`[Socket] Force logout old socket ${sock.id} for user ${userId} (tokenVersion: ${oldTokenVersion} → ${newTokenVersion})`);
      // Emit force_logout and delay disconnect to ensure the event is flushed
      // before closing the transport, so the client receives it immediately
      sock.emit('force_logout', { message: '您的账号已在其他设备登录' });
      setTimeout(() => sock.disconnect(true), 500);
      // Don't add to remaining
    } else {
      remaining.push(sock);
    }
  }

  // Add new socket
  remaining.push(newSocket);
  userSocketMap.set(userId, remaining);
}

/**
 * Unregister a disconnected socket from the in-memory map.
 */
function unregisterUserSocket(userId: string, socketId: string): void {
  const existing = userSocketMap.get(userId);
  if (!existing) return;
  const remaining = existing.filter(s => s.id !== socketId);
  if (remaining.length === 0) {
    userSocketMap.delete(userId);
  } else {
    userSocketMap.set(userId, remaining);
  }
}

/**
 * Force-disconnect all sockets for a user whose tokenVersion is lower than the given one.
 * Called at login time to immediately kick old devices without waiting for the new device to connect.
 */
export function kickStaleUserSessions(userId: string, newTokenVersion: number): void {
  const existing = userSocketMap.get(userId);
  if (!existing || existing.length === 0) return;
  const remaining: Socket[] = [];
  for (const sock of existing) {
    const sockVersion = (sock as any).user?.tokenVersion ?? 0;
    if (sockVersion < newTokenVersion) {
      console.log(`[Socket] Kicking stale socket ${sock.id} for user ${userId} (tokenVersion ${sockVersion} < ${newTokenVersion})`);
      sock.emit('force_logout', { message: '您的账号已在其他设备登录' });
      setTimeout(() => sock.disconnect(true), 100);
    } else if (sockVersion === newTokenVersion) {
      remaining.push(sock);
    }
  }
  userSocketMap.set(userId, remaining);
}

export function initSocket(httpServer: HTTPServer) {
  // 服务端重启时清理 Redis 残留在线状态，避免旧 socket 数据未正确清理
  const redis = getRedis();
  redis.del('online:users').catch(() => {});
  // 扫描并清理所有 user socket 集，防止旧 socket ID 导致 SCARD 永不归零
  const cleanSocketSets = async () => {
    let cursor = '0';
    do {
      const [next, keys] = await redis.scan(cursor, 'MATCH', 'user:*:sockets', 'COUNT', 100);
      cursor = next;
      if (keys.length > 0) await redis.del(...keys);
    } while (cursor !== '0');
  };
  cleanSocketSets().catch(() => {});

  io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
      credentials: true,
    },
    pingInterval: 30000,
    pingTimeout: 10000,
  });

  // Auth middleware
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error('Authentication required'));
    }
    try {
      const decoded = verifyToken(token);

      // Verify tokenVersion for single-device login enforcement
      if (decoded.tokenVersion !== undefined) {
        const user = await User.findById(decoded.userId).select('tokenVersion isBanned');
        if (!user) return next(new Error('用户不存在'));
        if (user.isBanned) return next(new Error('账号已被封禁'));
        if ((user.tokenVersion ?? 0) !== decoded.tokenVersion) {
          return next(new Error('账号已在其他设备登录'));
        }
      }

      (socket as any).user = decoded;
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', async (socket) => {
    const user = (socket as any).user;
    console.log(`[Socket] User connected: ${user.username}`);

    // Register with in-memory tracker — kicks stale sessions if tokenVersion increased
    registerUserSocket(user.userId, socket);

    // Initialize handlers FIRST so they're ready for any incoming events
    chatHandler(io, socket);
    arenaHandler(io, socket);
    teamHandler(io, socket);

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

    // Track online users in Redis
    const redis = getRedis();
    await redis.sadd('online:users', user.userId);
    await redis.sadd(`user:${user.userId}:sockets`, socket.id);

    // Broadcast updated online count
    const count = await redis.scard('online:users');
    io.emit('online:count', count);

    // Handle disconnect
    socket.on('disconnect', async () => {
      console.log(`[Socket] User disconnected: ${user.username}`);
      // Remove from in-memory tracker
      unregisterUserSocket(user.userId, socket.id);
      try {
        await redis.srem(`user:${user.userId}:sockets`, socket.id);
        const remainingSockets = await redis.scard(`user:${user.userId}:sockets`);
        if (remainingSockets === 0) {
          await redis.srem('online:users', user.userId);

          // 全部连接断开时自动清理队伍
          try {
            const characterId = (socket as any).characterId;
            if (characterId) {
              const team = await TeamRoom.findOne({
                members: characterId,
                status: { $ne: 'finished' },
              });
              if (team) {
                const teamId = team._id.toString();
                if (team.status === 'fighting') {
                  console.log(`[Socket] 战斗中掉线，结束队伍战斗 ${teamId}（${user.username}）`);
                  await teamBattleService.endTeamBattle(teamId, false);
                } else if (team.leaderId.toString() === characterId) {
                  console.log(`[Socket] 队长离线，解散队伍 ${teamId}（${user.username}）`);
                  team.status = 'finished';
                  team.members = [];
                  await team.save();
                  io.to(`team:${teamId}`).emit('team:disbanded', {
                    teamId,
                    message: '队长已离线，队伍已解散',
                  });
                } else {
                  console.log(`[Socket] 队员离线，退出队伍 ${teamId}（${user.username}）`);
                  team.members = team.members.filter(
                    (m: any) => m.toString() !== characterId
                  );
                  await team.save();
                  io.to(`team:${teamId}`).emit('team:member_left', {
                    teamId,
                    characterId,
                    memberCount: team.members.length,
                    message: '队员已离线',
                  });
                }
              }
            }
          } catch (e) {
            console.error(`[Socket] 队伍清理失败（${user.username}）:`, e);
          }
        }
        const newCount = await redis.scard('online:users');
        io.emit('online:count', newCount);
      } catch (err) {
        console.error(`[Socket] Disconnect cleanup failed for ${user.username}:`, err);
        // 即使 Redis 操作失败，也尝试直接从在线集合移除，防止僵尸记录
        try { await redis.srem('online:users', user.userId); } catch {}
      }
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
