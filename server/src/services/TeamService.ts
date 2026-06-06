import mongoose from 'mongoose';
import { TeamRoom, Character, MapProgress } from '../models';
import { AppError } from '../middleware';
import { MAP_CONFIG, MONSTER_CONFIG } from '../types/game';
import { attributeService } from './AttributeService';
import { dropService } from './DropService';
import { characterService } from './CharacterService';
import { getIO } from '../socket';

export class TeamService {
  /**
   * Create a team for a map
   */
  async createTeam(characterId: mongoose.Types.ObjectId, mapId: number) {
    // Check not already in a team
    const existingTeam = await TeamRoom.findOne({
      members: characterId,
      status: { $ne: 'finished' },
    });
    if (existingTeam) throw new AppError(8001, '你已在一个队伍中');

    // Check map exists
    const mapConfig = MAP_CONFIG.find(m => m.id === mapId);
    if (!mapConfig) throw new AppError(8002, '地图不存在');

    // 圣墟额外检查——创建者需有令牌
    if (mapConfig.type === '圣墟') {
      const character = await Character.findById(characterId);
      if (!character || !character.heavenTokens || character.heavenTokens < 1) {
        throw new AppError(8009, '仙界令牌不足，挑战圣墟需要 1 个仙界令牌');
      }
    }

    // 境界检查——角色必须达到地图要求的境界
    const char = await Character.findById(characterId);
    if (!char) throw new AppError(2004, '角色不存在');
    const realRealm = char.realm;
    const requiredRealm = mapConfig.unlockRealm as string;
    const realmOrder = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '仙尊', '圣尊', '道尊'];
    if (realmOrder.indexOf(realRealm) < realmOrder.indexOf(requiredRealm)) {
      throw new AppError(8002, `境界不足，需要${requiredRealm}以上才能挑战该地图`);
    }

    const team = new TeamRoom({
      mapId,
      leaderId: characterId,
      members: [characterId],
      status: 'recruiting',
    });
    await team.save();

