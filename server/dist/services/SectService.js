"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sectService = void 0;
const models_1 = require("../models");
const middleware_1 = require("../middleware");
const TitleService_1 = require("./TitleService");
const AchievementService_1 = require("./AchievementService");
const REALM_ORDER = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '仙尊', '圣尊', '道尊'];
// Sect level config: [exp, spiritStones]
const SECT_LEVEL_CONFIG = [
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
function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function weekStr() {
    const d = new Date();
    const start = new Date(d);
    start.setDate(d.getDate() - d.getDay() + 1);
    return `${start.getFullYear()}-W${String(Math.ceil((start.getTime() - new Date(start.getFullYear(), 0, 1).getTime()) / 604800000)).padStart(2, '0')}`;
}
/** 每日从任务池中随机选5个，结果基于角色ID和日期确定（同角色同天结果一致） */
function getDailyMissionIds(characterId) {
    const seed = todayStr() + characterId;
    let hash = 0;
    for (const c of seed) {
        hash = ((hash << 5) - hash) + c.charCodeAt(0);
        hash |= 0;
    }
    hash = Math.abs(hash);
    const allIds = DAILY_MISSIONS.map(m => m.id);
    const selected = [];
    const remaining = [...allIds];
    for (let i = 0; i < 5 && remaining.length > 0; i++) {
        const idx = hash % remaining.length;
        hash = (hash * 1103515245 + 12345) & 0x7fffffff;
        selected.push(remaining[idx]);
        remaining.splice(idx, 1);
    }
    return selected;
}
function canRealmAccess(realm, minRealm) {
    return REALM_ORDER.indexOf(realm) >= REALM_ORDER.indexOf(minRealm);
}
class SectService {
    // ─── Logging ────────────────────────────────────────
    async addLog(sectId, type, operatorName, targetName = '', detail = '') {
        await models_1.SectLog.create({ sectId, type, operatorName, targetName, detail });
        // Trim to 100 entries per sect
        const count = await models_1.SectLog.countDocuments({ sectId });
        if (count > 100) {
            const oldest = await models_1.SectLog.find({ sectId }).sort({ createdAt: 1 }).limit(count - 100);
            if (oldest.length) {
                await models_1.SectLog.deleteMany({ _id: { $in: oldest.map(o => o._id) } });
            }
        }
    }
    // ─── Helper: Get sect & member info ─────────────────
    async getSectAndMember(sectId, characterId) {
        const [sect, member] = await Promise.all([
            models_1.Sect.findById(sectId),
            models_1.SectMember.findOne({ sectId, characterId }),
        ]);
        if (!sect)
            throw new middleware_1.AppError(9002, '宗门不存在');
        return { sect, member };
    }
    async requireMember(characterId) {
        const member = await models_1.SectMember.findOne({ characterId });
        if (!member)
            throw new middleware_1.AppError(9009, '未加入宗门');
        return member;
    }
    async requireRole(sectId, characterId, minRole) {
        const member = await models_1.SectMember.findOne({ sectId, characterId });
        if (!member)
            throw new middleware_1.AppError(9009, '未加入宗门');
        const roleOrder = ['member', 'elite', 'elder', 'leader'];
        if (roleOrder.indexOf(member.role) < roleOrder.indexOf(minRole)) {
            throw new middleware_1.AppError(9006, '权限不足');
        }
        return member;
    }
    // ─── 创建宗门 ─────────────────────────────────────
    async createSect(characterId, name, realm, spiritStones, characterName) {
        if (!canRealmAccess(realm, '筑基'))
            throw new middleware_1.AppError(9015, '境界不足，需要筑基一重以上');
        if (spiritStones < 1000)
            throw new middleware_1.AppError(9016, '灵石不足，创建宗门需要 1000 灵石');
        const existing = await models_1.SectMember.findOne({ characterId });
        if (existing)
            throw new middleware_1.AppError(9008, '已加入其他宗门');
        const existingName = await models_1.Sect.findOne({ name });
        if (existingName)
            throw new middleware_1.AppError(9001, '宗门名称已存在');
        const sect = await models_1.Sect.create({
            name,
            leaderId: characterId,
            maxMembers: 15,
            pendingApplications: [],
        });
        await models_1.SectMember.create({
            sectId: sect._id,
            characterId,
            role: 'leader',
            contribution: 0,
            joinedAt: new Date(),
        });
        await models_1.Character.findByIdAndUpdate(characterId, {
            $inc: { spiritStones: -1000 },
            sectId: sect._id,
        });
        await this.addLog(sect._id, 'create', characterName, '', `创建宗门「${name}」`);
        return { sect };
    }
    // ─── 宗门列表 ─────────────────────────────────────
    async getSectList(page = 1, pageSize = 20, search = '') {
        const filter = {};
        if (search)
            filter.name = { $regex: search, $options: 'i' };
        const [sects, total] = await Promise.all([
            models_1.Sect.find(filter)
                .sort({ level: -1, exp: -1 })
                .skip((page - 1) * pageSize)
                .limit(pageSize)
                .lean(),
            models_1.Sect.countDocuments(filter),
        ]);
        const sectsWithInfo = await Promise.all(sects.map(async (s) => {
            const leader = await models_1.Character.findById(s.leaderId).select('name realm realmLevel');
            const memberCount = await models_1.SectMember.countDocuments({ sectId: s._id });
            return { ...s, leaderName: leader?.name || '未知', leaderRealm: leader ? `${leader.realm}${leader.realmLevel}重` : '', memberCount };
        }));
        return { list: sectsWithInfo, total, page, pageSize };
    }
    // ─── 宗门详情 ─────────────────────────────────────
    async getSectInfo(sectIdStr, characterId) {
        const sect = await models_1.Sect.findById(sectIdStr);
        if (!sect)
            throw new middleware_1.AppError(9002, '宗门不存在');
        const members = await models_1.SectMember.find({ sectId: sect._id }).sort({ role: 1, contribution: -1 }).lean();
        const characterIds = members.map(m => m.characterId);
        const characters = await models_1.Character.find({ _id: { $in: characterIds } }).select('name realm realmLevel lastOnlineAt totalPower').lean();
        const charMap = new Map(characters.map(c => [c._id.toString(), c]));
        const membersWithInfo = members.map(m => {
            const ch = charMap.get(m.characterId.toString());
            return {
                characterId: m.characterId,
                role: m.role,
                contribution: m.contribution,
                weekContribution: m.weekContribution,
                joinedAt: m.joinedAt,
                lastActiveAt: m.lastActiveAt,
                name: ch?.name || '未知',
                realm: ch ? `${ch.realm}${ch.realmLevel}重` : '',
                totalPower: ch?.totalPower || 0,
                isOnline: ch ? (Date.now() - new Date(ch.lastOnlineAt).getTime() < 300000) : false,
                offlineDays: ch ? Math.floor((Date.now() - new Date(ch.lastOnlineAt).getTime()) / 86400000) : 0,
            };
        });
        const recentLogs = await models_1.SectLog.find({ sectId: sect._id }).sort({ createdAt: -1 }).limit(20).lean();
        return { sect, members: membersWithInfo, recentLogs };
    }
    // ─── 申请加入 ─────────────────────────────────────
    async applyJoin(characterId, sectIdStr, realm, characterName) {
        if (!canRealmAccess(realm, '筑基'))
            throw new middleware_1.AppError(9015, '境界不足，需要筑基一重以上');
        const existing = await models_1.SectMember.findOne({ characterId });
        if (existing)
            throw new middleware_1.AppError(9008, '已加入其他宗门');
        // Check leave cooldown
        const char = await models_1.Character.findById(characterId);
        if (char?.sectLeaveAt) {
            const hoursSinceLeft = (Date.now() - new Date(char.sectLeaveAt).getTime()) / 3600000;
            if (hoursSinceLeft < 1 / 60)
                throw new middleware_1.AppError(9010, '退出宗门后1分钟后可加入新宗门');
        }
        const sect = await models_1.Sect.findById(sectIdStr);
        if (!sect)
            throw new middleware_1.AppError(9002, '宗门不存在');
        const memberCount = await models_1.SectMember.countDocuments({ sectId: sect._id });
        if (memberCount >= sect.maxMembers)
            throw new middleware_1.AppError(9007, '成员已满');
        // Remove from other pending lists
        await models_1.Sect.updateMany({ pendingApplications: characterId }, { $pull: { pendingApplications: characterId } });
        if (sect.joinMode === 'direct') {
            await this.approveJoinInternal(sect, characterId, characterName);
            return { autoApproved: true, sect: { name: sect.name, _id: sect._id } };
        }
        else {
            await models_1.Sect.findByIdAndUpdate(sect._id, { $addToSet: { pendingApplications: characterId } });
            return { autoApproved: false };
        }
    }
    async approveJoinInternal(sect, characterId, characterName) {
        const memberCount = await models_1.SectMember.countDocuments({ sectId: sect._id });
        if (memberCount >= sect.maxMembers)
            throw new middleware_1.AppError(9007, '成员已满');
        await models_1.SectMember.create({
            sectId: sect._id,
            characterId,
            role: 'member',
            joinedAt: new Date(),
            lastActiveAt: new Date(),
        });
        await models_1.Character.findByIdAndUpdate(characterId, { sectId: sect._id, sectLeaveAt: null });
        await this.addLog(sect._id, 'join', characterName, characterName, `${characterName} 加入了宗门`);
        // 立即检查并授予宗门排行称号
        await TitleService_1.titleService.grantSectTitleBySect(characterId, sect._id);
        // 成就追踪：加入宗门
        try {
            await AchievementService_1.achievementService.updateProgress(characterId.toString(), 'sect_join', 1);
        }
        catch (e) {
            console.error('[Achievement] Failed to update sect join:', e);
        }
    }
    // ─── 审批入宗 ─────────────────────────────────────
    async approveJoin(operatorId, targetCharacterId, sectId, operatorName) {
        await this.requireRole(sectId, operatorId, 'elder');
        const target = await models_1.Character.findById(targetCharacterId);
        if (!target)
            throw new middleware_1.AppError(2004, '角色不存在');
        // Check target hasn't joined another sect
        const existingMember = await models_1.SectMember.findOne({ characterId: target._id });
        if (existingMember) {
            await models_1.Sect.findByIdAndUpdate(sectId, { $pull: { pendingApplications: target._id } });
            throw new middleware_1.AppError(9008, '该角色已加入其他宗门');
        }
        const sect = await models_1.Sect.findById(sectId);
        if (!sect)
            throw new middleware_1.AppError(9002, '宗门不存在');
        await this.approveJoinInternal(sect, target._id, target.name);
        await models_1.Sect.findByIdAndUpdate(sectId, { $pull: { pendingApplications: target._id } });
        await this.addLog(sectId, 'approve', operatorName, target.name, `${operatorName} 批准了 ${target.name} 的入宗申请`);
        return { characterName: target.name };
    }
    // ─── 退出宗门 ─────────────────────────────────────
    async leaveSect(characterId, characterName) {
        const member = await this.requireMember(characterId);
        const sectId = member.sectId;
        if (member.role === 'leader')
            throw new middleware_1.AppError(9006, '宗主无法退出宗门，请先转让宗主或解散宗门');
        // 20% contribution loss
        const loss = Math.floor(member.contribution * 0.2);
        // Save leave time on character before deleting member record
        await models_1.Character.findByIdAndUpdate(characterId, {
            sectId: null,
            sectLeaveAt: new Date(),
        });
        // Remove the member record
        await models_1.SectMember.findByIdAndDelete(member._id);
        await this.addLog(sectId, 'leave', characterName, characterName, `${characterName} 退出宗门，损失 ${loss} 贡献`);
        return { contributionLoss: loss };
    }
    // ─── 踢出成员 ─────────────────────────────────────
    async kickMember(operatorId, targetId, sectId, operatorName) {
        const operator = await this.requireRole(sectId, operatorId, 'elder');
        const targetMember = await models_1.SectMember.findOne({ sectId, characterId: targetId });
        if (!targetMember)
            throw new middleware_1.AppError(9009, '目标未加入宗门');
        if (targetMember.role === 'leader')
            throw new middleware_1.AppError(9006, '无法踢出宗主');
        const roleOrder = ['member', 'elite', 'elder', 'leader'];
        if (roleOrder.indexOf(targetMember.role) >= roleOrder.indexOf(operator.role)) {
            throw new middleware_1.AppError(9006, '无法踢出同等级或更高级别的成员');
        }
        // Check kick cooldown (30 min) - skip if offline > 14 days
        const targetChar = await models_1.Character.findById(targetId);
        const offlineDays = targetChar ? (Date.now() - new Date(targetChar.lastOnlineAt).getTime()) / 86400000 : 0;
        if (offlineDays < 14) {
            const recentKicks = await models_1.SectLog.countDocuments({
                sectId, type: 'kick', operatorName, createdAt: { $gte: new Date(Date.now() - 1800000) },
            });
            if (recentKicks > 0)
                throw new middleware_1.AppError(9012, '踢人冷却中，30分钟后再试');
        }
        await Promise.all([
            models_1.SectMember.findByIdAndDelete(targetMember._id),
            models_1.Character.findByIdAndUpdate(targetId, { sectId: null, sectLeaveAt: new Date() }),
        ]);
        await this.addLog(sectId, 'kick', operatorName, targetChar?.name || '未知', `${operatorName} 踢出了 ${targetChar?.name || '未知'}`);
        return {};
    }
    // ─── 转让宗主 ─────────────────────────────────────
    async transferLeader(leaderId, targetId, sectId, leaderName) {
        await this.requireRole(sectId, leaderId, 'leader');
        const targetMember = await models_1.SectMember.findOne({ sectId, characterId: targetId });
        if (!targetMember)
            throw new middleware_1.AppError(9009, '目标未加入宗门');
        if (targetMember.role !== 'elder' && targetMember.role !== 'elite') {
            throw new middleware_1.AppError(9006, '只能转让给长老或精英');
        }
        await Promise.all([
            models_1.SectMember.findOneAndUpdate({ sectId, characterId: leaderId }, { role: 'elder' }),
            models_1.SectMember.findOneAndUpdate({ sectId, characterId: targetId }, { role: 'leader' }),
            models_1.Sect.findByIdAndUpdate(sectId, { leaderId: targetId }),
        ]);
        const targetChar = await models_1.Character.findById(targetId);
        await this.addLog(sectId, 'transfer', leaderName, targetChar?.name || '未知', `${leaderName} 将宗主之位转让给 ${targetChar?.name || '未知'}`);
        return { newLeaderName: targetChar?.name || '未知' };
    }
    // ─── 解散宗门 ─────────────────────────────────────
    async dismissSect(leaderId, sectId, leaderName) {
        const sect = await models_1.Sect.findById(sectId);
        if (!sect)
            throw new middleware_1.AppError(9002, '宗门不存在');
        if (sect.leaderId.toString() !== leaderId.toString())
            throw new middleware_1.AppError(9006, '仅宗主可解散宗门');
        const hoursSinceCreation = (Date.now() - new Date(sect.createdAt).getTime()) / 3600000;
        if (hoursSinceCreation < 24)
            throw new middleware_1.AppError(9011, '创建后24小时内不可解散宗门');
        await this.addLog(sectId, 'dismiss', leaderName, '', `${leaderName} 解散了宗门`);
        // Remove all members and set sectId to null
        const members = await models_1.SectMember.find({ sectId });
        await Promise.all([
            models_1.Character.updateMany({ _id: { $in: members.map(m => m.characterId) } }, { sectId: null, sectLeaveAt: null }),
            models_1.SectMember.deleteMany({ sectId }),
            models_1.SectLog.deleteMany({ sectId }),
            models_1.SectMission.deleteMany({ sectId }),
            models_1.Sect.findByIdAndDelete(sectId),
        ]);
        return {};
    }
    // ─── 任免职位 ─────────────────────────────────────
    async appointRole(operatorId, targetId, sectId, newRole, operatorName) {
        const operator = await this.requireRole(sectId, operatorId, 'leader');
        const targetMember = await models_1.SectMember.findOne({ sectId, characterId: targetId });
        if (!targetMember)
            throw new middleware_1.AppError(9009, '目标未加入宗门');
        if (targetMember.role === 'leader')
            throw new middleware_1.AppError(9006, '无法修改宗主的职位');
        const validRoles = ['elder', 'elite', 'member'];
        if (!validRoles.includes(newRole))
            throw new middleware_1.AppError(1005, '无效的职位');
        // Check elder cap: 2 + level * 1
        if (newRole === 'elder') {
            const sect = await models_1.Sect.findById(sectId);
            if (!sect)
                throw new middleware_1.AppError(9002, '宗门不存在');
            const elderCount = await models_1.SectMember.countDocuments({ sectId, role: 'elder' });
            const maxElders = 2 + (sect.level || 1) * 1;
            if (elderCount >= maxElders)
                throw new middleware_1.AppError(9006, '长老数量已达上限');
        }
        // Check elite cap: level * 2
        if (newRole === 'elite') {
            const sect = await models_1.Sect.findById(sectId);
            if (!sect)
                throw new middleware_1.AppError(9002, '宗门不存在');
            const eliteCount = await models_1.SectMember.countDocuments({ sectId, role: 'elite' });
            const maxElites = (sect.level || 1) * 2;
            if (eliteCount >= maxElites)
                throw new middleware_1.AppError(9006, '精英数量已达上限');
        }
        await models_1.SectMember.findByIdAndUpdate(targetMember._id, { role: newRole });
        const targetChar = await models_1.Character.findById(targetId);
        await this.addLog(sectId, 'appoint', operatorName, targetChar?.name || '未知', `${operatorName} 将 ${targetChar?.name || '未知'} 任命为 ${newRole}`);
        return { targetName: targetChar?.name || '未知', newRole };
    }
    // ─── 宣言 ───────────────────────────────────────
    async updateDeclaration(operatorId, sectId, text) {
        await this.requireRole(sectId, operatorId, 'elder');
        if (text.length > 100)
            throw new middleware_1.AppError(1005, '宣言不能超过100字');
        await models_1.Sect.findByIdAndUpdate(sectId, { declaration: text });
        return {};
    }
    // ─── 切换加入模式 ─────────────────────────────────
    async toggleJoinMode(operatorId, sectId) {
        await this.requireRole(sectId, operatorId, 'elder');
        const sect = await models_1.Sect.findById(sectId);
        if (!sect)
            throw new middleware_1.AppError(9002, '宗门不存在');
        const newMode = sect.joinMode === 'approval' ? 'direct' : 'approval';
        await models_1.Sect.findByIdAndUpdate(sectId, { joinMode: newMode });
        return { joinMode: newMode };
    }
    // ─── 待审批列表 ───────────────────────────────────
    async getPendingApplications(sectId, operatorId) {
        await this.requireRole(sectId, operatorId, 'elder');
        const sect = await models_1.Sect.findById(sectId);
        if (!sect)
            throw new middleware_1.AppError(9002, '宗门不存在');
        const applicants = await models_1.Character.find({
            _id: { $in: sect.pendingApplications },
        }).select('name realm realmLevel totalPower').lean();
        return { applicants };
    }
    // ─── 日志 ────────────────────────────────────────
    async getLogs(sectId, characterId, page = 1, pageSize = 20) {
        await this.requireMember(characterId);
        const member = await models_1.SectMember.findOne({ sectId, characterId });
        if (!member)
            throw new middleware_1.AppError(9009, '未加入宗门');
        const [logs, total] = await Promise.all([
            models_1.SectLog.find({ sectId }).sort({ createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
            models_1.SectLog.countDocuments({ sectId }),
        ]);
        return { logs, total, page, pageSize };
    }
    // ─── 升级宗门 ─────────────────────────────────────
    async upgradeSect(operatorId, sectId, operatorName) {
        await this.requireRole(sectId, operatorId, 'elder');
        const sect = await models_1.Sect.findById(sectId);
        if (!sect)
            throw new middleware_1.AppError(9002, '宗门不存在');
        if (sect.level >= 10)
            throw new middleware_1.AppError(9003, '已达最大等级');
        const [reqExp, reqStones] = SECT_LEVEL_CONFIG[sect.level] || [0, 0];
        if (sect.exp < reqExp)
            throw new middleware_1.AppError(9004, '宗门经验不足');
        if (sect.spiritStones < reqStones)
            throw new middleware_1.AppError(9005, '宗门灵石不足');
        const newLevel = sect.level + 1;
        const newMaxMembers = 10 + newLevel * 5;
        await models_1.Sect.findByIdAndUpdate(sectId, {
            $set: { level: newLevel, maxMembers: newMaxMembers },
            $inc: { exp: -reqExp, spiritStones: -reqStones },
        });
        await this.addLog(sectId, 'upgrade', operatorName, '', `${operatorName} 将宗门升级到 ${newLevel} 级`);
        return { level: newLevel, maxMembers: newMaxMembers };
    }
    // ─── 设施升级 ─────────────────────────────────────
    async upgradeFacility(operatorId, sectId, facility, operatorName) {
        await this.requireRole(sectId, operatorId, 'elder');
        const sect = await models_1.Sect.findById(sectId);
        if (!sect)
            throw new middleware_1.AppError(9002, '宗门不存在');
        const validFacilities = ['spiritualVein'];
        if (!validFacilities.includes(facility))
            throw new middleware_1.AppError(1005, '无效的设施');
        const currentLevel = sect.facilities[facility];
        if (currentLevel >= 10)
            throw new middleware_1.AppError(9003, '设施已达最大等级');
        if (currentLevel >= sect.level)
            throw new middleware_1.AppError(9005, '宗门等级不足，无法继续升级设施');
        const cost = currentLevel * 5000 + 5000;
        if (sect.spiritStones < cost)
            throw new middleware_1.AppError(9005, `需要 ${cost} 灵石`);
        await models_1.Sect.findByIdAndUpdate(sectId, {
            $inc: { [`facilities.${facility}`]: 1, spiritStones: -cost },
        });
        const facilityNames = {
            spiritualVein: '灵脉',
        };
        await this.addLog(sectId, 'facilityUpgrade', operatorName, '', `${operatorName} 将${facilityNames[facility] || facility}升级到 ${currentLevel + 1} 级`);
        return { facility, level: currentLevel + 1 };
    }
    // ─── 捐献 ─────────────────────────────────────────
    async donate(characterId, sectId, amount, characterName, characterStones) {
        const member = await this.requireMember(characterId);
        if (member.sectId.toString() !== sectId.toString())
            throw new middleware_1.AppError(9009, '未加入宗门');
        if (amount <= 0)
            throw new middleware_1.AppError(1005, '捐献数量必须大于0');
        if (characterStones < amount)
            throw new middleware_1.AppError(9016, '灵石不足');
        const sect = await models_1.Sect.findById(sectId);
        if (!sect)
            throw new middleware_1.AppError(9002, '宗门不存在');
        const contribution = Math.floor(amount);
        // Deduct character stones first (with balance check), then credit sect
        const deducted = await models_1.Character.findOneAndUpdate({ _id: characterId, spiritStones: { $gte: amount } }, { $inc: { spiritStones: -amount } }, { new: true });
        if (!deducted)
            throw new middleware_1.AppError(9014, '灵石不足');
        await models_1.Sect.findByIdAndUpdate(sectId, { $inc: { spiritStones: amount } });
        await models_1.SectMember.findByIdAndUpdate(member._id, {
            $inc: { contribution, weekContribution: contribution },
            lastActiveAt: new Date(),
        });
        await this.addLog(sectId, 'donate', characterName, '', `${characterName} 捐献了 ${amount} 灵石，获得 ${contribution} 贡献`);
        // 更新每日任务#2（灵石捐献）进度
        await this.updateMissionProgress(characterId, 'daily', 2, amount);
        // 成就追踪：宗门贡献
        try {
            await AchievementService_1.achievementService.updateProgress(characterId.toString(), 'sect_contribute', contribution);
        }
        catch (e) {
            console.error('[Achievement] Failed to update sect contribute:', e);
        }
        return { contribution, spiritStonesAdded: amount };
    }
    // ─── 签到 ─────────────────────────────────────────
    async checkIn(characterId, sectId, characterName) {
        const member = await this.requireMember(characterId);
        const today = todayStr();
        if (member.dailyCheckInDate === today)
            throw new middleware_1.AppError(4001, '今日已签到');
        // Random reward
        const rand = Math.random();
        let reward;
        if (rand < 0.5) {
            reward = { type: 'spiritStones', value: 100 };
            await models_1.Character.findByIdAndUpdate(characterId, { $inc: { spiritStones: 100 } });
        }
        else if (rand < 0.8) {
            reward = { type: 'exp', value: 500 };
            await models_1.Character.findByIdAndUpdate(characterId, { $inc: { exp: 500 } });
        }
        else {
            reward = { type: 'material', value: '灵铁' };
            const c = await models_1.Character.findById(characterId);
            if (c) {
                const cur = c.pillInventory?.get('灵铁') || 0;
                c.pillInventory.set('灵铁', cur + 1);
                c.markModified('pillInventory');
                await c.save();
            }
        }
        await models_1.SectMember.findByIdAndUpdate(member._id, {
            $inc: { contribution: 5, weekContribution: 5 },
            dailyCheckInDate: today,
            lastActiveAt: new Date(),
        });
        // 宗门每日任务#3：宗门签到
        await this.updateMissionProgress(characterId, 'daily', 3, 1);
        return { contribution: 5, reward };
    }
    async getCheckInStatus(characterId, sectId) {
        const member = await models_1.SectMember.findOne({ sectId, characterId });
        if (!member)
            throw new middleware_1.AppError(9009, '未加入宗门');
        return { checkedIn: member.dailyCheckInDate === todayStr(), date: member.dailyCheckInDate };
    }
    // ─── 任务系统 ─────────────────────────────────────
    async getMissions(characterId, sectId) {
        await this.requireMember(characterId);
        const today = todayStr();
        const selectedIds = getDailyMissionIds(characterId.toString());
        const selectedConfigs = DAILY_MISSIONS.filter(cfg => selectedIds.includes(cfg.id));
        const existingMissions = await models_1.SectMission.find({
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
        const toCreate = [];
        for (const cfg of selectedConfigs) {
            if (!existingMissions.find(m => m.missionId === cfg.id)) {
                toCreate.push({ sectId, characterId, type: 'daily', missionId: cfg.id, refreshDate: today, target: cfg.target, progress: 0, claimed: false });
            }
        }
        if (toCreate.length)
            await models_1.SectMission.insertMany(toCreate);
        return { daily: dailyMissions };
    }
    async claimMission(characterId, sectId, missionId) {
        const member = await this.requireMember(characterId);
        const refreshDate = todayStr();
        const cfg = DAILY_MISSIONS.find(c => c.id === missionId);
        if (!cfg)
            throw new middleware_1.AppError(4001, '任务配置不存在');
        // 检查该任务是否为今日选中的任务
        const selectedIds = getDailyMissionIds(characterId.toString());
        if (!selectedIds.includes(missionId)) {
            throw new middleware_1.AppError(4001, '今日未刷新该任务');
        }
        const mission = await models_1.SectMission.findOne({ sectId, characterId, type: 'daily', missionId, refreshDate });
        if (!mission)
            throw new middleware_1.AppError(4001, '任务不存在');
        if (mission.claimed)
            throw new middleware_1.AppError(4001, '任务已领取');
        if (mission.progress < cfg.target)
            throw new middleware_1.AppError(4001, '任务未完成');
        await Promise.all([
            models_1.SectMission.findByIdAndUpdate(mission._id, { claimed: true }),
            models_1.SectMember.findByIdAndUpdate(member._id, {
                $inc: { contribution: cfg.contribution, weekContribution: cfg.contribution },
            }),
            models_1.Sect.findByIdAndUpdate(sectId, { $inc: { exp: cfg.sectExp } }),
        ]);
        return { contribution: cfg.contribution, sectExp: cfg.sectExp };
    }
    async updateMissionProgress(characterId, missionType, missionId, delta) {
        const member = await models_1.SectMember.findOne({ characterId });
        if (!member)
            return;
        const refreshDate = missionType === 'daily' ? todayStr() : weekStr();
        // Get target from config for $setOnInsert (upsert needs target set)
        const cfg = DAILY_MISSIONS.find(c => c.id === missionId);
        const target = cfg?.target || 1;
        await models_1.SectMission.findOneAndUpdate({ sectId: member.sectId, characterId, type: missionType, missionId, refreshDate }, { $inc: { progress: delta }, $setOnInsert: { target } }, { upsert: true });
    }
    // ─── 弹劾 ─────────────────────────────────────────
    async initiateImpeachment(initiatorId, sectId, initiatorName) {
        const initiator = await this.requireRole(sectId, initiatorId, 'elder');
        const sect = await models_1.Sect.findById(sectId);
        if (!sect)
            throw new middleware_1.AppError(9002, '宗门不存在');
        if (!sect.impeachment?.startedAt) {
            // Check cooldown
            const failedImpeachments = await models_1.SectLog.countDocuments({
                sectId, type: 'impeach_failed',
                createdAt: { $gte: new Date(Date.now() - 172800000) },
            });
            if (failedImpeachments > 0)
                throw new middleware_1.AppError(9013, '弹劾冷却中，48小时后再试');
        }
        // Check leader offline > 7 days
        const leader = await models_1.Character.findById(sect.leaderId);
        if (!leader)
            throw new middleware_1.AppError(2004, '宗主角色不存在');
        const offlineDays = (Date.now() - new Date(leader.lastOnlineAt).getTime()) / 86400000;
        if (offlineDays < 7)
            throw new middleware_1.AppError(4001, '宗主近期在线，无法发起弹劾');
        if (sect.impeachment?.startedAt)
            throw new middleware_1.AppError(9014, '弹劾进行中');
        await models_1.Sect.findByIdAndUpdate(sectId, {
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
    async voteImpeachment(voterId, sectId, vote, voterName) {
        const voter = await this.requireRole(sectId, voterId, 'elite');
        const sect = await models_1.Sect.findById(sectId);
        if (!sect)
            throw new middleware_1.AppError(9002, '宗门不存在');
        if (!sect.impeachment?.startedAt)
            throw new middleware_1.AppError(4001, '当前没有弹劾投票');
        const hoursElapsed = (Date.now() - new Date(sect.impeachment.startedAt).getTime()) / 3600000;
        if (hoursElapsed > 48) {
            // Expired
            await models_1.Sect.findByIdAndUpdate(sectId, { $unset: { impeachment: 1 } });
            throw new middleware_1.AppError(4001, '弹劾投票已过期');
        }
        const voterIdStr = voter._id.toString();
        const votesFor = sect.impeachment.votesFor.map(v => v.toString());
        const votesAgainst = sect.impeachment.votesAgainst.map(v => v.toString());
        if (votesFor.includes(voterIdStr) || votesAgainst.includes(voterIdStr)) {
            throw new middleware_1.AppError(4001, '已投过票');
        }
        const updateField = vote === 'for' ? 'impeachment.votesFor' : 'impeachment.votesAgainst';
        await models_1.Sect.findByIdAndUpdate(sectId, { $addToSet: { [updateField]: voter._id } });
        // Check if majority reached
        const updatedSect = await models_1.Sect.findById(sectId);
        if (!updatedSect?.impeachment)
            return { message: '投票成功，等待更多投票' };
        const eligibleVoters = await models_1.SectMember.countDocuments({
            sectId, role: { $in: ['elder', 'elite'] },
        });
        const totalVotes = updatedSect.impeachment.votesFor.length + updatedSect.impeachment.votesAgainst.length;
        const forVotes = updatedSect.impeachment.votesFor.length;
        if (forVotes > eligibleVoters / 2) {
            // Impeachment passes - transfer to highest contribution member
            const successors = await models_1.SectMember.find({ sectId, role: { $in: ['elder', 'elite', 'member'] } })
                .sort({ contribution: -1 }).limit(1);
            const newLeader = successors[0];
            if (newLeader) {
                await Promise.all([
                    models_1.SectMember.findOneAndUpdate({ sectId, characterId: sect.leaderId }, { role: 'member' }),
                    models_1.SectMember.findByIdAndUpdate(newLeader._id, { role: 'leader' }),
                    models_1.Sect.findByIdAndUpdate(sectId, { leaderId: newLeader.characterId, $unset: { impeachment: 1 } }),
                ]);
                await this.addLog(sectId, 'impeach_pass', voterName, '', '弹劾通过，宗主已变更');
                return { success: true, newLeaderId: newLeader.characterId };
            }
        }
        return { message: '投票成功' };
    }
    async getPrestigeLeaderboard() {
        const sects = await models_1.Sect.find({}).sort({ prestige: -1 }).limit(50).lean();
        const leaderIds = sects.map(s => s.leaderId);
        const leaders = await models_1.Character.find({ _id: { $in: leaderIds } }).select('name').lean();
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
    getShopItems() {
        return [
            { id: 1, name: '灵泉', description: '浇灌后缩减灵田草药生长时间10分钟', cost: 200, minSectLevel: 1 },
            { id: 2, name: '异火', description: '释放后缩减丹药炼制时间5分钟', cost: 300, minSectLevel: 1 },
        ];
    }
    async getShopList(characterId, sectId) {
        await this.requireMember(characterId);
        const sect = await models_1.Sect.findById(sectId);
        if (!sect)
            throw new middleware_1.AppError(9002, '宗门不存在');
        const items = this.getShopItems().filter(i => i.minSectLevel <= sect.level);
        return { items };
    }
    async buyShopItem(characterId, sectId, itemId, characterName) {
        const member = await this.requireMember(characterId);
        if (member.sectId.toString() !== sectId.toString())
            throw new middleware_1.AppError(9009, '未加入宗门');
        const sect = await models_1.Sect.findById(sectId);
        if (!sect)
            throw new middleware_1.AppError(9002, '宗门不存在');
        const items = this.getShopItems();
        const item = items.find(i => i.id === itemId);
        if (!item)
            throw new middleware_1.AppError(1005, '商品不存在');
        if (sect.level < item.minSectLevel)
            throw new middleware_1.AppError(9003, '宗门等级不足');
        if (member.contribution < item.cost)
            throw new middleware_1.AppError(4001, `贡献不足，需要 ${item.cost} 贡献`);
        // 扣除贡献，发放物品到 pillInventory
        const char = await models_1.Character.findById(characterId);
        if (!char)
            throw new middleware_1.AppError(2004, '角色不存在');
        const cur = char.pillInventory?.get(item.name) || 0;
        if (!char.pillInventory)
            char.pillInventory = new Map();
        char.pillInventory.set(item.name, cur + 1);
        char.markModified('pillInventory');
        await Promise.all([
            char.save(),
            models_1.SectMember.findByIdAndUpdate(member._id, { $inc: { contribution: -item.cost } }),
        ]);
        await this.addLog(sectId, 'shop', characterName, item.name, `${characterName} 在宗门商店购买了 ${item.name}，消耗 ${item.cost} 贡献`);
        return { itemName: item.name, cost: item.cost, remainingContribution: (member.contribution - item.cost) };
    }
    // ─── 灵脉加成 ─────────────────────────────────────
    async getCultivationBonus(characterId) {
        const member = await models_1.SectMember.findOne({ characterId });
        if (!member)
            return 0;
        const sect = await models_1.Sect.findById(member.sectId);
        if (!sect)
            return 0;
        return sect.facilities.spiritualVein * 0.1;
    }
    // ─── 获取玩家宗门信息（轻量，用于前端判断）────────────
    async getMySect(characterId) {
        const member = await models_1.SectMember.findOne({ characterId });
        if (!member)
            return { inSect: false };
        const sect = await models_1.Sect.findById(member.sectId).lean();
        if (!sect)
            return { inSect: false };
        return {
            inSect: true,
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
exports.sectService = new SectService();
//# sourceMappingURL=SectService.js.map