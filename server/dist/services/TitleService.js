"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.titleService = exports.TitleService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const CharacterTitle_1 = require("../models/CharacterTitle");
const models_1 = require("../models");
const titles_1 = require("../data/titles");
const MailService_1 = require("./MailService");
const middleware_1 = require("../middleware");
const NotificationService_1 = require("./NotificationService");
class TitleService {
    /**
     * 获取全部称号配置（含玩家拥有状态）
     */
    async getAllTitleStatus(characterId) {
        const ownedTitles = await CharacterTitle_1.CharacterTitle.find({ characterId }).lean();
        const ownedMap = new Map(ownedTitles.map(t => [t.titleId, t]));
        const character = await models_1.Character.findById(characterId).select('activeTitle').lean();
        return titles_1.TITLE_CONFIGS.map(cfg => {
            const owned = ownedMap.get(cfg.id);
            const isExpired = owned?.expiresAt && new Date() > owned.expiresAt;
            return {
                id: cfg.id,
                name: cfg.name,
                description: cfg.description,
                type: cfg.type,
                color: cfg.color || 'white',
                effects: cfg.effects,
                duration: cfg.duration,
                owned: !!owned && !isExpired,
                isActive: character?.activeTitle === cfg.id && !isExpired,
                expiresAt: owned?.expiresAt?.getTime() || null,
                obtainedAt: owned?.obtainedAt?.getTime() || null,
            };
        });
    }
    /**
     * 获取玩家已拥有称号列表
     */
    async getOwnedTitles(characterId) {
        const now = new Date();
        const owned = await CharacterTitle_1.CharacterTitle.find({
            characterId,
            $or: [
                { expiresAt: { $exists: false } },
                { expiresAt: null },
                { expiresAt: { $gt: now } },
            ],
        }).lean();
        return owned.map(t => {
            const cfg = titles_1.TITLE_CONFIG_MAP[t.titleId];
            return {
                id: t.titleId,
                name: cfg?.name || t.titleId,
                color: cfg?.color || 'white',
                effects: cfg?.effects || [],
                type: cfg?.type || 'permanent',
                isActive: t.isActive,
                expiresAt: t.expiresAt?.getTime() || null,
                obtainedAt: t.obtainedAt.getTime(),
            };
        });
    }
    /**
     * 获取当前激活称号的效果
     */
    async getActiveTitleEffects(characterId) {
        const character = await models_1.Character.findById(characterId).select('activeTitle').lean();
        if (!character?.activeTitle)
            return [];
        const activeTitle = await CharacterTitle_1.CharacterTitle.findOne({
            characterId,
            titleId: character.activeTitle,
            isActive: true,
            $or: [
                { expiresAt: { $exists: false } },
                { expiresAt: null },
                { expiresAt: { $gt: new Date() } },
            ],
        }).lean();
        if (!activeTitle)
            return [];
        const cfg = titles_1.TITLE_CONFIG_MAP[character.activeTitle];
        return cfg?.effects || [];
    }
    /**
     * 获取当前激活的称号ID（检查过期）
     */
    async getActiveTitleId(characterId) {
        const character = await models_1.Character.findById(characterId).select('activeTitle').lean();
        if (!character?.activeTitle)
            return null;
        const activeTitle = await CharacterTitle_1.CharacterTitle.findOne({
            characterId,
            titleId: character.activeTitle,
            isActive: true,
            $or: [
                { expiresAt: { $exists: false } },
                { expiresAt: null },
                { expiresAt: { $gt: new Date() } },
            ],
        }).lean();
        if (!activeTitle) {
            // 称号已过期，清除缓存
            await models_1.Character.updateOne({ _id: characterId }, { $set: { activeTitle: null } });
            return null;
        }
        return character.activeTitle;
    }
    /**
     * 激活称号
     */
    async activateTitle(characterId, titleId) {
        // 检查是否拥有该称号
        const now = new Date();
        const title = await CharacterTitle_1.CharacterTitle.findOne({
            characterId,
            titleId,
            $or: [
                { expiresAt: { $exists: false } },
                { expiresAt: null },
                { expiresAt: { $gt: now } },
            ],
        });
        if (!title) {
            throw new middleware_1.AppError(4001, '未拥有该称号');
        }
        // 检查互斥组
        const targetCfg = (0, titles_1.getTitleConfig)(titleId);
        if (targetCfg?.mutuallyExclusiveGroup) {
            const groupTitles = await CharacterTitle_1.CharacterTitle.find({
                characterId,
                isActive: true,
                titleId: { $ne: titleId },
            }).lean();
            for (const t of groupTitles) {
                const cfg = (0, titles_1.getTitleConfig)(t.titleId);
                if (cfg?.mutuallyExclusiveGroup === targetCfg.mutuallyExclusiveGroup) {
                    // 同组其他称号解除激活
                    await CharacterTitle_1.CharacterTitle.updateOne({ _id: t._id }, { $set: { isActive: false } });
                }
            }
        }
        // 解除当前所有活跃称号
        await CharacterTitle_1.CharacterTitle.updateMany({ characterId, isActive: true }, { $set: { isActive: false } });
        // 激活新称号
        title.isActive = true;
        await title.save();
        // 更新角色缓存字段
        await models_1.Character.updateOne({ _id: characterId }, { $set: { activeTitle: titleId } });
        return { titleId, name: targetCfg?.name || titleId };
    }
    /**
     * 解除当前激活称号
     */
    async deactivateTitle(characterId) {
        await CharacterTitle_1.CharacterTitle.updateMany({ characterId, isActive: true }, { $set: { isActive: false } });
        await models_1.Character.updateOne({ _id: characterId }, { $set: { activeTitle: null } });
        return { success: true };
    }
    /**
     * 授予称号核心逻辑
     * @returns 是否为新获得称号
     */
    async grantTitle(characterId, titleId) {
        const cfg = (0, titles_1.getTitleConfig)(titleId);
        if (!cfg)
            return { isNew: false, titleConfig: undefined };
        const now = new Date();
        // 检查是否已拥有
        const existing = await CharacterTitle_1.CharacterTitle.findOne({
            characterId,
            titleId,
            $or: [
                { expiresAt: { $exists: false } },
                { expiresAt: null },
                { expiresAt: { $gt: now } },
            ],
        });
        if (existing) {
            // 已拥有：限时称号续期（不叠加）
            if (cfg.type === 'timed' && cfg.duration) {
                const newExpiry = new Date(now.getTime() + cfg.duration * 1000);
                existing.expiresAt = newExpiry;
                await existing.save();
            }
            return { isNew: false, titleConfig: cfg };
        }
        // 新称号
        const expiresAt = cfg.type === 'timed' && cfg.duration
            ? new Date(now.getTime() + cfg.duration * 1000)
            : undefined;
        // 如果已存在过期记录，更新它而不是新建
        const expiredRecord = await CharacterTitle_1.CharacterTitle.findOne({ characterId, titleId });
        if (expiredRecord) {
            expiredRecord.obtainedAt = now;
            expiredRecord.expiresAt = expiresAt;
            expiredRecord.isActive = false;
            await expiredRecord.save();
        }
        else {
            await new CharacterTitle_1.CharacterTitle({
                characterId,
                titleId,
                obtainedAt: now,
                expiresAt,
                isActive: false,
            }).save();
        }
        // 发送通知（通过 notificationService 广播）
        try {
            NotificationService_1.notificationService.sendNotification(characterId.toString(), {
                type: 'title_unlocked',
                title: '称号获得',
                message: `恭喜获得称号【${cfg.name}】`,
                data: { titleId, titleName: cfg.name },
            });
        }
        catch {
            // 通知失败不影响主流程
        }
        return { isNew: true, titleConfig: cfg };
    }
    /**
     * 通知客户端弹出称号获得动画
     */
    async notifyTitleUnlocked(characterId, titleId) {
        const cfg = (0, titles_1.getTitleConfig)(titleId);
        if (!cfg)
            return;
        try {
            NotificationService_1.notificationService.sendNotification(characterId.toString(), {
                type: 'title_unlocked',
                title: '新称号',
                message: JSON.stringify({
                    titleId: cfg.id,
                    titleName: cfg.name,
                    color: cfg.color || 'white',
                    effects: cfg.effects,
                }),
                data: { titleId: cfg.id, titleName: cfg.name },
            });
        }
        catch {
            // ignore
        }
    }
    // ========== 检查 & 自动授予方法 ==========
    /**
     * 突破后检查境界称号
     */
    async checkRealmTitles(characterId, realm) {
        const realmTitleMap = {
            '筑基': ['realm_zhuji'],
            '金丹': ['realm_jindan'],
            '元婴': ['realm_yuanying'],
            '化神': ['realm_huashen'],
            '炼虚': ['realm_lianxu'],
            '合体': ['realm_heti'],
            '大乘': ['realm_dacheng'],
            '渡劫': ['realm_dujie'],
            '仙尊': ['realm_xianzun'],
            '圣尊': ['realm_shengzun'],
            '道尊': ['realm_daozun'],
        };
        const titleIds = realmTitleMap[realm];
        if (!titleIds)
            return [];
        const results = [];
        for (const titleId of titleIds) {
            const result = await this.grantTitle(characterId, titleId);
            if (result.isNew) {
                await this.notifyTitleUnlocked(characterId, titleId);
                results.push(titleId);
            }
        }
        return results;
    }
    /**
     * 检查斩仙台称号
     */
    async checkArenaTitles(characterId, wins, totalMatches) {
        const newTitles = [];
        if (wins >= 50) {
            const r = await this.grantTitle(characterId, 'arena_50wins');
            if (r.isNew) {
                newTitles.push('arena_50wins');
                await this.notifyTitleUnlocked(characterId, 'arena_50wins');
            }
        }
        else if (wins >= 10) {
            const r = await this.grantTitle(characterId, 'arena_10wins');
            if (r.isNew) {
                newTitles.push('arena_10wins');
                await this.notifyTitleUnlocked(characterId, 'arena_10wins');
            }
        }
        if (totalMatches >= 30) {
            const winRate = wins / totalMatches;
            if (winRate >= 0.8) {
                const r = await this.grantTitle(characterId, 'arena_winrate');
                if (r.isNew) {
                    newTitles.push('arena_winrate');
                    await this.notifyTitleUnlocked(characterId, 'arena_winrate');
                }
            }
        }
        return newTitles;
    }
    /**
     * 检查通天塔称号
     */
    async checkTowerTitles(characterId, highestFloor) {
        const newTitles = [];
        const checks = [
            { floor: 200, titleId: 'tower_200' },
            { floor: 100, titleId: 'tower_100' },
            { floor: 50, titleId: 'tower_50' },
        ];
        for (const check of checks) {
            if (highestFloor >= check.floor) {
                const result = await this.grantTitle(characterId, check.titleId);
                if (result.isNew) {
                    newTitles.push(check.titleId);
                    await this.notifyTitleUnlocked(characterId, check.titleId);
                }
            }
        }
        return newTitles;
    }
    /**
     * 检查功法收集称号
     */
    async checkCollectionTitles(characterId, uniqueSkillCount) {
        const newTitles = [];
        const checks = [
            { count: 999, titleId: 'collect_all' }, // all = 需要总功法数
            { count: 30, titleId: 'collect_30' },
            { count: 10, titleId: 'collect_10' },
        ];
        // 先检查总功法数
        const totalSkillTypes = await this.getTotalSkillTypes();
        const adjustedChecks = checks.map(c => {
            if (c.titleId === 'collect_all') {
                return { ...c, count: totalSkillTypes };
            }
            return c;
        });
        for (const check of adjustedChecks) {
            if (uniqueSkillCount >= check.count) {
                const result = await this.grantTitle(characterId, check.titleId);
                if (result.isNew) {
                    newTitles.push(check.titleId);
                    await this.notifyTitleUnlocked(characterId, check.titleId);
                }
            }
        }
        return newTitles;
    }
    /**
     * 检查装备收集称号
     */
    async checkEquipmentTitles(characterId) {
        const newTitles = [];
        const equippedItems = await models_1.Equipment.find({ characterId, isEquipped: true }).lean();
        if (equippedItems.length < 8)
            return newTitles; // 不全就不算
        const qualityOrder = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色'];
        const minQuality = equippedItems.reduce((min, item) => {
            const idx = qualityOrder.indexOf(item.quality);
            return idx < min ? idx : min;
        }, qualityOrder.length - 1);
        if (minQuality >= qualityOrder.indexOf('金色')) {
            const r = await this.grantTitle(characterId, 'equip_gold');
            if (r.isNew) {
                newTitles.push('equip_gold');
                await this.notifyTitleUnlocked(characterId, 'equip_gold');
            }
        }
        if (minQuality >= qualityOrder.indexOf('紫色')) {
            const r = await this.grantTitle(characterId, 'equip_purple');
            if (r.isNew) {
                if (!newTitles.includes('equip_purple'))
                    newTitles.push('equip_purple');
                await this.notifyTitleUnlocked(characterId, 'equip_purple');
            }
        }
        return newTitles;
    }
    /**
     * 服务端启动时收集全部功法种类数
     */
    getTotalSkillTypes() {
        try {
            // 尝试从 types/game 读取 ALL_SKILLS 数量
            const { ALL_SKILLS } = require('../types/game');
            if (Array.isArray(ALL_SKILLS))
                return ALL_SKILLS.length;
            if (typeof ALL_SKILLS === 'object')
                return Object.keys(ALL_SKILLS).length;
        }
        catch {
            // fallback
        }
        return 50; // 默认值
    }
    // ========== 限时称号管理 ==========
    /**
     * 玩家登录时检查过期称号
     */
    async checkExpiredOnLogin(characterId) {
        const now = new Date();
        const expired = await CharacterTitle_1.CharacterTitle.find({
            characterId,
            expiresAt: { $lt: now, $exists: true, $ne: null },
            isActive: true,
        }).lean();
        for (const title of expired) {
            const cfg = titles_1.TITLE_CONFIG_MAP[title.titleId];
            if (cfg) {
                // 发送到期通知
                try {
                    await MailService_1.mailService.sendMail(characterId, '称号已到期', `你的称号【${cfg.name}】已到期，期待你再次获得！`, []);
                }
                catch { /* ignore */ }
            }
            // 移除过期称号
            await CharacterTitle_1.CharacterTitle.deleteOne({ _id: title._id });
        }
        if (expired.length > 0) {
            // 如果当前激活的称号过期了，清除缓存
            const activeTitle = await models_1.Character.findById(characterId).select('activeTitle').lean();
            if (activeTitle?.activeTitle) {
                const stillActive = expired.some(t => t.titleId === activeTitle.activeTitle);
                if (stillActive) {
                    await models_1.Character.updateOne({ _id: characterId }, { $set: { activeTitle: null } });
                }
            }
        }
        // 检查即将到期的称号（3天内）
        const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
        const expiringSoon = await CharacterTitle_1.CharacterTitle.find({
            characterId,
            expiresAt: { $gt: now, $lt: threeDaysLater, $exists: true, $ne: null },
        }).lean();
        for (const title of expiringSoon) {
            const cfg = titles_1.TITLE_CONFIG_MAP[title.titleId];
            if (cfg) {
                try {
                    await MailService_1.mailService.sendMail(characterId, '称号到期提醒', `你的称号【${cfg.name}】将在3天后到期，请及时享受称号效果！`, []);
                }
                catch { /* ignore */ }
            }
        }
        return { removedCount: expired.length, expiringCount: expiringSoon.length };
    }
    /**
     * 服务端定时任务：扫描所有过期称号
     */
    async processAllExpiredTitles() {
        const now = new Date();
        const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
        let removeCount = 0;
        let remindCount = 0;
        // 1. 处理已过期的称号
        const expiredTitles = await CharacterTitle_1.CharacterTitle.find({
            expiresAt: { $lt: now, $exists: true, $ne: null },
        }).lean();
        for (const title of expiredTitles) {
            const cfg = titles_1.TITLE_CONFIG_MAP[title.titleId];
            if (cfg) {
                try {
                    await MailService_1.mailService.sendMail(title.characterId, '称号已到期', `你的称号【${cfg.name}】已到期，期待你再次获得！`, []);
                }
                catch { /* ignore */ }
            }
            await CharacterTitle_1.CharacterTitle.deleteOne({ _id: title._id });
            removeCount++;
        }
        // 清除过期激活缓存
        const expiredIds = expiredTitles.filter(t => t.isActive).map(t => t.characterId);
        if (expiredIds.length > 0) {
            await models_1.Character.updateMany({ _id: { $in: expiredIds } }, { $set: { activeTitle: null } });
        }
        // 2. 发送到期前3天提醒（只发送一次，用标志字段避免重复）
        const expiringSoon = await CharacterTitle_1.CharacterTitle.find({
            expiresAt: { $gt: now, $lt: threeDaysLater, $exists: true, $ne: null },
        }).lean();
        for (const title of expiringSoon) {
            const cfg = titles_1.TITLE_CONFIG_MAP[title.titleId];
            if (cfg) {
                try {
                    await MailService_1.mailService.sendMail(title.characterId, '称号到期提醒', `你的称号【${cfg.name}】将在3天后到期，请及时享受称号效果！`, []);
                    remindCount++;
                }
                catch { /* ignore */ }
            }
        }
        return { removedCount: removeCount, remindedCount: remindCount };
    }
    // ========== 宗门等级排行称号 ==========
    /**
     * 检查宗门等级排行前三，授予相应称号
     * 第1名 → 天下第一宗（sect_champion）
     * 第2名 → 威震四方（sect_top3）
     * 第3名 → 名动一方（sect_top10）
     * 每日定时运行，自动清理排名下降者的称号
     */
    async checkSectLevelTitles() {
        const SECT_TITLE_IDS = ['sect_champion', 'sect_top3', 'sect_top10'];
        // 获取等级排行前三的宗门
        const topSects = await models_1.Sect.find({})
            .sort({ level: -1, exp: -1 })
            .limit(3)
            .lean();
        const rankTitleMap = {
            1: 'sect_champion',
            2: 'sect_top3',
            3: 'sect_top10',
        };
        const targetMemberIds = new Set();
        // 授予称号给前三宗门的所有成员
        for (let i = 0; i < topSects.length; i++) {
            const sect = topSects[i];
            const rank = i + 1;
            const titleId = rankTitleMap[rank];
            if (!titleId)
                continue;
            const members = await models_1.SectMember.find({ sectId: sect._id }).lean();
            for (const member of members) {
                targetMemberIds.add(member.characterId.toString());
                const result = await this.grantTitle(member.characterId, titleId);
                if (result.isNew) {
                    await this.notifyTitleUnlocked(member.characterId, titleId);
                }
            }
        }
        // 清理排名下降者的称号（不再属于前三宗门的人）
        const removed = await CharacterTitle_1.CharacterTitle.deleteMany({
            titleId: { $in: SECT_TITLE_IDS },
            characterId: { $nin: [...targetMemberIds].map(id => new mongoose_1.default.Types.ObjectId(id)) },
        });
        if (removed.deletedCount > 0) {
            // 清除可能缓存的已激活称号
            await models_1.Character.updateMany({ activeTitle: { $in: SECT_TITLE_IDS } }, { $set: { activeTitle: null } });
        }
        return {
            granted: topSects.map((s, i) => ({ sectName: s.name, rank: i + 1 })),
            removedCount: removed.deletedCount,
        };
    }
    /**
     * 玩家加入宗门时，立即检查并授予对应排行称号
     */
    async grantSectTitleBySect(characterId, sectId) {
        const sect = await models_1.Sect.findById(sectId).lean();
        if (!sect)
            return;
        const higherRanked = await models_1.Sect.countDocuments({
            $or: [
                { level: { $gt: sect.level } },
                { level: sect.level, exp: { $gt: sect.exp } },
            ],
        });
        const rank = higherRanked + 1;
        if (rank > 3)
            return;
        const rankTitleMap = {
            1: 'sect_champion',
            2: 'sect_top3',
            3: 'sect_top10',
        };
        const titleId = rankTitleMap[rank];
        if (!titleId)
            return;
        const result = await this.grantTitle(characterId, titleId);
        if (result.isNew) {
            await this.notifyTitleUnlocked(characterId, titleId);
        }
    }
}
exports.TitleService = TitleService;
exports.titleService = new TitleService();
//# sourceMappingURL=TitleService.js.map