    return {
      teamId: team._id.toString(),
      mapId: team.mapId,
      mapName: mapConfig.name,
      leaderId: team.leaderId.toString(),
      memberCount: team.members.length,
      status: team.status,
    };
  }

  /**
   * Get team info
   */
  async getTeamInfo(teamId: string) {
    const team = await TeamRoom.findById(new mongoose.Types.ObjectId(teamId))
      .populate('members', 'name realm realmLevel currentHp maxHp')
      .populate('leaderId', 'name realm realmLevel');

    if (!team) throw new AppError(8003, '队伍不存在');

    const mapConfig = MAP_CONFIG.find(m => m.id === team.mapId);

    return {
      teamId: team._id.toString(),
      mapId: team.mapId,
      mapName: mapConfig?.name || `地图${team.mapId}`,
      leaderId: team.leaderId ? (team.leaderId as any)._id.toString() : '',
      leaderName: (team.leaderId as any)?.name || '',
      memberCount: team.members.length,
      members: (team.members || []).map((m: any) => ({
        id: m._id.toString(),
        name: m.name,
        realm: m.realm,
        realmLevel: m.realmLevel,
        currentHp: m.currentHp ?? m.maxHp,
        maxHp: m.maxHp,
        isLeader: m._id.toString() === (team.leaderId as any)?._id?.toString(),
      })),
      status: team.status,
    };
  }

  /**
   * Join a team
   */
  async joinTeam(characterId: mongoose.Types.ObjectId, teamId: string) {
    const team = await TeamRoom.findById(new mongoose.Types.ObjectId(teamId));
    if (!team) throw new AppError(8003, '队伍不存在');
    if (team.status !== 'recruiting') throw new AppError(8004, '该队伍已开始战斗');
    if (team.members.length >= 4) throw new AppError(8005, '队伍已满');

    // Check not already in a team
    const existingTeam = await TeamRoom.findOne({
      members: characterId,
      status: { $ne: 'finished' },
      _id: { $ne: team._id },
    });
    if (existingTeam) throw new AppError(8001, '你已在一个队伍中');

    // Check not already in this team (prevents duplicate on rapid clicks)
    if (team.members.some(m => m.toString() === characterId.toString())) {
      throw new AppError(8008, '你已在队伍中');
    }

    // Check map unlock
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');
    const mapConfig = MAP_CONFIG.find(m => m.id === team.mapId);
    if (mapConfig) {
      const realmOrder = ['练气','筑基','金丹','元婴','化神','炼虚','合体','大乘','渡劫','仙尊','圣尊','道尊'];
      const charRealmIdx = realmOrder.indexOf(character.realm);
      const reqRealmIdx = realmOrder.indexOf(mapConfig.unlockRealm);
      if (charRealmIdx < reqRealmIdx) {
        throw new AppError(8006, `境界不足，需要 ${mapConfig.unlockRealm}`);
      }

      // 圣墟额外检查——加入者需有令牌
      if (mapConfig.type === '圣墟') {
        if (!character.heavenTokens || character.heavenTokens < 1) {
          throw new AppError(8009, '仙界令牌不足，挑战圣墟需要 1 个仙界令牌');
        }
      }
    }

    team.members.push(characterId);
    await team.save();

    // Emit team update via socket
    try {
      const io = getIO();
      io.to(`team:${team._id}`).emit('team:member_joined', {
        teamId: team._id.toString(),
        member: {
          id: characterId.toString(),
          name: character.name,
          realm: character.realm,
          realmLevel: character.realmLevel,
        },
        memberCount: team.members.length,
      });
    } catch { /* socket may not be ready */ }

    return {
      teamId: team._id.toString(),
      memberCount: team.members.length,
    };
  }

  /**
   * Leave a team
   */
  async leaveTeam(characterId: mongoose.Types.ObjectId, teamId: string) {
    const team = await TeamRoom.findById(new mongoose.Types.ObjectId(teamId));
    if (!team) throw new AppError(8003, '队伍不存在');

    if (team.status === 'fighting') throw new AppError(8004, '战斗中无法退出');

    // If leader, disband the team and remove all members
    if (team.leaderId.toString() === characterId.toString()) {
      team.status = 'finished';
      team.members = [];
      await team.save();

      try {
        const io = getIO();
        io.to(`team:${team._id}`).emit('team:disbanded', {
          teamId: team._id.toString(),
        });
      } catch { /* ignore */ }

      return { disbanded: true, message: '队伍已解散' };
    }

    // Remove member
    team.members = team.members.filter(
      m => m.toString() !== characterId.toString()
    );
    await team.save();

    try {
      const io = getIO();
      io.to(`team:${team._id}`).emit('team:member_left', {
        teamId: team._id.toString(),
        characterId: characterId.toString(),
        memberCount: team.members.length,
      });
    } catch { /* ignore */ }

    return { left: true };
  }

  /**
   * Start team battle
   */
  async startBattle(characterId: mongoose.Types.ObjectId, teamId: string) {
    const team = await TeamRoom.findById(new mongoose.Types.ObjectId(teamId));
    if (!team) throw new AppError(8003, '队伍不存在');

    // Only leader can start
    if (team.leaderId.toString() !== characterId.toString()) {
      throw new AppError(8007, '只有队长可以开始挑战');
    }

    // 原子更新状态为 fighting，防止并发请求重复执行战斗
    const reserved = await TeamRoom.findOneAndUpdate(
      { _id: team._id, status: 'recruiting' },
      { $set: { status: 'fighting' } },
      { new: true },
    );
    if (!reserved) throw new AppError(8004, '战斗已开始');
    team.status = 'fighting';

    // Check stamina for all members
    const members = await Character.find({ _id: { $in: team.members } });
    for (const member of members) {
      if (member.stamina < 5) {
        throw new AppError(7002, `队员 ${member.name} 体力不足`);
      }
    }

    // Deduct stamina from all members
    for (const member of members) {
      member.stamina -= 5;
      await member.save();
    }

    // Calculate combined team stats
    const teamStats = await this.calculateTeamStats(team.members);

    // Battle monsters
    const monsters = MONSTER_CONFIG.filter(m => m.mapId === team.mapId);
    const victory = await this.simulateTeamBattle(teamStats, monsters);

    // Generate rewards if victory
    let rewards: any = null;
    if (victory) {
      rewards = await this.distributeTeamRewards(team, members, monsters);

      // Mark map as cleared for ALL team members and re-evaluate unlocks
      for (const member of members) {
        const mapProgress = await MapProgress.findOne({
          characterId: member._id,
          mapId: team.mapId,
        });
        if (mapProgress && !mapProgress.isCleared) {
          mapProgress.isCleared = true;
          mapProgress.clearedAt = new Date();
          await mapProgress.save();
        }

        // Clearing this map may unlock subsequent maps for this member
        await characterService.unlockMapsForRealm(member._id, member.realm);
      }
    }

    team.status = 'recruiting';
    await team.save();

    // Notify via socket
    try {
      const io = getIO();
      io.to(`team:${team._id}`).emit('team:battle_result', {
        victory,
        rewards: rewards ? {
          ...rewards,
        } : null,
      });
    } catch { /* ignore */ }

    return {
      victory,
      rewards,
    };
  }

  /**
   * Calculate combined team stats (sum of all member attributes)
   */
  private async calculateTeamStats(memberIds: mongoose.Types.ObjectId[]) {
    let totalAttack = 0;
    let totalDefense = 0;
    let totalHp = 0;

    for (const id of memberIds) {
      const attrs = await attributeService.getEffectiveAttributes(id);
      totalAttack += attrs.attack;
      totalDefense += attrs.defense;
      totalHp += attrs.maxHp;
    }

    return { totalAttack, totalDefense, totalHp };
  }

  /**
   * Simulate team vs monsters battle
   */
  private async simulateTeamBattle(
    teamStats: { totalAttack: number; totalDefense: number; totalHp: number },
    monsters: any[],
  ): Promise<boolean> {
    let teamHp = teamStats.totalHp;
    const monsterHp: number[] = monsters.map(m => m.hp);

    // Simple simulation - fight until one side wins
    const maxRounds = 50;
    for (let round = 0; round < maxRounds; round++) {
      // Team attacks all monsters
      for (let i = 0; i < monsterHp.length; i++) {
        if (monsterHp[i] <= 0) continue;
        const dmg = Math.floor(teamStats.totalAttack * (100 / (100 + monsters[i].defense)));
        monsterHp[i] -= dmg;
      }

      // Check if all monsters dead
      if (monsterHp.every(hp => hp <= 0)) return true;

      // Monsters attack team
      for (const monster of monsters) {
        if (monsterHp[monsters.indexOf(monster)] <= 0) continue;
        const dmg = Math.floor(monster.attack * (100 / (100 + teamStats.totalDefense)));
        teamHp -= dmg;
      }

      // Check if team wiped
      if (teamHp <= 0) return false;
    }

    return teamHp > 0;
  }

  /**
   * Distribute team rewards (random allocation per design doc)
   */
  private async distributeTeamRewards(team: any, members: any[], monsters: any[]) {
    const totalExp = monsters.reduce((sum: number, m: any) => sum + m.expReward, 0);
    const totalStones = monsters.reduce((sum: number, m: any) => sum + m.stoneReward, 0);
    const mapConfig = MAP_CONFIG.find(m => m.id === team.mapId);

    // Exp is evenly split among all members (design doc rule)
    const expPerMember = Math.floor(totalExp / members.length);

    const items: any[] = [];

    for (const member of members) {
      // Give exp and stones
      member.exp += expPerMember;

      // Randomly assign stones to one member
      if (Math.random() < 0.25) {
        member.spiritStones += totalStones;
        items.push({
          memberId: member._id.toString(),
          memberName: member.name,
          type: 'spiritStones',
          name: `灵石 ×${totalStones}`,
        });
      }

      // Generate equipment drops (random per monster)
      if (mapConfig) {
        for (const monster of monsters) {
          if (Math.random() < 0.3) {
            const equipDrop = await dropService.generateEquipmentDrop(member._id, mapConfig);
            if (equipDrop) {
              items.push({
                memberId: member._id.toString(),
                memberName: member.name,
                type: equipDrop.type,
                id: equipDrop.id,
                name: equipDrop.name,
                quality: equipDrop.quality,
              });
            }
          }
        }

        // ── 挑战书 drop (凡间 maps only, 1% per monster) ──
        if (mapConfig.type === '凡间') {
          for (const _ of monsters) {
            if (Math.random() < 0.01) {
              const current = member.pillInventory?.get('挑战书') || 0;
              member.pillInventory!.set('挑战书', current + 1);
              items.push({
                memberId: member._id.toString(),
                memberName: member.name,
                type: 'challenge_book',
                name: '挑战书',
                quality: '金色',
                quantity: 1,
              });
            }
          }
        }
      }

      await member.save();
    }

    return {
      expPerMember,
      totalStones,
      items,
      memberCount: members.length,
    };
  }

  /**
   * Get character's current team
   */
  async getCurrentTeam(characterId: mongoose.Types.ObjectId) {
    const team = await TeamRoom.findOne({
      members: characterId,
      status: { $ne: 'finished' },
    });

    if (!team) return null;

    return this.getTeamInfo(team._id.toString());
  }

  /**
   * List all recruiting teams for a map
   */
  async listTeams(mapId?: number) {
    const filter: any = { status: 'recruiting' };
    if (mapId) filter.mapId = mapId;

    const teams = await TeamRoom.find(filter)
      .populate('leaderId', 'name realm realmLevel')
      .sort({ createdAt: -1 })
      .limit(20);

    return teams.map(t => ({
      teamId: t._id.toString(),
      mapId: t.mapId,
      leaderName: (t.leaderId as any)?.name || '',
      memberCount: t.members.length,
    }));
  }
}

export const teamService = new TeamService();
