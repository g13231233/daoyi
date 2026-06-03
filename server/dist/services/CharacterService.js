"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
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
const MonthlyCardService_1 = require("./MonthlyCardService");
const SectService_1 = require("./SectService");
const BagService_1 = require("./BagService");
const middleware_1 = require("../middleware");
const redis_1 = require("../config/redis");
const game_1 = require("../types/game");
const AchievementService_1 = require("./AchievementService");
const game_2 = require("../types/game");
const titles_1 = require("../data/titles");
const SkillTreeService_1 = require("./SkillTreeService");
class CharacterService {
    /**
     * Create a new character
     */
    async createCharacter(userId, name, gender) {
        // Validate name - allow Chinese characters (2-8) or alphanumeric (2-8)
        const chineseRegex = /^[一-龥]{2,8}$/;
        const alphanumRegex = /^[a-zA-Z0-9]{2,8}$/;
        if (!chineseRegex.test(name) && !alphanumRegex.test(name)) {
            throw new middleware_1.AppError(2003, '角色名格式错误（中文或字母数字2-8位）');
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
            skillPoints: 1, // 初始1点技能点
            realm: '练气',
            realmLevel: 1,
            exp: 0,
            stamina: 200,
            maxStamina: 200,
            spiritStones: 0,
            bagCapacity: 100,
            currentHp: 100,
            maxHp: 100,
            lastOnlineAt: new Date(),
        });
        await character.save();
        // Initialize attribute records (gender-based defaults)
        await AttributeService_1.attributeService.initAttributes(character._id, gender);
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
        // Read back initialized attributes for response
        const initAttrsDoc = await models_1.Attribute.findOne({ characterId: character._id });
        const a = initAttrsDoc?.base || { hp: 0, attack: 0, skill: 0, defense: 0, critRate: 0, critDmg: 150, dodge: 0, speed: 1.0, hit: 0, fortune: 0, lifeSteal: 0, controlImmune: 0, block: 0, thorns: 0, penetrate: 0, healAmplify: 0 };
        return {
            characterId: character._id.toString(),
            name: character.name,
            gender: character.gender,
            realm: character.realm,
            realmLevel: character.realmLevel,
            attributes: {
                hp: a.hp,
                attack: a.attack,
                skill: a.skill,
                defense: a.defense,
                critRate: a.critRate,
                critDmg: a.critDmg,
                dodge: a.dodge,
                speed: a.speed,
                lifeSteal: a.lifeSteal || 0,
                controlImmune: a.controlImmune || 0,
                block: a.block || 0,
                thorns: a.thorns || 0,
                penetrate: a.penetrate || 0,
                healAmplify: a.healAmplify || 0,
            },
            stamina: character.stamina,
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
        // Update online status (cooldown 2min to avoid excessive writes)
        const now = Date.now();
        if (now - new Date(character.lastOnlineAt).getTime() > 120000) {
            models_1.Character.updateOne({ _id: character._id }, { $set: { lastOnlineAt: new Date(now) } }).catch(() => { });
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
        // 卡牌修炼加成
        const cardBenefits = await MonthlyCardService_1.monthlyCardService.getCardBenefits(character._id);
        const cardCultivationBonus = cardBenefits?.cultivationBonus || 0;
        // 技能树修炼加成（逐级递增）
        const skAlloc = { combat: 0, farm: 0, alchemy: 0, cultivation: character.skillTree?.get('cultivation') || 0 };
        const skillCultBonus = SkillTreeService_1.skillTreeService.getCultivationSpeedBonus(skAlloc);
        // 与 syncCultivationExp 中的实际计算公式保持一致
        const totalRate = baseCultivationRate * (1 + arenaBonus + sectCultivationBonus + cardCultivationBonus) * (1 + expBoost + puDuPct) * skillCultBonus;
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
            materialInventory: Object.fromEntries(character.materialInventory || new Map()),
            avatar: character.avatar || null,
            nameEffect: character.nameEffect || '',
            jade: character.jade || 0,
            cardType: character.cardType || 'none',
            cardExpiresAt: character.monthlyCardExpiresAt?.getTime() || null,
            monthlyCardExpiresAt: character.monthlyCardExpiresAt?.getTime() || null,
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
                // Max cultivation limit (affected by card)
                const cardBenefits = await MonthlyCardService_1.monthlyCardService.getCardBenefits(character._id);
                const maxCultivationSeconds = cardBenefits?.maxCultivationHours
                    ? cardBenefits.maxCultivationHours * 3600
                    : 28800;
                let cultivationElapsed = 0;
                if (character.cultivationStartedAt) {
                    cultivationElapsed = Math.floor((now.getTime() - character.cultivationStartedAt.getTime()) / 1000);
                }
                if (cultivationElapsed < maxCultivationSeconds) {
                    const realmCfg = game_2.REALM_CONFIG.find(r => r.name === character.realm);
                    const baseRate = realmCfg?.cultivationRate || 20;
                    // 斩仙台加成
                    const arenaRanking = await models_1.ArenaRanking.findOne({ characterId: character._id });
                    const arenaBonus = arenaRanking ? ArenaService_1.arenaService.calculateBonus(arenaRanking.rank) : 0;
                    // 宗门灵脉加成
                    let breakthroughSectBonus = 0;
                    if (character.sectId) {
                        const breakthroughSect = await models_1.Sect.findById(character.sectId);
                        if (breakthroughSect)
                            breakthroughSectBonus = breakthroughSect.facilities.spiritualVein * 0.1;
                    }
                    // 卡牌修炼加成
                    const breakCardBonus = cardBenefits?.cultivationBonus || 0;
                    // 疏经丹 expBoost
                    const bAttr = await models_1.Attribute.findOne({ characterId: character._id });
                    const bExpBoost = (bAttr?.pillBuff?.expBoost || 0);
                    const rate = baseRate * (1 + arenaBonus + breakthroughSectBonus + breakCardBonus);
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
                    const skCult = { combat: 0, farm: 0, alchemy: 0, cultivation: character.skillTree?.get('cultivation') || 0 };
                    const skillCultMult = SkillTreeService_1.skillTreeService.getCultivationSpeedBonus(skCult);
                    character.exp += Math.floor(secondsElapsed * rate * (1 + bExpBoost + puDuPct) * skillCultMult);
                }
                // Auto-stop if max hours reached
                if (cultivationElapsed >= maxCultivationSeconds) {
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
        // 已达最高境界（道尊9重），禁止突破
        if (realmIndex === game_2.REALM_CONFIG.length - 1 && character.realmLevel >= 9) {
            throw new middleware_1.AppError(3005, '已达最高境界，无需突破');
        }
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
            // Exp penalty: lose 25% of current breakthrough's required exp
            const expPenalty = Math.floor(expNeeded * 0.25);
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
            // Award skill point on major breakthrough
            character.skillPoints = (character.skillPoints || 0) + 1;
        }
        // Update attributes
        await AttributeService_1.attributeService.addBreakthroughBonus(character._id, isMajorBreakthrough || character.realmLevel === 1);
        await character.save();
        // 成就追踪：境界突破
        try {
            const currentRealmIndex = game_2.REALM_CONFIG.findIndex(r => r.name === character.realm) + 1;
            await AchievementService_1.achievementService.updateProgress(character._id.toString(), 'realm_index', 0, {
                realmIndex: currentRealmIndex,
            });
            // 追踪战力变化
            const attrsAfter = await AttributeService_1.attributeService.getEffectiveAttributes(character._id);
            const totalPower = attrsAfter ?
                Math.floor((attrsAfter.maxHp || 0) * 0.5 +
                    (attrsAfter.attack || 0) * 5 +
                    (attrsAfter.skill || 0) * 5 +
                    (attrsAfter.defense || 0) * 5 +
                    (attrsAfter.critRate || 0) * 10 +
                    (attrsAfter.critDmg || 0) * 0.5 +
                    (attrsAfter.dodge || 0) * 10 +
                    (attrsAfter.speed || 0) * 100 +
                    (attrsAfter.lifeSteal || 0) * 10 +
                    (attrsAfter.controlImmune || 0) * 20 +
                    (attrsAfter.block || 0) * 10 +
                    (attrsAfter.thorns || 0) * 15 +
                    (attrsAfter.penetrate || 0) * 10 +
                    (attrsAfter.healAmplify || 0) * 15) : 0;
            if (totalPower > 0) {
                await AchievementService_1.achievementService.updateProgress(character._id.toString(), 'total_power', 0, {
                    power: totalPower,
                });
            }
        }
        catch (e) {
            console.error('[Achievement] Failed to update breakthrough progress:', e);
        }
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
     * Auto-breakthrough for card holders (no pills, has success rate)
     * Loops to handle consecutive breakthroughs when exp is sufficient.
     */
    async autoBreakthrough(character) {
        try {
            // 突破冷却中则跳过
            if (character.breakthroughCooldownUntil && character.breakthroughCooldownUntil.getTime() > Date.now()) {
                return;
            }
            let breakthroughCount = 0;
            while (true) {
                const realmCfg = game_2.REALM_CONFIG.find(r => r.name === character.realm);
                if (!realmCfg)
                    break;
                const realmIdx = game_2.REALMS.indexOf(character.realm);
                if (realmIdx < 0)
                    break;
                if (realmIdx >= game_2.REALMS.length - 1 && character.realmLevel >= 9)
                    break; // max realm
                const expRequired = (0, game_2.getExpRequired)(realmCfg.baseExp, character.realmLevel);
                if (character.exp < expRequired)
                    break;
                // 计算成功率：基础境界成功率 + 连续失败保底（每次+5%，比手动突破+10%低）
                let successRate = realmCfg.breakthroughRate;
                const failureBonus = (character.consecutiveFailures || 0) * 0.05;
                successRate += failureBonus;
                successRate = Math.min(1, successRate);
                const isSuccess = Math.random() < successRate;
                if (!isSuccess) {
                    // 失败：累计失败次数，扣除少量经验（10% vs 手动突破的25%）
                    character.consecutiveFailures = (character.consecutiveFailures || 0) + 1;
                    const expPenalty = Math.floor(expRequired * 0.10);
                    character.exp = Math.max(0, character.exp - expPenalty);
                    // 设置短冷却（30秒，避免反复尝试）
                    character.breakthroughCooldownUntil = new Date(Date.now() + 30000);
                    await character.save();
                    return;
                }
                // 成功：扣除经验，突破
                breakthroughCount++;
                character.exp -= expRequired;
                character.consecutiveFailures = 0;
                character.breakthroughCooldownUntil = null;
                if (character.realmLevel >= 9) {
                    // Major breakthrough: advance to next realm
                    const nextRealm = game_2.REALMS[realmIdx + 1];
                    if (!nextRealm) {
                        character.exp += expRequired; // already at max
                        break;
                    }
                    character.realm = nextRealm;
                    character.realmLevel = 1;
                    this.unlockMapsForRealm(character._id, nextRealm).catch(() => { });
                    TitleService_1.titleService.checkRealmTitles(character._id, nextRealm).catch(() => { });
                }
                else {
                    character.realmLevel += 1;
                }
                // 先保存角色境界/等级，再更新属性（防止崩溃后属性与境界不一致）
                await character.save();
                const attrs = await AttributeService_1.attributeService.getEffectiveAttributes(character._id);
                character.maxHp = attrs.maxHp;
                character.currentHp = attrs.maxHp;
                await AttributeService_1.attributeService.addBreakthroughBonus(character._id, character.realmLevel === 1);
                // 循环继续检查能否再突破
            }
            if (breakthroughCount > 0) {
                await character.save();
                // 成就追踪
                try {
                    const achievementSvc = (await Promise.resolve().then(() => __importStar(require('./AchievementService')))).achievementService;
                    await achievementSvc.updateProgress(character._id.toString(), 'breakthrough_count', breakthroughCount);
                }
                catch { /* ignore */ }
            }
        }
        catch (e) {
            console.error('[AutoBreakthrough] Error:', e);
        }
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
        // 8-hour total cultivation limit (affected by card)
        const cardBenefits = await MonthlyCardService_1.monthlyCardService.getCardBenefits(character._id);
        const maxCultivationSeconds = cardBenefits?.maxCultivationHours
            ? cardBenefits.maxCultivationHours * 3600
            : 28800;
        let cultivationElapsed = 0;
        if (character.cultivationStartedAt) {
            cultivationElapsed = Math.floor((now.getTime() - character.cultivationStartedAt.getTime()) / 1000);
        }
        // Auto-stop if max time reached
        if (cultivationElapsed >= maxCultivationSeconds) {
            character.isCultivating = false;
            character.cultivationStartedAt = null;
            character.lastOnlineAt = now;
            await character.save();
            return {
                totalExp: character.exp,
                expGained: 0,
                cultivationElapsed: maxCultivationSeconds,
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
        // 卡牌修炼加成
        const cardCultivationBonus = cardBenefits?.cultivationBonus || 0;
        const rate = baseRate * (1 + arenaBonus + sectBonus + cardCultivationBonus);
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
        const skCult = { combat: 0, farm: 0, alchemy: 0, cultivation: character.skillTree?.get('cultivation') || 0 };
        const skillCultMult = SkillTreeService_1.skillTreeService.getCultivationSpeedBonus(skCult);
        const expGained = Math.floor(secondsElapsed * rate * (1 + expBoostPct + puDuPct) * skillCultMult);
        character.exp += expGained;
        character.lastOnlineAt = now;
        await character.save();
        // 成就追踪：修炼经验
        try {
            if (expGained > 0) {
                await AchievementService_1.achievementService.updateProgress(character._id.toString(), 'total_exp', expGained);
            }
        }
        catch (e) {
            console.error('[Achievement] Failed to update cultivation exp:', e);
        }
        // 月卡/季卡/年卡自动突破
        if (cardBenefits?.autoBreakthrough) {
            this.autoBreakthrough(character).catch(() => { });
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
        // Cap max offline time (affected by card)
        const cardBenefits = await MonthlyCardService_1.monthlyCardService.getCardBenefits(character._id);
        const maxOfflineSeconds = cardBenefits?.maxCultivationHours
            ? cardBenefits.maxCultivationHours * 3600
            : 28800;
        const cappedSeconds = Math.min(secondsOffline, maxOfflineSeconds);
        // Get cultivation rate based on realm
        const realmConfig = game_2.REALM_CONFIG.find(r => r.name === character.realm);
        const baseCaveExp = realmConfig?.cultivationRate || 20;
        // Apply arena bonus
        const arenaRanking = await models_1.ArenaRanking.findOne({ characterId: character._id });
        const arenaBonus = arenaRanking ? ArenaService_1.arenaService.calculateBonus(arenaRanking.rank) : 0;
        // 宗门灵脉加成
        let offlineSectBonus = 0;
        if (character.sectId) {
            const offlineSect = await models_1.Sect.findById(character.sectId);
            if (offlineSect)
                offlineSectBonus = offlineSect.facilities.spiritualVein * 0.1;
        }
        // 卡牌修炼加成
        const offlineCardBonus = cardBenefits?.cultivationBonus || 0;
        const caveExp = baseCaveExp * (1 + arenaBonus + offlineSectBonus + offlineCardBonus);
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
        const skCult = { combat: 0, farm: 0, alchemy: 0, cultivation: character.skillTree?.get('cultivation') || 0 };
        const skillCultMult = SkillTreeService_1.skillTreeService.getCultivationSpeedBonus(skCult);
        const expGain = Math.floor(cappedSeconds * caveExp * 0.9 * (1 + expBoostPct + puDuPct) * skillCultMult);
        // Auto-stop cultivation if offline time reached the cap
        if (cappedSeconds >= maxOfflineSeconds) {
            character.isCultivating = false;
            character.cultivationStartedAt = null;
        }
        character.exp += expGain;
        character.offlineExp = expGain;
        character.lastOnlineAt = now;
        await character.save();
        // 成就追踪：离线经验
        try {
            if (expGain > 0) {
                await AchievementService_1.achievementService.updateProgress(character._id.toString(), 'total_exp', expGain);
            }
        }
        catch (e) {
            console.error('[Achievement] Failed to update offline exp:', e);
        }
        // 月卡/季卡/年卡自动突破
        if (cardBenefits?.autoBreakthrough) {
            this.autoBreakthrough(character).catch(() => { });
        }
        return {
            secondsOffline: cappedSeconds,
            expGain,
            totalExp: character.exp,
            autoStopped: cappedSeconds >= maxOfflineSeconds,
        };
    }
}
exports.CharacterService = CharacterService;
exports.characterService = new CharacterService();
//# sourceMappingURL=CharacterService.js.map