"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.characterService = exports.CharacterService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const models_1 = require("../models");
const AttributeService_1 = require("./AttributeService");
const ArenaService_1 = require("./ArenaService");
const TitleService_1 = require("./TitleService");
const SectService_1 = require("./SectService");
const BagService_1 = require("./BagService");
const middleware_1 = require("../middleware");
const redis_1 = require("../config/redis");
const game_1 = require("../types/game");
const game_2 = require("../types/game");
const titles_1 = require("../data/titles");
class CharacterService {
    /**
     * Create a new character
     */
    async createCharacter(userId, name, gender) {
        // Validate name - allow Chinese characters (2-8) or alphanumeric (4-16)
        const chineseRegex = /^[一-龥]{2,8}$/;
        const alphanumRegex = /^[a-zA-Z0-9]{4,16}$/;
        if (!chineseRegex.test(name) && !alphanumRegex.test(name)) {
            throw new middleware_1.AppError(2003, '角色名格式错误（中文2-8字或字母数字4-16位）');
        }
        // Check if user already has a character
        const existingCharacter = await models_1.Character.findOne({ userId: new mongoose_1.default.Types.ObjectId(userId) });
        if (existingCharacter) {
            throw new middleware_1.AppError(2004, '账号已有角色');
        }
        // Check name uniqueness
        const nameExists = await models_1.Character.findOne({ name });
        if (nameExists) {
            throw new middleware_1.AppError(2001, '角色名已存在');
        }
        // Create character
        const character = new models_1.Character({
            userId: new mongoose_1.default.Types.ObjectId(userId),
            name,
            gender,
            realm: '练气',
            realmLevel: 1,
            exp: 0,
            stamina: 1000,
            maxStamina: 1000,
            spiritStones: 0,
            bagCapacity: 100,
            currentHp: 100,
            maxHp: 100,
            lastOnlineAt: new Date(),
        });
        await character.save();
        // Initialize attribute records
        await AttributeService_1.attributeService.initAttributes(character._id);
        // Sync initial total power
        await AttributeService_1.attributeService.syncPower(character._id);
        // Unlock first map (灵雾林)
        const mapProgress = new models_1.MapProgress({
            characterId: character._id,
            mapId: 1,
            isUnlocked: true,
        });
        await mapProgress.save();
        // Create default skill scheme
        const scheme = new models_1.SkillScheme({
            characterId: character._id,
            schemeIndex: 1,
            name: '方案1',
            skillIds: [],
        });
        await scheme.save();
        return {
            characterId: character._id.toString(),
            name: character.name,
            gender: character.gender,
            realm: character.realm,
            realmLevel: character.realmLevel,
            attributes: {
                hp: 100,
                attack: 20,
                skill: 15,
                defense: 10,
                critRate: 5,
                critDmg: 150,
                dodge: 5,
                speed: 1.0,
            },
            stamina: 100,
            spiritStones: 0,
            bagCapacity: 100,
            unlockedMaps: [1],
        };
    }
    /**
     * Get character info
     */
    async getCharacterInfo(userId) {
        const character = await models_1.Character.findOne({ userId: new mongoose_1.default.Types.ObjectId(userId) });
        if (!character) {
            throw new middleware_1.AppError(2004, '角色不存在');
        }
        // Clean expired pill buffs before reading attribute data
        await BagService_1.bagService.recalcPillBuffs(character._id);
        // 检查宗门排行称号（加入前三宗门的成员自动获得）
        if (character.sectId) {
            await TitleService_1.titleService.grantSectTitleBySect(character._id, character.sectId);
        }
        const attrs = await AttributeService_1.attributeService.getEffectiveAttributes(character._id);
        // Get unlocked maps
        const mapProgressList = await models_1.MapProgress.find({ characterId: character._id, isUnlocked: true });
        const unlockedMaps = mapProgressList.map(m => m.mapId);
        // Get realm config
        const realmConfig = game_2.REALM_CONFIG.find(r => r.name === character.realm);
        // Get arena bonus
        const arenaRanking = await models_1.ArenaRanking.findOne({ characterId: character._id });
        const arenaBonus = arenaRanking ? ArenaService_1.arenaService.calculateBonus(arenaRanking.rank) : 0;
        const baseCultivationRate = realmConfig?.cultivationRate || 20;
        // 疏经丹 expBoost
        const attrDoc = await models_1.Attribute.findOne({ characterId: character._id });
        const expBoost = attrDoc?.pillBuff?.expBoost || 0;
        // 普渡众仙: online-player exp bonus for display
        let puDuPct = 0;
        try {
            const pSkills = character.equippedSkills?.length
                ? await models_1.Skill.find({ _id: { $in: character.equippedSkills }, skillName: '普渡众仙' })
                : [];
            if (pSkills.length > 0) {
                const best = pSkills.sort((a, b) => (b.rarity || '').localeCompare(a.rarity || ''))[0];
                const cfg = game_1.PASSIVE_SKILLS['普渡众仙']?.effectByRarity[best.rarity];
                if (cfg?.perPlayerPct && cfg?.maxPct) {
                    const redis = (0, redis_1.getRedis)();
                    const onlineCount = await redis.scard('online:users');
                    puDuPct = Math.min(cfg.perPlayerPct * onlineCount, cfg.maxPct);
                }
            }
        }
        catch { /* Redis unavailable */ }
        // Sect spiritual vein bonus
        let sectCultivationBonus = 0;
        if (character.sectId) {
            const sect = await models_1.Sect.findById(character.sectId);
            if (sect) {
                sectCultivationBonus = sect.facilities.spiritualVein * 0.1;
            }
        }
        const totalRate = baseCultivationRate * (1 + arenaBonus) * (1 + expBoost + puDuPct + sectCultivationBonus);
        return {
            characterId: character._id.toString(),
            name: character.name,
            gender: character.gender,
            realm: character.realm,
            realmLevel: character.realmLevel,
            currentHp: character.currentHp,
            maxHp: character.maxHp,
            exp: character.exp,
            expRequired: realmConfig ? (0, game_2.getExpRequired)(realmConfig.baseExp, character.realmLevel) : 100,
            cultivationRate: totalRate,
            baseCultivationRate,
            arenaBonus,
            puDuPct,
            expBoost,
            breakthroughRate: realmConfig?.breakthroughRate || 1.0,
            attributes: attrs,
            stamina: character.stamina,
            maxStamina: character.maxStamina,
            spiritStones: character.spiritStones,
            bagCapacity: character.bagCapacity,
            unlockedMaps,
            isCultivating: character.isCultivating,
            isAdventuring: character.isAdventuring || false,
            cultivationStartedAt: character.cultivationStartedAt?.getTime() || null,
            heavenTokens: character.heavenTokens || 0,
            consecutiveFailures: character.consecutiveFailures || 0,
            carbon: character.carbon || 0,
            breakthroughCooldownUntil: character.breakthroughCooldownUntil?.getTime() || null,
            pillInventory: Object.fromEntries(character.pillInventory || new Map()),
            avatar: character.avatar || null,
            activeTitle: character.activeTitle || null,
            activeTitleName: character.activeTitle ? (titles_1.TITLE_CONFIG_MAP[character.activeTitle]?.name || character.activeTitle) : null,
            activeTitleColor: character.activeTitle ? (titles_1.TITLE_CONFIG_MAP[character.activeTitle]?.color || null) : null,
            equippedSkills: character.equippedSkills || [],
            skillSchemeIndex: character.skillSchemeIndex || 1,
            sectId: character.sectId?.toString() || null,
            sectCultivationBonus,
        };
    }
    /**
     * Break through to next realm level
     */
    async breakthrough(userId, pillCount = 0) {
        const character = await models_1.Character.findOne({ userId: new mongoose_1.default.Types.ObjectId(userId) });
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        // Check breakthrough cooldown
        const now = new Date();
        if (character.breakthroughCooldownUntil && character.breakthroughCooldownUntil > now) {
            const remainingMs = character.breakthroughCooldownUntil.getTime() - now.getTime();
            const remainingSec = Math.ceil(remainingMs / 1000);
            throw new middleware_1.AppError(3004, `突破冷却中，剩余 ${remainingSec} 秒`);
        }
        // --- 结算修炼期间累积的在线修为 ---
        if (character.isCultivating && character.lastOnlineAt) {
            const secondsElapsed = Math.floor((now.getTime() - character.lastOnlineAt.getTime()) / 1000);
            if (secondsElapsed > 0) {
                // 8-hour total cultivation limit
                const MAX_CULTIVATION_SECONDS = 28800;
                let cultivationElapsed = 0;
                if (character.cultivationStartedAt) {
                    cultivationElapsed = Math.floor((now.getTime() - character.cultivationStartedAt.getTime()) / 1000);
                }
                if (cultivationElapsed < MAX_CULTIVATION_SECONDS) {
                    const realmCfg = game_2.REALM_CONFIG.find(r => r.name === character.realm);
                    const baseRate = realmCfg?.cultivationRate || 20;
                    // 斩仙台加成
                    const arenaRanking = await models_1.ArenaRanking.findOne({ characterId: character._id });
                    const arenaBonus = arenaRanking ? ArenaService_1.arenaService.calculateBonus(arenaRanking.rank) : 0;
                    // 疏经丹 expBoost
                    const bAttr = await models_1.Attribute.findOne({ characterId: character._id });
                    const bExpBoost = (bAttr?.pillBuff?.expBoost || 0);
                    const rate = baseRate * (1 + arenaBonus);
                    // 普渡众仙: online-player exp bonus
                    let puDuPct = 0;
                    try {
                        const pSkills = character.equippedSkills?.length
                            ? await models_1.Skill.find({ _id: { $in: character.equippedSkills }, skillName: '普渡众仙' })
                            : [];
                        if (pSkills.length > 0) {
                            const best = pSkills.sort((a, b) => (b.rarity || '').localeCompare(a.rarity || ''))[0];
                            const cfg = game_1.PASSIVE_SKILLS['普渡众仙']?.effectByRarity[best.rarity];
                            if (cfg?.perPlayerPct && cfg?.maxPct) {
                                const redis = (0, redis_1.getRedis)();
                                const onlineCount = await redis.scard('online:users');
                                puDuPct = Math.min(cfg.perPlayerPct * onlineCount, cfg.maxPct);
                            }
                        }
                    }
                    catch { /* Redis unavailable */ }
                    character.exp += Math.floor(secondsElapsed * rate * (1 + bExpBoost + puDuPct));
                }
                // Auto-stop if 8 hours reached
                if (cultivationElapsed >= MAX_CULTIVATION_SECONDS) {
                    character.isCultivating = false;
                    character.cultivationStartedAt = null;
                }
            }
            character.lastOnlineAt = now;
        }
        // ---------------------------------
        const realmIndex = game_2.REALM_CONFIG.findIndex(r => r.name === character.realm);
        if (realmIndex === -1)
            throw new middleware_1.AppError(9999, '境界配置错误');
        const realmConfig = game_2.REALM_CONFIG[realmIndex];
        // Calculate exp required for current sub-level
        const expNeeded = (0, game_2.getExpRequired)(realmConfig.baseExp, character.realmLevel);
        // Check exp
        if (character.exp < expNeeded) {
            throw new middleware_1.AppError(3001, '经验不足，无法突破');
        }
        // Check and deduct breakthrough pills from inventory
        if (pillCount > 0) {
            const currentPills = character.pillInventory?.get('突破丹') || 0;
            if (currentPills < pillCount) {
                throw new middleware_1.AppError(3002, `突破丹不足，拥有 ${currentPills} 颗，需要 ${pillCount} 颗`);
            }
            const remaining = currentPills - pillCount;
            if (remaining <= 0) {
                character.pillInventory.delete('突破丹');
            }
            else {
                character.pillInventory.set('突破丹', remaining);
            }
        }
        // Calculate success rate with guarantee mechanism
        let successRate = realmConfig.breakthroughRate;
        successRate += pillCount * 0.05; // 5% per pill
        // Guarantee: each consecutive failure adds +10%
        const failureBonus = (character.consecutiveFailures || 0) * 0.10;
        successRate += failureBonus;
        // Cap at 100%
        successRate = Math.min(1, successRate);
        const isSuccess = Math.random() < successRate;
        if (!isSuccess) {
            // Track consecutive failures for guarantee
            character.consecutiveFailures = (character.consecutiveFailures || 0) + 1;
            // Exp penalty: lose 50% of current breakthrough's required exp
            const expPenalty = Math.floor(expNeeded * 0.5);
            character.exp = Math.max(0, character.exp - expPenalty);
            // Set 10-second cooldown
            character.breakthroughCooldownUntil = new Date(now.getTime() + 10000);
            await character.save();
            return {
                success: false,
                message: '突破失败',
                consecutiveFailures: character.consecutiveFailures,
                successRate,
                expPenalty,
                remainingExp: character.exp,
                cooldownUntil: character.breakthroughCooldownUntil.getTime(),
            };
        }
        // Reset cooldown and consecutive failures on success
        character.consecutiveFailures = 0;
        character.breakthroughCooldownUntil = null;
        // Deduct exp for current level
        character.exp -= expNeeded;
        // Level up
        const isMajorBreakthrough = character.realmLevel === 9;
        if (character.realmLevel < 9) {
            character.realmLevel += 1;
        }
        else if (isMajorBreakthrough && realmIndex < game_2.REALM_CONFIG.length - 1) {
            // Next realm
            character.realm = game_2.REALM_CONFIG[realmIndex + 1].name;
            character.realmLevel = 1;
        }
        // Update attributes
        await AttributeService_1.attributeService.addBreakthroughBonus(character._id, isMajorBreakthrough || character.realmLevel === 1);
        await character.save();
        // 宗门每周任务#4：渡劫突破
        if (character.sectId) {
            SectService_1.sectService.updateMissionProgress(character._id, 'weekly', 4, 1).catch(() => { });
        }
        // Auto-unlock maps based on new realm
        await this.unlockMapsForRealm(character._id, character.realm);
        // Get updated attributes
        const attrs = await AttributeService_1.attributeService.getEffectiveAttributes(character._id);
        // 突破后血量回满
        character.maxHp = attrs.maxHp;
        character.currentHp = attrs.maxHp;
        await character.save();
        // Sync total power
        await AttributeService_1.attributeService.syncPower(character._id);
        // 进入新境界时检查境界称号
        if (character.realmLevel === 1 && character.realm !== '练气') {
            TitleService_1.titleService.checkRealmTitles(character._id, character.realm).catch(() => { });
        }
        return {
            success: true,
            realm: character.realm,
            realmLevel: character.realmLevel,
            attributes: attrs,
            remainingExp: character.exp,
        };
    }
    /**
     * Auto-unlock maps based on character's realm
     */
    async unlockMapsForRealm(characterId, realm) {
        const REALM_ORDER = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '仙尊', '圣尊', '道尊'];
        const currentRealmIndex = REALM_ORDER.indexOf(realm);
        for (const map of game_2.MAP_CONFIG) {
            const requiredIndex = REALM_ORDER.indexOf(map.unlockRealm);
            if (requiredIndex <= currentRealmIndex) {
                const existing = await models_1.MapProgress.findOne({ characterId, mapId: map.id });
                if (!existing) {
                    await new (models_1.MapProgress)({
                        characterId,
                        mapId: map.id,
                        isUnlocked: true,
                    }).save();
                }
                else if (!existing.isUnlocked) {
                    existing.isUnlocked = true;
                    await existing.save();
                }
            }
        }
    }
    /**
     * Sync cultivation exp gained while online (called periodically by frontend)
     * Server calculates exp based on time elapsed since last sync — client-provided value is ignored
     * to prevent exploitation.
     */
    async syncCultivationExp(userId, _expGained) {
        const character = await models_1.Character.findOne({ userId: new mongoose_1.default.Types.ObjectId(userId) });
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        if (!character.isCultivating || !character.lastOnlineAt) {
            character.lastOnlineAt = new Date();
            await character.save();
            return { totalExp: character.exp, expGained: 0, cultivationElapsed: 0, autoStopped: false };
        }
        const now = new Date();
        const elapsedMs = now.getTime() - character.lastOnlineAt.getTime();
        const secondsElapsed = Math.floor(elapsedMs / 1000);
        // 8-hour total cultivation limit
        const MAX_CULTIVATION_SECONDS = 28800;
        let cultivationElapsed = 0;
        if (character.cultivationStartedAt) {
            cultivationElapsed = Math.floor((now.getTime() - character.cultivationStartedAt.getTime()) / 1000);
        }
        // Auto-stop if 8 hours reached
        if (cultivationElapsed >= MAX_CULTIVATION_SECONDS) {
            character.isCultivating = false;
            character.cultivationStartedAt = null;
            character.lastOnlineAt = now;
            await character.save();
            return {
                totalExp: character.exp,
                expGained: 0,
                cultivationElapsed: MAX_CULTIVATION_SECONDS,
                autoStopped: true,
            };
        }
        if (secondsElapsed <= 0) {
            character.lastOnlineAt = now;
            await character.save();
            return { totalExp: character.exp, expGained: 0, cultivationElapsed, autoStopped: false };
        }
        // Calculate cultivation rate
        const realmCfg = game_2.REALM_CONFIG.find(r => r.name === character.realm);
        const baseRate = realmCfg?.cultivationRate || 20;
        // 斩仙台加成
        const arenaRanking = await models_1.ArenaRanking.findOne({ characterId: character._id });
        const arenaBonus = arenaRanking ? ArenaService_1.arenaService.calculateBonus(arenaRanking.rank) : 0;
        // 宗门灵脉加成
        let sectBonus = 0;
        if (character.sectId) {
            const sect = await models_1.Sect.findById(character.sectId);
            if (sect)
                sectBonus = sect.facilities.spiritualVein * 0.1;
        }
        const rate = baseRate * (1 + arenaBonus + sectBonus);
        // 疏经丹 expBoost
        const attr = await models_1.Attribute.findOne({ characterId: character._id });
        const expBoostPct = (attr?.pillBuff?.expBoost || 0);
        // 普渡众仙: online-player exp bonus
        let puDuPct = 0;
        try {
            const pSkills = character.equippedSkills?.length
                ? await models_1.Skill.find({ _id: { $in: character.equippedSkills }, skillName: '普渡众仙' })
                : [];
            if (pSkills.length > 0) {
                const best = pSkills.sort((a, b) => (b.rarity || '').localeCompare(a.rarity || ''))[0];
                const cfg = game_1.PASSIVE_SKILLS['普渡众仙']?.effectByRarity[best.rarity];
                if (cfg?.perPlayerPct && cfg?.maxPct) {
                    const redis = (0, redis_1.getRedis)();
                    const onlineCount = await redis.scard('online:users');
                    puDuPct = Math.min(cfg.perPlayerPct * onlineCount, cfg.maxPct);
                }
            }
        }
        catch { /* Redis unavailable */ }
        const expGained = Math.floor(secondsElapsed * rate * (1 + expBoostPct + puDuPct));
        character.exp += expGained;
        character.lastOnlineAt = now;
        await character.save();
        // 宗门任务：灵脉吐纳（每日任务#3，追踪修炼分钟数）
        if (character.sectId && secondsElapsed >= 60) {
            const minutes = Math.floor(secondsElapsed / 60);
            SectService_1.sectService.updateMissionProgress(character._id, 'daily', 3, minutes).catch(() => { });
        }
        return { totalExp: character.exp, expGained, cultivationElapsed, autoStopped: false };
    }
    /**
     * Start/stop cultivating
     */
    async toggleCultivation(userId) {
        const character = await models_1.Character.findOne({ userId: new mongoose_1.default.Types.ObjectId(userId) });
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        character.isCultivating = !character.isCultivating;
        if (character.isCultivating) {
            character.lastOnlineAt = new Date();
            character.cultivationStartedAt = new Date();
        }
        else {
            character.cultivationStartedAt = null;
        }
        await character.save();
        return { isCultivating: character.isCultivating };
    }
    /**
     * Upload avatar (base64 string, max 500KB)
     */
    async uploadAvatar(userId, avatarBase64) {
        const character = await models_1.Character.findOne({ userId: new mongoose_1.default.Types.ObjectId(userId) });
        if (!character) {
            throw new middleware_1.AppError(2004, '角色不存在');
        }
        // Validate file size - base64 string length ~ 4/3 of original size
        const maxBase64Length = 500 * 1024 * 4 / 3; // ~666KB base64 for 500KB binary
        if (avatarBase64.length > maxBase64Length) {
            throw new middleware_1.AppError(1005, '头像文件过大，请上传小于500KB的图片');
        }
        character.avatar = avatarBase64;
        await character.save();
        return { avatar: character.avatar };
    }
    /**
     * Calculate and add offline exp (only if character was cultivating)
     * - 100% speed while online (handled by frontend interval)
     * - 90% speed while offline (calculated here)
     * - Auto-stop after 8 hours offline
     */
    async claimOfflineExp(userId) {
        const character = await models_1.Character.findOne({ userId: new mongoose_1.default.Types.ObjectId(userId) });
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        const now = new Date();
        // Only grant offline exp if the character was cultivating
        if (!character.isCultivating) {
            character.lastOnlineAt = now;
            await character.save();
            return { secondsOffline: 0, expGain: 0, totalExp: character.exp, autoStopped: false };
        }
        const lastOnline = character.lastOnlineAt || now;
        const secondsOffline = Math.floor((now.getTime() - lastOnline.getTime()) / 1000);
        // Cap max offline time at 8 hours
        const MAX_OFFLINE_SECONDS = 28800; // 8 hours
        const cappedSeconds = Math.min(secondsOffline, MAX_OFFLINE_SECONDS);
        // Get cultivation rate based on realm
        const realmConfig = game_2.REALM_CONFIG.find(r => r.name === character.realm);
        const baseCaveExp = realmConfig?.cultivationRate || 20;
        // Apply arena bonus
        const arenaRanking = await models_1.ArenaRanking.findOne({ characterId: character._id });
        const arenaBonus = arenaRanking ? ArenaService_1.arenaService.calculateBonus(arenaRanking.rank) : 0;
        const caveExp = baseCaveExp * (1 + arenaBonus);
        // Offline exp rate: 90% of base
        const attr = await models_1.Attribute.findOne({ characterId: character._id });
        const expBoostPct = (attr?.pillBuff?.expBoost || 0);
        // 普渡众仙: online-player exp bonus
        let puDuPct = 0;
        try {
            const pSkills = character.equippedSkills?.length
                ? await models_1.Skill.find({ _id: { $in: character.equippedSkills }, skillName: '普渡众仙' })
                : [];
            if (pSkills.length > 0) {
                const best = pSkills.sort((a, b) => (b.rarity || '').localeCompare(a.rarity || ''))[0];
                const cfg = game_1.PASSIVE_SKILLS['普渡众仙']?.effectByRarity[best.rarity];
                if (cfg?.perPlayerPct && cfg?.maxPct) {
                    const redis = (0, redis_1.getRedis)();
                    const onlineCount = await redis.scard('online:users');
                    puDuPct = Math.min(cfg.perPlayerPct * onlineCount, cfg.maxPct);
                }
            }
        }
        catch { /* Redis unavailable */ }
        const expGain = Math.floor(cappedSeconds * caveExp * 0.9 * (1 + expBoostPct + puDuPct));
        // Auto-stop cultivation if offline time reached the cap
        if (cappedSeconds >= MAX_OFFLINE_SECONDS) {
            character.isCultivating = false;
            character.cultivationStartedAt = null;
        }
        character.exp += expGain;
        character.offlineExp = expGain;
        character.lastOnlineAt = now;
        await character.save();
        return {
            secondsOffline: cappedSeconds,
            expGain,
            totalExp: character.exp,
            autoStopped: cappedSeconds >= MAX_OFFLINE_SECONDS,
        };
    }
}
exports.CharacterService = CharacterService;
exports.characterService = new CharacterService();
