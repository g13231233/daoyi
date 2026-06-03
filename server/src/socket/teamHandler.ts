import { Server as SocketIOServer, Socket } from 'socket.io';
import { getRedis } from '../config/redis';
import { requireCharacter } from '../utils';
import { teamService } from '../services/TeamService';
import { teamBattleService } from '../services/TeamBattleService';
import { TeamRoom } from '../models';

const CHAT_HISTORY_KEY = 'chat:recruit';

export function teamHandler(io: SocketIOServer, socket: Socket) {
  const user = (socket as any).user;

  // Join team socket room (team data already created via HTTP)
  socket.on('team:create', async (data: { teamId: string }) => {
    try {
      socket.join(`team:${data.teamId}`);
    } catch (error: any) {
      socket.emit('error', { code: 8000, message: error.message });
    }
  });

  // Join team socket room (already joined via HTTP)
  socket.on('team:join', async (data: { teamId: string }) => {
    try {
      socket.join(`team:${data.teamId}`);

      // Don't notify if team is already fighting (battle rejoin)
      const team = await TeamRoom.findById(data.teamId).select('status').lean();
      if (team && team.status === 'recruiting') {
        io.to(`team:${data.teamId}`).emit('team:member_joined', {
          teamId: data.teamId,
          memberName: (socket as any).characterName || user.username,
        });
      }
    } catch (error: any) {
      socket.emit('error', { code: 8000, message: error.message });
    }
  });

  // Leave team socket room (already left via HTTP)
  socket.on('team:leave', async (data: { teamId: string }) => {
    try {
      socket.leave(`team:${data.teamId}`);
      socket.emit('team:left');
    } catch (error: any) {
      socket.emit('error', { code: 8000, message: error.message });
    }
  });

  // Recruit (post recruitment to world chat)
  socket.on('team:recruit', async (data: { teamId: string; mapName: string }) => {
    try {
      const chatMessage = {
        channel: 'recruit',
        from: '系统',
        content: `【组队】${(socket as any).characterName || user.username} 正在招募队友挑战 ${data.mapName}！(team:${data.teamId})`,
        time: new Date().toISOString(),
        isTeamRecruit: true,
        teamId: data.teamId,
      };

      // Broadcast first (critical path, no await)
      io.emit('chat:message', chatMessage);

      // Then persist to Redis (non-critical, best-effort)
      try {
        const redis = getRedis();
        await redis.lpush(CHAT_HISTORY_KEY, JSON.stringify(chatMessage));
        await redis.ltrim(CHAT_HISTORY_KEY, 0, 99);
        await redis.expire(CHAT_HISTORY_KEY, 600);
      } catch (redisError) {
        console.error('[Team] Failed to persist recruit message to Redis:', redisError);
      }
    } catch (error: any) {
      socket.emit('error', { code: 8000, message: error.message });
    }
  });

  // Get current team info
  socket.on('team:info', async () => {
    try {
      const characterId = (await requireCharacter(user.userId))._id;
      const team = await teamService.getCurrentTeam(characterId);

      // Recovery: if status is 'fighting' but no in-memory battle room exists,
      // the battle ended abnormally (server restart/crash). Reset to 'finished'.
      if (team && team.status === 'fighting') {
        const room = teamBattleService.getRoom(team.teamId);
        if (!room || room.finished) {
          await TeamRoom.findByIdAndUpdate(team.teamId, { status: 'recruiting' });
          socket.emit('team:info_result', { ...team, status: 'recruiting' });
          return;
        }
      }

      socket.emit('team:info_result', team);
    } catch (error: any) {
      socket.emit('error', { code: 8000, message: error.message });
    }
  });

  // ===== Team Battle Events =====

  /**
   * Start team battle — leader starts the battle
   * Creates a TeamBattleRoom and begins tick-based combat
   */
  socket.on('team:startBattle', async (data: { teamId: string }) => {
    try {
      const characterId = (await requireCharacter(user.userId))._id;
      // If battle already in progress, just send current state to this socket
      const existingRoom = teamBattleService.getRoom(data.teamId);
      if (existingRoom && !existingRoom.finished) {
        io.to(`team:${data.teamId}`).emit('team:battleStarted', {
          teamId: data.teamId,
          mapId: existingRoom.mapId,
          monsters: teamBattleService.serializeMonsters(existingRoom.monsters),
          members: teamBattleService.serializeMembers(existingRoom.members),
          battleInProgress: true,
        });
        return;
      }
      // Battle already finished — clean up and create a fresh room
      if (existingRoom && existingRoom.finished) {
        teamBattleService.cleanupRoom(data.teamId);
      }

      const battleData = await teamBattleService.createBattleRoom(data.teamId, characterId);
      io.to(`team:${data.teamId}`).emit('team:battleStarted', {
        teamId: data.teamId,
        ...battleData,
      });
    } catch (error: any) {
      // Silently ignore if battle already over — team:getBattleState handles this
      if (error.message?.includes('战斗已开始') || error.message?.includes('已开始战斗')) {
        return;
      }
      socket.emit('error', { code: 8010, message: error.message });
    }
  });

  /**
   * Get current battle state — any member can call this to re-sync after navigation
   */
  socket.on('team:getBattleState', async (data: { teamId: string }) => {
    try {
      const room = teamBattleService.getRoom(data.teamId);
      if (room && !room.finished) {
        socket.emit('team:battleState', {
          teamId: data.teamId,
          mapId: room.mapId,
          monsters: teamBattleService.serializeMonsters(room.monsters),
          members: teamBattleService.serializeMembers(room.members),
          battleActive: true,
          finished: false,
        });
      } else if (room && room.finished) {
        socket.emit('team:battleState', {
          finished: true,
          battleActive: false,
          battleResult: room.battleEndData || null,
        });
      } else {
        socket.emit('team:battleState', {
          finished: true,
          battleActive: false,
        });
      }
    } catch (error: any) {
      socket.emit('error', { code: 8000, message: error.message });
    }
  });

  /**
   * Use skill in team battle
   */
  socket.on('team:useSkill', async (data: { skillIndex: number }) => {
    try {
      const characterId = (await requireCharacter(user.userId))._id;
      // Need teamId — find from socket rooms
      const teamRoom = findTeamRoom(socket);
      if (!teamRoom) {
        socket.emit('error', { code: 8011, message: '不在战斗房间中' });
        return;
      }
      const success = teamBattleService.handleTeamSkill(teamRoom, characterId.toString(), data.skillIndex);
      if (!success) {
        socket.emit('error', { code: 8012, message: '技能释放失败' });
      }
    } catch (error: any) {
      socket.emit('error', { code: 8000, message: error.message });
    }
  });

  /**
   * Set monster target (leader only)
   */
  socket.on('team:setTarget', async (data: { monsterId: number }) => {
    try {
      const characterId = (await requireCharacter(user.userId))._id;
      const teamRoom = findTeamRoom(socket);
      if (!teamRoom) {
        socket.emit('error', { code: 8011, message: '不在战斗房间中' });
        return;
      }
      const success = teamBattleService.setTargetMonster(teamRoom, characterId.toString(), data.monsterId);
      if (success) {
        socket.emit('team:targetSet', { monsterId: data.monsterId });
      }
    } catch (error: any) {
      socket.emit('error', { code: 8000, message: error.message });
    }
  });

  /**
   * Retreat from team battle — end battle as defeat
   */
  socket.on('team:retreat', async (data: { teamId: string }) => {
    try {
      const room = teamBattleService.getRoom(data.teamId);
      if (!room || room.finished) {
        socket.emit('team:left');
        return;
      }
      // End battle as defeat (full heal on defeat path)
      await teamBattleService.endTeamBattle(data.teamId, false);
    } catch (error: any) {
      socket.emit('error', { code: 8000, message: error.message });
    }
  });

  /**
   * Restart team battle after victory — leader triggers new battle for all members
   */
  socket.on('team:restartBattle', async (data: { teamId: string }) => {
    try {
      const characterId = (await requireCharacter(user.userId))._id;
      await teamBattleService.restartBattle(data.teamId, characterId);
    } catch (error: any) {
      socket.emit('error', { code: 8000, message: error.message });
    }
  });
}

/**
 * Helper: find which team room this socket is in
 */
function findTeamRoom(socket: Socket): string | null {
  const rooms = Array.from(socket.rooms);
  for (const room of rooms) {
    if (room.startsWith('team:')) {
      return room.replace('team:', '');
    }
  }
  return null;
}
