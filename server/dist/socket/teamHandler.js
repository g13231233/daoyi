"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.teamHandler = teamHandler;
const redis_1 = require("../config/redis");
const utils_1 = require("../utils");
const TeamService_1 = require("../services/TeamService");
const TeamBattleService_1 = require("../services/TeamBattleService");
const models_1 = require("../models");
const CHAT_HISTORY_KEY = 'chat:recruit';
function teamHandler(io, socket) {
    const user = socket.user;
    // Join team socket room (team data already created via HTTP)
    socket.on('team:create', async (data) => {
        try {
            socket.join(`team:${data.teamId}`);
        }
        catch (error) {
            socket.emit('error', { code: 8000, message: error.message });
        }
    });
    // Join team socket room (already joined via HTTP)
    socket.on('team:join', async (data) => {
        try {
            socket.join(`team:${data.teamId}`);
            // Don't notify if team is already fighting (battle rejoin)
            const team = await models_1.TeamRoom.findById(data.teamId).select('status').lean();
            if (team && team.status === 'recruiting') {
                io.to(`team:${data.teamId}`).emit('team:member_joined', {
                    teamId: data.teamId,
                    memberName: socket.characterName || user.username,
                });
            }
        }
        catch (error) {
            socket.emit('error', { code: 8000, message: error.message });
        }
    });
    // Leave team socket room (already left via HTTP)
    socket.on('team:leave', async (data) => {
        try {
            socket.leave(`team:${data.teamId}`);
            socket.emit('team:left');
        }
        catch (error) {
            socket.emit('error', { code: 8000, message: error.message });
        }
    });
    // Recruit (post recruitment to world chat)
    socket.on('team:recruit', async (data) => {
        try {
            const chatMessage = {
                channel: 'recruit',
                from: '系统',
                content: `【组队】${socket.characterName || user.username} 正在招募队友挑战 ${data.mapName}！(team:${data.teamId})`,
                time: new Date().toISOString(),
                isTeamRecruit: true,
                teamId: data.teamId,
            };
            // Store in Redis
            const redis = (0, redis_1.getRedis)();
            await redis.lpush(CHAT_HISTORY_KEY, JSON.stringify(chatMessage));
            await redis.ltrim(CHAT_HISTORY_KEY, 0, 99);
            await redis.expire(CHAT_HISTORY_KEY, 600);
            // Broadcast to all
            io.emit('chat:message', chatMessage);
        }
        catch (error) {
            socket.emit('error', { code: 8000, message: error.message });
        }
    });
    // Get current team info
    socket.on('team:info', async () => {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(user.userId))._id;
            const team = await TeamService_1.teamService.getCurrentTeam(characterId);
            // Recovery: if status is 'fighting' but no in-memory battle room exists,
            // the battle ended abnormally (server restart/crash). Reset to 'finished'.
            if (team && team.status === 'fighting') {
                const room = TeamBattleService_1.teamBattleService.getRoom(team.teamId);
                if (!room || room.finished) {
                    await models_1.TeamRoom.findByIdAndUpdate(team.teamId, { status: 'recruiting' });
                    socket.emit('team:info_result', { ...team, status: 'recruiting' });
                    return;
                }
            }
            socket.emit('team:info_result', team);
        }
        catch (error) {
            socket.emit('error', { code: 8000, message: error.message });
        }
    });
    // ===== Team Battle Events =====
    /**
     * Start team battle — leader starts the battle
     * Creates a TeamBattleRoom and begins tick-based combat
     */
    socket.on('team:startBattle', async (data) => {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(user.userId))._id;
            // If battle already in progress, just send current state to this socket
            const existingRoom = TeamBattleService_1.teamBattleService.getRoom(data.teamId);
            if (existingRoom && !existingRoom.finished) {
                io.to(`team:${data.teamId}`).emit('team:battleStarted', {
                    teamId: data.teamId,
                    mapId: existingRoom.mapId,
                    monsters: TeamBattleService_1.teamBattleService.serializeMonsters(existingRoom.monsters),
                    members: TeamBattleService_1.teamBattleService.serializeMembers(existingRoom.members),
                    battleInProgress: true,
                });
                return;
            }
            // Battle already finished — clean up and create a fresh room
            if (existingRoom && existingRoom.finished) {
                TeamBattleService_1.teamBattleService.cleanupRoom(data.teamId);
            }
            const battleData = await TeamBattleService_1.teamBattleService.createBattleRoom(data.teamId, characterId);
            io.to(`team:${data.teamId}`).emit('team:battleStarted', {
                teamId: data.teamId,
                ...battleData,
            });
        }
        catch (error) {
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
    socket.on('team:getBattleState', async (data) => {
        try {
            const room = TeamBattleService_1.teamBattleService.getRoom(data.teamId);
            if (room && !room.finished) {
                socket.emit('team:battleState', {
                    teamId: data.teamId,
                    mapId: room.mapId,
                    monsters: TeamBattleService_1.teamBattleService.serializeMonsters(room.monsters),
                    members: TeamBattleService_1.teamBattleService.serializeMembers(room.members),
                    battleActive: true,
                    finished: false,
                });
            }
            else if (room && room.finished) {
                socket.emit('team:battleState', {
                    finished: true,
                    battleActive: false,
                    battleResult: room.battleEndData || null,
                });
            }
            else {
                socket.emit('team:battleState', {
                    finished: true,
                    battleActive: false,
                });
            }
        }
        catch (error) {
            socket.emit('error', { code: 8000, message: error.message });
        }
    });
    /**
     * Use skill in team battle
     */
    socket.on('team:useSkill', async (data) => {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(user.userId))._id;
            // Need teamId — find from socket rooms
            const teamRoom = findTeamRoom(socket);
            if (!teamRoom) {
                socket.emit('error', { code: 8011, message: '不在战斗房间中' });
                return;
            }
            const success = TeamBattleService_1.teamBattleService.handleTeamSkill(teamRoom, characterId.toString(), data.skillIndex);
            if (!success) {
                socket.emit('error', { code: 8012, message: '技能释放失败' });
            }
        }
        catch (error) {
            socket.emit('error', { code: 8000, message: error.message });
        }
    });
    /**
     * Set monster target (leader only)
     */
    socket.on('team:setTarget', async (data) => {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(user.userId))._id;
            const teamRoom = findTeamRoom(socket);
            if (!teamRoom) {
                socket.emit('error', { code: 8011, message: '不在战斗房间中' });
                return;
            }
            const success = TeamBattleService_1.teamBattleService.setTargetMonster(teamRoom, characterId.toString(), data.monsterId);
            if (success) {
                socket.emit('team:targetSet', { monsterId: data.monsterId });
            }
        }
        catch (error) {
            socket.emit('error', { code: 8000, message: error.message });
        }
    });
    /**
     * Retreat from team battle — end battle as defeat
     */
    socket.on('team:retreat', async (data) => {
        try {
            const room = TeamBattleService_1.teamBattleService.getRoom(data.teamId);
            if (!room || room.finished) {
                socket.emit('team:left');
                return;
            }
            // End battle as defeat (full heal on defeat path)
            await TeamBattleService_1.teamBattleService.endTeamBattle(data.teamId, false);
        }
        catch (error) {
            socket.emit('error', { code: 8000, message: error.message });
        }
    });
    /**
     * Restart team battle after victory — leader triggers new battle for all members
     */
    socket.on('team:restartBattle', async (data) => {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(user.userId))._id;
            await TeamBattleService_1.teamBattleService.restartBattle(data.teamId, characterId);
        }
        catch (error) {
            socket.emit('error', { code: 8000, message: error.message });
        }
    });
}
/**
 * Helper: find which team room this socket is in
 */
function findTeamRoom(socket) {
    const rooms = Array.from(socket.rooms);
    for (const room of rooms) {
        if (room.startsWith('team:')) {
            return room.replace('team:', '');
        }
    }
    return null;
}
//# sourceMappingURL=teamHandler.js.map