import mongoose from 'mongoose';
import {
  Sect, ISect,
  SectMember, ISectMember,
  SectLog,
  SectMission,
  Character,
} from '../models';
import { AppError } from '../middleware';
import { escapeRegex } from '../utils';
import { withLock } from '../utils';
import { getRedis } from '../config/redis';
import { getIO } from '../socket';
import { mailService } from './MailService';
import { titleService } from './TitleService';
import { achievementService } from './AchievementService';
import { questService } from './QuestService';

const REALM_ORDER = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '仙尊', '圣尊', '道尊'];

// Sect level config: [exp, spiritStones]
const SECT_LEVEL_CONFIG: [number, number][] = [
  [0, 0],
  [500, 3000],
  [1500, 8000],
  [3000, 20000],
  [6000, 50000],
  [12000, 100000],
  [25000, 200000],
  [50000, 400000],
  [80000, 800000],
  [120000, 1500000],
];

// Mission configs
const DAILY_MISSIONS = [
  { id: 2, name: '灵石捐献', desc: '捐献 100 灵石', target: 100, contribution: 10, sectExp: 200 },
  { id: 3, name: '宗门签到', desc: '每日签到 1 次', target: 1, contribution: 10, sectExp: 150 },
  { id: 4, name: '通天试炼', desc: '挑战 1 层通天塔', target: 1, contribution: 20, sectExp: 200 },
  { id: 5, name: '装备淬炼', desc: '强化 1 次装备', target: 1, contribution: 10, sectExp: 150 },
  { id: 6, name: '坊市采购', desc: '购买 1 次物品', target: 1, contribution: 10, sectExp: 150 },
  { id: 7, name: '丹药服食', desc: '服用 1 颗丹药', target: 1, contribution: 10, sectExp: 150 },
  { id: 8, name: '宝库抽取', desc: '抽取 1 次功法或丹药', target: 1, contribution: 10, sectExp: 150 },
  { id: 9, name: '斩仙试炼', desc: '挑战斩仙台 1 次', target: 1, contribution: 15, sectExp: 180 },
];

const CHINA_TZ_OFFSET = 8 * 60 * 60 * 1000;

function todayStr(): string {
  const now = Date.now();
  const china = new Date(now + CHINA_TZ_OFFSET);
  const y = china.getUTCFullYear();
  const m = String(china.getUTCMonth() + 1).padStart(2, '0');
  const d = String(china.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function weekStr(): string {
  const now = Date.now();
  const chinaMs = now + CHINA_TZ_OFFSET;
  const chinaDate = new Date(chinaMs);
  const dow = chinaDate.getUTCDay();
  // 计算本周一（UTC+8）
  const monOffset = (dow === 0 ? 6 : dow - 1) * 86400000;
  const mondayMs = chinaMs - monOffset;
  const monday = new Date(mondayMs);
  const y = monday.getUTCFullYear();
  const jan1 = new Date(Date.UTC(y, 0, 1));
  const weekNum = Math.ceil((mondayMs - jan1.getTime()) / (7 * 86400000) + 0.01);
  return `${y}-W${String(Math.max(1, weekNum)).padStart(2, '0')}`;
}

/** 每日从任务池中随机选5个，结果基于角色ID和日期确定（同角色同天结果一致） */
function getDailyMissionIds(characterId: string): number[] {
  const seed = todayStr() + characterId;
  let hash = 0;
  for (const c of seed) {
    hash = ((hash << 5) - hash) + c.charCodeAt(0);
    hash |= 0;
  }
  hash = Math.abs(hash);

  const allIds = DAILY_MISSIONS.map(m => m.id);
  const selected: number[] = [];
  const remaining = [...allIds];

  for (let i = 0; i < 5 && remaining.length > 0; i++) {
    const idx = hash % remaining.length;
    hash = (hash * 1103515245 + 12345) & 0x7fffffff;
    selected.push(remaining[idx]);
    remaining.splice(idx, 1);
  }

  return selected;
}

function canRealmAccess(realm: string, minRealm: string): boolean {
  return REALM_ORDER.indexOf(realm) >= REALM_ORDER.indexOf(minRealm);
}

class SectService {
  // ─── Logging ────────────────────────────────────────
  private async addLog(sectId: mongoose.Types.ObjectId, type: string, operatorName: string, targetName = '', detail = '') {
    await SectLog.create({ sectId, type, operatorName, targetName, detail });
    // Trim to 100 entries per sect
    const count = await SectLog.countDocuments({ sectId });
    if (count > 100) {
      const oldest = await SectLog.find({ sectId }).sort({ createdAt: 1 }).limit(count - 100);
      if (oldest.length) {
        await SectLog.deleteMany({ _id: { $in: oldest.map(o => o._id) } });
      }
    }
  }

  // ─── Helper: Get sect & member info ─────────────────
  private async getSectAndMember(sectId: string | mongoose.Types.ObjectId, characterId: mongoose.Types.ObjectId) {
    const [sect, member] = await Promise.all([
      Sect.findById(sectId),
      SectMember.findOne({ sectId, characterId }),
    ]);
    if (!sect) throw new AppError(9002, '宗门不存在');
    return { sect, member };
  }

  private async requireMember(characterId: mongoose.Types.ObjectId): Promise<ISectMember> {
    const member = await SectMember.findOne({ characterId });
    if (!member) throw new AppError(9009, '未加入宗门');
    return member;
  }

  private async requireRole(sectId: mongoose.Types.ObjectId, characterId: mongoose.Types.ObjectId, minRole: 'elite' | 'elder' | 'leader') {
    const member = await SectMember.findOne({ sectId, characterId });
    if (!member) throw new AppError(9009, '未加入宗门');
    const roleOrder = ['member', 'elite', 'elder', 'leader'];
    if (roleOrder.indexOf(member.role) < roleOrder.indexOf(minRole)) {
      throw new AppError(9006, '权限不足');
    }
    return member;
  }

  // ─── 创建宗门 ─────────────────────────────────────
  async createSect(characterId: mongoose.Types.ObjectId, name: string, realm: string, spiritStones: number, characterName: string) {
    if (!canRealmAccess(realm, '筑基')) throw new AppError(9015, '境界不足，需要筑基一重以上');
    if (spiritStones < 1000) throw new AppError(9016, '灵石不足，创建宗门需要 1000 灵石');

    const existing = await SectMember.findOne({ characterId });
    if (existing) throw new AppError(9008, '已加入其他宗门');

    const existingName = await Sect.findOne({ name });
    if (existingName) throw new AppError(9001, '宗门名称已存在');

    const sect = await Sect.create({
      name,
      leaderId: characterId,
      maxMembers: 15,
      pendingApplications: [],
    });

    await SectMember.create({
      sectId: sect._id,
      characterId,
      role: 'leader',
      contribution: 0,
      joinedAt: new Date(),
    });

    await Character.findByIdAndUpdate(characterId, {
      $inc: { spiritStones: -1000 },
      sectId: sect._id,
    });

    await this.addLog(sect._id, 'create', characterName, '', `创建宗门「${name}」`);
    return { sect };
  }

  // ─── 宗门列表 ─────────────────────────────────────
  async getSectList(page = 1, pageSize = 20, search = ''): Promise<any> {
    const filter: any = {};
    if (search) filter.name = { $regex: escapeRegex(search), $options: 'i' };

    const [sects, total] = await Promise.all([
      Sect.find(filter)
        .sort({ level: -1, exp: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      Sect.countDocuments(filter),
    ]);

    const sectsWithInfo = await Promise.all(sects.map(async (s) => {
      const leader = await Character.findById(s.leaderId).select('name realm realmLevel');
      const memberCount = await SectMember.countDocuments({ sectId: s._id });
      return {
        _id: s._id,
        name: s.name,
        level: s.level,
        prestige: s.prestige,
        joinMode: s.joinMode,
        declaration: s.declaration,
        leaderName: leader?.name || '未知',
        leaderRealm: leader ? `${leader.realm}${leader.realmLevel}重` : '',
        memberCount,
        maxMembers: s.maxMembers,
        createdAt: s.createdAt,
      };
    }));

    return { list: sectsWithInfo, total, page, pageSize };
  }

  // ─── 宗门详情 ─────────────────────────────────────
  async getSectInfo(sectIdStr: string, characterId?: mongoose.Types.ObjectId) {
    const sect = await Sect.findById(sectIdStr);
    if (!sect) throw new AppError(9002, '宗门不存在');

    const isMember = characterId ? !!(await SectMember.findOne({ sectId: sect._id, characterId })) : false;

    const members = await SectMember.find({ sectId: sect._id }).sort({ role: 1, contribution: -1 }).lean();
    const characterIds = members.map(m => m.characterId);
    const characters = await Character.find({ _id: { $in: characterIds } }).select('name realm realmLevel lastOnlineAt totalPower').lean();
    const charMap = new Map(characters.map(c => [c._id.toString(), c]));
    const myCharId = characterId?.toString();

    const membersWithInfo = members.map(m => {
      const ch = charMap.get(m.characterId.toString());
      const isSelf = myCharId && m.characterId.toString() === myCharId;
      const base: any = {
        role: m.role,
        name: ch?.name || '未知',
        realm: ch ? `${ch.realm}${ch.realmLevel}重` : '',
      };
      if (isSelf) {
        base.contribution = m.contribution;
        base.weekContribution = m.weekContribution;
        base.joinedAt = m.joinedAt;
      }
      if (isMember) {
        base.contribution = m.contribution;
        base.weekContribution = m.weekContribution;
        base.joinedAt = m.joinedAt;
        base.totalPower = ch?.totalPower || 0;
        base.isOnline = ch ? (Date.now() - new Date(ch.lastOnlineAt).getTime() < 300000) : false;
        base.offlineDays = ch ? Math.floor((Date.now() - new Date(ch.lastOnlineAt).getTime()) / 86400000) : 0;
      }
      return base;
    });

    // 公众可见的宗门信息
    const publicSect = {
      _id: sect._id,
      name: sect.name,
      level: sect.level,
      joinMode: sect.joinMode,
      declaration: sect.declaration,
      leaderId: sect.leaderId,
      maxMembers: sect.maxMembers,
      facilities: sect.facilities,
      workshop: sect.workshop,
      prestige: sect.prestige,
      createdAt: sect.createdAt,
    };

    const result: any = { sect: publicSect, members: membersWithInfo };

    if (isMember) {
      result.sect.exp = sect.exp;
      result.sect.spiritStones = sect.spiritStones;
      const recentLogs = await SectLog.find({ sectId: sect._id }).sort({ createdAt: -1 }).limit(20).lean();
      result.recentLogs = recentLogs;
    }

    return result;
  }

  // ─── 申请加入 ─────────────────────────────────────
  async applyJoin(characterId: mongoose.Types.ObjectId, sectIdStr: string, realm: string, characterName: string) {
    if (!canRealmAccess(realm, '筑基')) throw new AppError(9015, '境界不足，需要筑基一重以上');

    const existing = await SectMember.findOne({ characterId });
    if (existing) throw new AppError(9008, '已加入其他宗门');

    // Check leave cooldown
    const char = await Character.findById(characterId);
    if (char?.sectLeaveAt) {
      const hoursSinceLeft = (Date.now() - new Date(char.sectLeaveAt).getTime()) / 3600000;
      if (hoursSinceLeft < 1 / 60) throw new AppError(9010, '退出宗门后1分钟后可加入新宗门');
    }

    const sect = await Sect.findById(sectIdStr);
    if (!sect) throw new AppError(9002, '宗门不存在');

    const memberCount = await SectMember.countDocuments({ sectId: sect._id });
    if (memberCount >= sect.maxMembers) throw new AppError(9007, '成员已满');

    // Remove from other pending lists
    await Sect.updateMany(
      { pendingApplications: characterId },
      { $pull: { pendingApplications: characterId } }
    );

    if (sect.joinMode === 'direct') {
      await this.approveJoinInternal(sect, characterId, characterName);
      return { autoApproved: true, sect: { name: sect.name, _id: sect._id } };
    } else {
      await Sect.findByIdAndUpdate(sect._id, { $addToSet: { pendingApplications: characterId } });
      // Socket 通知长老/宗主有新的入宗申请
      this.notifySectMembers(sect._id, { minRole: 'elder' });
      return { autoApproved: false };
    }
  }

  private async approveJoinInternal(sect: ISect, characterId: mongoose.Types.ObjectId, characterName: string) {
    const memberCount = await SectMember.countDocuments({ sectId: sect._id });
    if (memberCount >= sect.maxMembers) throw new AppError(9007, '成员已满');

    await SectMember.create({
      sectId: sect._id,
      characterId,
      role: 'member',
      joinedAt: new Date(),
      lastActiveAt: new Date(),
    });
    await Character.findByIdAndUpdate(characterId, { sectId: sect._id, sectLeaveAt: null });
    await this.addLog(sect._id, 'join', characterName, characterName, `${characterName} 加入了宗门`);

    // 立即检查并授予宗门排行称号
    await titleService.grantSectTitleBySect(characterId, sect._id);

    // 成就追踪：加入宗门
    try {
      await achievementService.updateProgress(characterId.toString(), 'sect_join', 1);
    } catch (e) {
      console.error('[Achievement] Failed to update sect join:', e);
    }

    // Socket 通知现有成员
    this.notifySectMembers(sect._id, { excludeCharacterId: characterId });
  }

  // ─── 审批入宗 ─────────────────────────────────────
  async approveJoin(operatorId: mongoose.Types.ObjectId, targetCharacterId: string, sectId: mongoose.Types.ObjectId, operatorName: string) {
    await this.requireRole(sectId, operatorId, 'elder');

    const target = await Character.findById(targetCharacterId);
    if (!target) throw new AppError(2004, '角色不存在');

    // Check target hasn't joined another sect
    const existingMember = await SectMember.findOne({ characterId: target._id });
    if (existingMember) {
      await Sect.findByIdAndUpdate(sectId, { $pull: { pendingApplications: target._id } });
      throw new AppError(9008, '该角色已加入其他宗门');
    }

    const sect = await Sect.findById(sectId);
    if (!sect) throw new AppError(9002, '宗门不存在');

    await this.approveJoinInternal(sect, target._id, target.name);
    await Sect.findByIdAndUpdate(sectId, { $pull: { pendingApplications: target._id } });
    await this.addLog(sectId, 'approve', operatorName, target.name, `${operatorName} 批准了 ${target.name} 的入宗申请`);
    return { characterName: target.name };
  }

  // ─── 退出宗门 ─────────────────────────────────────
  async leaveSect(characterId: mongoose.Types.ObjectId, characterName: string) {
    const member = await this.requireMember(characterId);
    const sectId = member.sectId;

    if (member.role === 'leader') throw new AppError(9006, '宗主无法退出宗门，请先转让宗主或解散宗门');

    // 20% contribution loss
    const loss = Math.floor(member.contribution * 0.2);

    // Save leave time on character before deleting member record
    await Character.findByIdAndUpdate(characterId, {
      sectId: null,
      sectLeaveAt: new Date(),
    });

    // Remove the member record
    await SectMember.findByIdAndDelete(member._id);

    await this.addLog(sectId, 'leave', characterName, characterName, `${characterName} 退出宗门，损失 ${loss} 贡献`);
    return { contributionLoss: loss };
  }

  // ─── 踢出成员 ─────────────────────────────────────
  async kickMember(operatorId: mongoose.Types.ObjectId, targetId: string, sectId: mongoose.Types.ObjectId, operatorName: string) {
    const operator = await this.requireRole(sectId, operatorId, 'elder');
    const targetMember = await SectMember.findOne({ sectId, characterId: targetId });
    if (!targetMember) throw new AppError(9009, '目标未加入宗门');
    if (targetMember.role === 'leader') throw new AppError(9006, '无法踢出宗主');

    const roleOrder = ['member', 'elite', 'elder', 'leader'];
    if (roleOrder.indexOf(targetMember.role) >= roleOrder.indexOf(operator.role)) {
      throw new AppError(9006, '无法踢出同等级或更高级别的成员');
    }

    // Check kick cooldown (30 min) - skip if offline > 14 days
    const targetChar = await Character.findById(targetId);
    const offlineDays = targetChar ? (Date.now() - new Date(targetChar.lastOnlineAt).getTime()) / 86400000 : 0;
    if (offlineDays < 14) {
      const recentKicks = await SectLog.countDocuments({
        sectId, type: 'kick', operatorName, createdAt: { $gte: new Date(Date.now() - 1800000) },
      });
      if (recentKicks > 0) throw new AppError(9012, '踢人冷却中，30分钟后再试');
    }

    await Promise.all([
      SectMember.findByIdAndDelete(targetMember._id),
      Character.findByIdAndUpdate(targetId, { sectId: null, sectLeaveAt: new Date() }),
    ]);

    await this.addLog(sectId, 'kick', operatorName, targetChar?.name || '未知', `${operatorName} 踢出了 ${targetChar?.name || '未知'}`);
    return {};
  }

  // ─── 转让宗主 ─────────────────────────────────────
  async transferLeader(leaderId: mongoose.Types.ObjectId, targetId: string, sectId: mongoose.Types.ObjectId, leaderName: string) {
    await this.requireRole(sectId, leaderId, 'leader');

    const targetMember = await SectMember.findOne({ sectId, characterId: targetId });
    if (!targetMember) throw new AppError(9009, '目标未加入宗门');
    if (targetMember.role !== 'elder' && targetMember.role !== 'elite') {
      throw new AppError(9006, '只能转让给长老或精英');
    }

    await Promise.all([
      SectMember.findOneAndUpdate({ sectId, characterId: leaderId }, { role: 'elder' }),
      SectMember.findOneAndUpdate({ sectId, characterId: targetId }, { role: 'leader' }),
      Sect.findByIdAndUpdate(sectId, { leaderId: targetId }),
    ]);

    const targetChar = await Character.findById(targetId);
    await this.addLog(sectId, 'transfer', leaderName, targetChar?.name || '未知',
      `${leaderName} 将宗主之位转让给 ${targetChar?.name || '未知'}`);
    return { newLeaderName: targetChar?.name || '未知' };
  }

  // ─── 解散宗门 ─────────────────────────────────────
  async dismissSect(leaderId: mongoose.Types.ObjectId, sectId: mongoose.Types.ObjectId, leaderName: string) {
    const sect = await Sect.findById(sectId);
    if (!sect) throw new AppError(9002, '宗门不存在');
    if (sect.leaderId.toString() !== leaderId.toString()) throw new AppError(9006, '仅宗主可解散宗门');

    const hoursSinceCreation = (Date.now() - new Date(sect.createdAt).getTime()) / 3600000;
    if (hoursSinceCreation < 24) throw new AppError(9011, '创建后24小时内不可解散宗门');

    await this.addLog(sectId, 'dismiss', leaderName, '', `${leaderName} 解散了宗门`);

    // Remove all members and set sectId to null
    const members = await SectMember.find({ sectId });
    await Promise.all([
      Character.updateMany({ _id: { $in: members.map(m => m.characterId) } }, { sectId: null, sectLeaveAt: null }),
      SectMember.deleteMany({ sectId }),
      SectLog.deleteMany({ sectId }),
      SectMission.deleteMany({ sectId }),
      Sect.findByIdAndDelete(sectId),
    ]);

    return {};
  }

  // ─── 任免职位 ─────────────────────────────────────
  async appointRole(operatorId: mongoose.Types.ObjectId, targetId: string, sectId: mongoose.Types.ObjectId, newRole: string, operatorName: string) {
    const operator = await this.requireRole(sectId, operatorId, 'leader');

    const targetMember = await SectMember.findOne({ sectId, characterId: targetId });
    if (!targetMember) throw new AppError(9009, '目标未加入宗门');
    if (targetMember.role === 'leader') throw new AppError(9006, '无法修改宗主的职位');

    const validRoles = ['elder', 'elite', 'member'];
    if (!validRoles.includes(newRole)) throw new AppError(1005, '无效的职位');

    // Check elder cap: 2 + level * 1
    if (newRole === 'elder') {
      const sect = await Sect.findById(sectId);
      if (!sect) throw new AppError(9002, '宗门不存在');
      const elderCount = await SectMember.countDocuments({ sectId, role: 'elder' });
      const maxElders = 2 + (sect.level || 1) * 1;
      if (elderCount >= maxElders) throw new AppError(9006, '长老数量已达上限');
    }

    // Check elite cap: level * 2
    if (newRole === 'elite') {
      const sect = await Sect.findById(sectId);
      if (!sect) throw new AppError(9002, '宗门不存在');
      const eliteCount = await SectMember.countDocuments({ sectId, role: 'elite' });
      const maxElites = (sect.level || 1) * 2;
      if (eliteCount >= maxElites) throw new AppError(9006, '精英数量已达上限');
    }

    await SectMember.findByIdAndUpdate(targetMember._id, { role: newRole });
    const targetChar = await Character.findById(targetId);
    await this.addLog(sectId, 'appoint', operatorName, targetChar?.name || '未知',
      `${operatorName} 将 ${targetChar?.name || '未知'} 任命为 ${newRole}`);

    return { targetName: targetChar?.name || '未知', newRole };
  }

  // ─── 宣言 ───────────────────────────────────────
  async updateDeclaration(operatorId: mongoose.Types.ObjectId, sectId: mongoose.Types.ObjectId, text: string) {
    await this.requireRole(sectId, operatorId, 'elder');
    if (text.length > 100) throw new AppError(1005, '宣言不能超过100字');
    await Sect.findByIdAndUpdate(sectId, { declaration: text });
    return {};
  }

  // ─── 切换加入模式 ─────────────────────────────────
  async toggleJoinMode(operatorId: mongoose.Types.ObjectId, sectId: mongoose.Types.ObjectId) {
    await this.requireRole(sectId, operatorId, 'elder');
    const sect = await Sect.findById(sectId);
    if (!sect) throw new AppError(9002, '宗门不存在');
    const newMode = sect.joinMode === 'approval' ? 'direct' : 'approval';
    await Sect.findByIdAndUpdate(sectId, { joinMode: newMode });
    return { joinMode: newMode };
  }

  // ─── 待审批列表 ───────────────────────────────────
  async getPendingApplications(sectId: mongoose.Types.ObjectId, operatorId: mongoose.Types.ObjectId) {
    await this.requireRole(sectId, operatorId, 'elder');
    const sect = await Sect.findById(sectId);
    if (!sect) throw new AppError(9002, '宗门不存在');

    const applicants = await Character.find({
      _id: { $in: sect.pendingApplications },
    }).select('name realm realmLevel totalPower').lean();

    return { applicants };
  }

  // ─── 日志 ────────────────────────────────────────
  async getLogs(sectId: mongoose.Types.ObjectId, characterId: mongoose.Types.ObjectId, page = 1, pageSize = 20) {
    await this.requireMember(characterId);
    const member = await SectMember.findOne({ sectId, characterId });
    if (!member) throw new AppError(9009, '未加入宗门');

    const [logs, total] = await Promise.all([
      SectLog.find({ sectId }).sort({ createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
      SectLog.countDocuments({ sectId }),
    ]);
    return { logs, total, page, pageSize };
  }

  // ─── 升级宗门 ─────────────────────────────────────
  async upgradeSect(operatorId: mongoose.Types.ObjectId, sectId: mongoose.Types.ObjectId, operatorName: string) {
    await this.requireRole(sectId, operatorId, 'elder');
    const sect = await Sect.findById(sectId);
    if (!sect) throw new AppError(9002, '宗门不存在');
    if (sect.level >= 10) throw new AppError(9003, '已达最大等级');

    const [reqExp, reqStones] = SECT_LEVEL_CONFIG[sect.level] || [0, 0];
    if (sect.exp < reqExp) throw new AppError(9004, '宗门经验不足');
    if (sect.spiritStones < reqStones) throw new AppError(9005, '宗门灵石不足');

    const newLevel = sect.level + 1;
    const newMaxMembers = 10 + newLevel * 5;

    await Sect.findByIdAndUpdate(sectId, {
      $set: { level: newLevel, maxMembers: newMaxMembers },
      $inc: { exp: -reqExp, spiritStones: -reqStones },
    });

    await this.addLog(sectId, 'upgrade', operatorName, '', `${operatorName} 将宗门升级到 ${newLevel} 级`);
    return { level: newLevel, maxMembers: newMaxMembers };
  }

  // ─── 设施升级 ─────────────────────────────────────
  async upgradeFacility(operatorId: mongoose.Types.ObjectId, sectId: mongoose.Types.ObjectId, facility: string, operatorName: string) {
    await this.requireRole(sectId, operatorId, 'elder');
    const sect = await Sect.findById(sectId);
    if (!sect) throw new AppError(9002, '宗门不存在');

    const validFacilities = ['spiritualVein'];
    if (!validFacilities.includes(facility)) throw new AppError(1005, '无效的设施');

    const currentLevel = sect.facilities[facility as keyof typeof sect.facilities] as number;
    if (currentLevel >= 10) throw new AppError(9003, '设施已达最大等级');
    if (currentLevel >= sect.level) throw new AppError(9005, '宗门等级不足，无法继续升级设施');

    const cost = currentLevel * 5000 + 5000;
    if (sect.spiritStones < cost) throw new AppError(9005, `需要 ${cost} 灵石`);

    await Sect.findByIdAndUpdate(sectId, {
      $inc: { [`facilities.${facility}`]: 1, spiritStones: -cost },
    });

    const facilityNames: Record<string, string> = {
      spiritualVein: '灵脉',
    };
    await this.addLog(sectId, 'facilityUpgrade', operatorName, '',
      `${operatorName} 将${facilityNames[facility] || facility}升级到 ${currentLevel + 1} 级`);
    return { facility, level: currentLevel + 1 };
  }

  // ─── 捐献 ─────────────────────────────────────────
  async donate(characterId: mongoose.Types.ObjectId, sectId: mongoose.Types.ObjectId, amount: number, characterName: string, characterStones: number) {
    const member = await this.requireMember(characterId);
    if (member.sectId.toString() !== sectId.toString()) throw new AppError(9009, '未加入宗门');

    if (amount <= 0) throw new AppError(1005, '捐献数量必须大于0');
    if (characterStones < amount) throw new AppError(9016, '灵石不足');

    const sect = await Sect.findById(sectId);
    if (!sect) throw new AppError(9002, '宗门不存在');

    const contribution = Math.floor(amount);

    // Deduct character stones first (with balance check), then credit sect
    const deducted = await Character.findOneAndUpdate(
      { _id: characterId, spiritStones: { $gte: amount } },
      { $inc: { spiritStones: -amount } },
      { new: true }
    );
    if (!deducted) throw new AppError(9014, '灵石不足');

    await Sect.findByIdAndUpdate(sectId, { $inc: { spiritStones: amount } });
    await SectMember.findByIdAndUpdate(member._id, {
      $inc: { contribution, weekContribution: contribution },
      lastActiveAt: new Date(),
    });

    await this.addLog(sectId, 'donate', characterName, '',
      `${characterName} 捐献了 ${amount} 灵石，获得 ${contribution} 贡献`);

    // 更新每日任务#2（灵石捐献）进度
    await this.updateMissionProgress(characterId, 'daily', 2, amount);

    // 成就追踪：宗门贡献
    try {
      await achievementService.updateProgress(characterId.toString(), 'sect_contribute', contribution);
    } catch (e) {
      console.error('[Achievement] Failed to update sect contribute:', e);
    }

    // 每日任务：宗门捐献
    questService.reportProgress(characterId.toString(), 'daily_donate', 1).catch(() => {});
    // 每周任务：宗门贡献
    questService.reportProgress(characterId.toString(), 'weekly_sect_contribute', contribution).catch(() => {});

    return { contribution, spiritStonesAdded: amount };
  }

  // ─── 签到 ─────────────────────────────────────────
  async checkIn(characterId: mongoose.Types.ObjectId, sectId: mongoose.Types.ObjectId, characterName: string) {
    return withLock(`sect-checkin:${characterId}`, async () => {
    const member = await this.requireMember(characterId);
    const today = todayStr();

    if (member.dailyCheckInDate === today) throw new AppError(4001, '今日已签到');

    // Random reward
    const rand = Math.random();
    let reward: { type: string; value: number | string };
    if (rand < 0.5) {
      reward = { type: 'spiritStones', value: 100 };
      await Character.findByIdAndUpdate(characterId, { $inc: { spiritStones: 100 } });
    } else if (rand < 0.8) {
      reward = { type: 'exp', value: 500 };
      await Character.findByIdAndUpdate(characterId, { $inc: { exp: 500 } });
    } else {
      reward = { type: 'material', value: '灵铁' };
      // 灵铁应放入 carbon 字段而非 pillInventory
      await Character.findByIdAndUpdate(characterId, { $inc: { carbon: 1 } });
    }

    await SectMember.findByIdAndUpdate(member._id, {
      $inc: { contribution: 5, weekContribution: 5 },
      dailyCheckInDate: today,
      lastActiveAt: new Date(),
    });

    // 宗门每日任务#3：宗门签到
    await this.updateMissionProgress(characterId, 'daily', 3, 1);

    return { contribution: 5, reward };
    });
  }

  async getCheckInStatus(characterId: mongoose.Types.ObjectId, sectId: mongoose.Types.ObjectId) {
    const member = await SectMember.findOne({ sectId, characterId });
    if (!member) throw new AppError(9009, '未加入宗门');
    return { checkedIn: member.dailyCheckInDate === todayStr(), date: member.dailyCheckInDate };
  }

  // ─── 任务系统 ─────────────────────────────────────
  async getMissions(characterId: mongoose.Types.ObjectId, sectId: mongoose.Types.ObjectId) {
    await this.requireMember(characterId);
    const today = todayStr();

    const selectedIds = getDailyMissionIds(characterId.toString());
    const selectedConfigs = DAILY_MISSIONS.filter(cfg => selectedIds.includes(cfg.id));

    const existingMissions = await SectMission.find({
      sectId, characterId,
      type: 'daily', refreshDate: today,
    }).lean();

    const dailyMissions = selectedConfigs.map(cfg => {
      const existing = existingMissions.find(m => m.missionId === cfg.id);
      return {
        ...cfg,
        progress: existing?.progress || 0,
        claimed: existing?.claimed || false,
        missionType: 'daily',
      };
    });

    // Auto-create selected missions that don't exist yet
    const toCreate: any[] = [];
    for (const cfg of selectedConfigs) {
      if (!existingMissions.find(m => m.missionId === cfg.id)) {
        toCreate.push({ sectId, characterId, type: 'daily', missionId: cfg.id, refreshDate: today, target: cfg.target, progress: 0, claimed: false });
      }
    }
    if (toCreate.length) await SectMission.insertMany(toCreate);

    return { daily: dailyMissions };
  }

  async claimMission(characterId: mongoose.Types.ObjectId, sectId: mongoose.Types.ObjectId, missionId: number) {
    const member = await this.requireMember(characterId);
    const refreshDate = todayStr();

    const cfg = DAILY_MISSIONS.find(c => c.id === missionId);
    if (!cfg) throw new AppError(4001, '任务配置不存在');

    // 检查该任务是否为今日选中的任务
    const selectedIds = getDailyMissionIds(characterId.toString());
    if (!selectedIds.includes(missionId)) {
      throw new AppError(4001, '今日未刷新该任务');
    }

    const mission = await SectMission.findOne({ sectId, characterId, type: 'daily', missionId, refreshDate });
    if (!mission) throw new AppError(4001, '任务不存在');
    if (mission.claimed) throw new AppError(4001, '任务已领取');
    if (mission.progress < cfg.target) throw new AppError(4001, '任务未完成');

    await Promise.all([
      SectMission.findByIdAndUpdate(mission._id, { claimed: true }),
      SectMember.findByIdAndUpdate(member._id, {
        $inc: { contribution: cfg.contribution, weekContribution: cfg.contribution },
      }),
      Sect.findByIdAndUpdate(sectId, { $inc: { exp: cfg.sectExp } }),
    ]);

    return { contribution: cfg.contribution, sectExp: cfg.sectExp };
  }

  async updateMissionProgress(characterId: mongoose.Types.ObjectId, missionType: 'daily' | 'weekly', missionId: number, delta: number) {
    const member = await SectMember.findOne({ characterId });
    if (!member) return;

    const refreshDate = missionType === 'daily' ? todayStr() : weekStr();

    // Get target from config for $setOnInsert (upsert needs target set)
    const cfg = DAILY_MISSIONS.find(c => c.id === missionId);
    const target = cfg?.target || 1;

    await SectMission.findOneAndUpdate(
      { sectId: member.sectId, characterId, type: missionType, missionId, refreshDate },
      { $inc: { progress: delta }, $setOnInsert: { target } },
      { upsert: true },
    );
  }

  // ─── 弹劾 ─────────────────────────────────────────
  async initiateImpeachment(initiatorId: mongoose.Types.ObjectId, sectId: mongoose.Types.ObjectId, initiatorName: string) {
    const initiator = await this.requireRole(sectId, initiatorId, 'elder');
    const sect = await Sect.findById(sectId);
    if (!sect) throw new AppError(9002, '宗门不存在');
    if (!sect.impeachment?.startedAt) {
      // Check cooldown
      const failedImpeachments = await SectLog.countDocuments({
        sectId, type: 'impeach_failed',
        createdAt: { $gte: new Date(Date.now() - 172800000) },
      });
      if (failedImpeachments > 0) throw new AppError(9013, '弹劾冷却中，48小时后再试');
    }

    // Check leader offline > 7 days
    const leader = await Character.findById(sect.leaderId);
    if (!leader) throw new AppError(2004, '宗主角色不存在');
    const offlineDays = (Date.now() - new Date(leader.lastOnlineAt).getTime()) / 86400000;
    if (offlineDays < 7) throw new AppError(4001, '宗主近期在线，无法发起弹劾');

    if (sect.impeachment?.startedAt) throw new AppError(9014, '弹劾进行中');

    await Sect.findByIdAndUpdate(sectId, {
      impeachment: {
        initiatorId: initiator._id,
        startedAt: new Date(),
        votesFor: [],
        votesAgainst: [],
      },
    });

    await this.addLog(sectId, 'impeach', initiatorName, '', `${initiatorName} 发起了对宗主的弹劾`);
    return {};
  }

  async voteImpeachment(voterId: mongoose.Types.ObjectId, sectId: mongoose.Types.ObjectId, vote: 'for' | 'against', voterName: string) {
    const voter = await this.requireRole(sectId, voterId, 'elite');
    const sect = await Sect.findById(sectId);
    if (!sect) throw new AppError(9002, '宗门不存在');
    if (!sect.impeachment?.startedAt) throw new AppError(4001, '当前没有弹劾投票');

    const hoursElapsed = (Date.now() - new Date(sect.impeachment.startedAt).getTime()) / 3600000;
    if (hoursElapsed > 48) {
      // Expired
      await Sect.findByIdAndUpdate(sectId, { $unset: { impeachment: 1 } });
      throw new AppError(4001, '弹劾投票已过期');
    }

    const voterIdStr = voter._id.toString();
    const votesFor = sect.impeachment.votesFor.map(v => v.toString());
    const votesAgainst = sect.impeachment.votesAgainst.map(v => v.toString());

    if (votesFor.includes(voterIdStr) || votesAgainst.includes(voterIdStr)) {
      throw new AppError(4001, '已投过票');
    }

    const updateField = vote === 'for' ? 'impeachment.votesFor' : 'impeachment.votesAgainst';
    await Sect.findByIdAndUpdate(sectId, { $addToSet: { [updateField]: voter._id } });

    // Check if majority reached
    const updatedSect = await Sect.findById(sectId);
    if (!updatedSect?.impeachment) return { message: '投票成功，等待更多投票' };

    const eligibleVoters = await SectMember.countDocuments({
      sectId, role: { $in: ['elder', 'elite'] },
    });
    const totalVotes = updatedSect.impeachment.votesFor.length + updatedSect.impeachment.votesAgainst.length;
    const forVotes = updatedSect.impeachment.votesFor.length;

    if (forVotes > eligibleVoters / 2) {
      // Impeachment passes - transfer to highest contribution member
      const successors = await SectMember.find({ sectId, role: { $in: ['elder', 'elite', 'member'] } })
        .sort({ contribution: -1 }).limit(1);
      const newLeader = successors[0];
      if (newLeader) {
        await Promise.all([
          SectMember.findOneAndUpdate({ sectId, characterId: sect.leaderId }, { role: 'member' }),
          SectMember.findByIdAndUpdate(newLeader._id, { role: 'leader' }),
          Sect.findByIdAndUpdate(sectId, { leaderId: newLeader.characterId, $unset: { impeachment: 1 } }),
        ]);
        await this.addLog(sectId, 'impeach_pass', voterName, '', '弹劾通过，宗主已变更');
        return { success: true, newLeaderId: newLeader.characterId };
      }
    }

    return { message: '投票成功' };
  }

  async getPrestigeLeaderboard() {
    const sects = await Sect.find({}).sort({ prestige: -1 }).limit(50).lean();
    const leaderIds = sects.map(s => s.leaderId);
    const leaders = await Character.find({ _id: { $in: leaderIds } }).select('name').lean();
    const leaderMap = new Map(leaders.map(l => [l._id.toString(), l.name]));

    return sects.map((s, idx) => ({
      rank: idx + 1,
      name: s.name,
      level: s.level,
      prestige: s.prestige,
      leaderName: leaderMap.get(s.leaderId.toString()) || '未知',
    }));
  }

  // ─── 宗门商店 ─────────────────────────────────────
  private getShopItems() {
    return [
      { id: 1, name: '灵泉', description: '浇灌后缩减灵田草药生长时间10分钟', cost: 200, minSectLevel: 1 },
      { id: 2, name: '异火', description: '释放后缩减丹药炼制时间5分钟', cost: 300, minSectLevel: 1 },
      { id: 3, name: '灵铁', description: '用于装备强化和精炼的必需材料，每份50个', cost: 30, minSectLevel: 1, quantity: 50 },
    ];
  }

  async getShopList(characterId: mongoose.Types.ObjectId, sectId: mongoose.Types.ObjectId) {
    await this.requireMember(characterId);
    const sect = await Sect.findById(sectId);
    if (!sect) throw new AppError(9002, '宗门不存在');

    const items = this.getShopItems().filter(i => i.minSectLevel <= sect.level);
    return { items };
  }

  async buyShopItem(characterId: mongoose.Types.ObjectId, sectId: mongoose.Types.ObjectId, itemId: number, characterName: string) {
    return withLock(`sect-shop:${characterId}`, async () => {
    const member = await this.requireMember(characterId);
    if (member.sectId.toString() !== sectId.toString()) throw new AppError(9009, '未加入宗门');

    const sect = await Sect.findById(sectId);
    if (!sect) throw new AppError(9002, '宗门不存在');

    const items = this.getShopItems();
    const item = items.find(i => i.id === itemId);
    if (!item) throw new AppError(1005, '商品不存在');
    if (sect.level < item.minSectLevel) throw new AppError(9003, '宗门等级不足');

    if (member.contribution < item.cost) throw new AppError(4001, `贡献不足，需要 ${item.cost} 贡献`);

    // 原子扣除贡献（防止并发刷商品）
    const updatedMember = await SectMember.findOneAndUpdate(
      { _id: member._id, contribution: { $gte: item.cost } },
      { $inc: { contribution: -item.cost } },
      { new: true },
    );
    if (!updatedMember) throw new AppError(4001, `贡献不足，需要 ${item.cost} 贡献`);

    // 扣除成功后再发放物品
    if (item.name === '灵铁') {
      await Character.findByIdAndUpdate(characterId, { $inc: { carbon: item.quantity || 50 } });
    } else {
      // 灵泉、异火等物品使用原子方式添加到 pillInventory
      const char = await Character.findById(characterId);
      if (!char) throw new AppError(2004, '角色不存在');
      const cur = char.pillInventory?.get(item.name) || 0;
      if (!char.pillInventory) char.pillInventory = new Map();
      char.pillInventory.set(item.name, cur + 1);
      char.markModified('pillInventory');
      await char.save();
    }

    await this.addLog(sectId, 'shop', characterName, item.name,
      `${characterName} 在宗门商店购买了 ${item.name}，消耗 ${item.cost} 贡献`);

    return { itemName: item.name, cost: item.cost, remainingContribution: updatedMember.contribution };
    });
  }

  // ─── 灵脉加成 ─────────────────────────────────────
  async getCultivationBonus(characterId: mongoose.Types.ObjectId): Promise<number> {
    const member = await SectMember.findOne({ characterId });
    if (!member) return 0;
    const sect = await Sect.findById(member.sectId);
    if (!sect) return 0;
    return sect.facilities.spiritualVein * 0.1;
  }

  // ─── Socket 通知宗门成员 ──────────────────────────
  private async notifySectMembers(sectId: mongoose.Types.ObjectId, options?: { excludeCharacterId?: mongoose.Types.ObjectId; minRole?: 'elder' | 'elite' | 'member' }) {
    try {
      const filter: any = { sectId };
      if (options?.excludeCharacterId) filter.characterId = { $ne: options.excludeCharacterId };
      if (options?.minRole && options.minRole !== 'member') {
        const roleOrder = ['member', 'elite', 'elder', 'leader'];
        const minIdx = roleOrder.indexOf(options.minRole);
        filter.role = { $in: roleOrder.slice(minIdx) };
      }

      const members = await SectMember.find(filter).select('characterId').lean();
      if (members.length === 0) return;

      const characters = await Character.find({
        _id: { $in: members.map(m => m.characterId) }
      }).select('userId').lean();

      const redis = getRedis();
      const io = getIO();
      const seen = new Set<string>();

      for (const char of characters) {
        const uid = char.userId.toString();
        if (seen.has(uid)) continue;
        seen.add(uid);
        const socketIds = await redis.smembers(`user:${uid}:sockets`);
        for (const sid of socketIds) {
          io.to(sid).emit('notification:update', { type: 'sect', count: 1 });
        }
      }
    } catch (e) {
      console.error('[Sect] Failed to notify members:', e);
    }
  }

  // ─── 获取玩家宗门信息（轻量，用于前端判断）────────────
  async getMySect(characterId: mongoose.Types.ObjectId) {
    const member = await SectMember.findOne({ characterId });
    if (!member) return { inSect: false };
    const sect = await Sect.findById(member.sectId).lean();
    if (!sect) return { inSect: false };

    // 长老/宗主可见待审批数量
    let pendingCount = 0;
    const roleOrder = ['member', 'elite', 'elder', 'leader'];
    if (roleOrder.indexOf(member.role) >= roleOrder.indexOf('elder')) {
      pendingCount = sect.pendingApplications?.length || 0;
    }

    return {
      inSect: true,
      pendingCount,
      sect: {
        _id: sect._id,
        name: sect.name,
        level: sect.level,
        role: member.role,
        contribution: member.contribution,
        weekContribution: member.weekContribution,
        joinMode: sect.joinMode,
        maxMembers: sect.maxMembers,
        facilities: sect.facilities,
      },
    };
  }
}

export const sectService = new SectService();
