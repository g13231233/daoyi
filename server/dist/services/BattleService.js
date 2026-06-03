"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.battleService = exports.BattleService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const models_1 = require("../models");
const AttributeService_1 = require("./AttributeService");
const DropService_1 = require("./DropService");
const SectService_1 = require("./SectService");
const AchievementService_1 = require("./AchievementService");
const BattleShared_1 = require("./BattleShared");
const game_1 = require("../types/game");
const redis_1 = require("../config/redis");
const socket_1 = require("../socket");
const HERB_NAMES = new Set(game_1.FARM_HERBS.map(h => h.name));
class BattleService {
    async initBattle(characterId, mapId) {
        const mapConfig = game_1.MAP_CONFIG.find(m => m.id === mapId);
        if (!mapConfig)
            throw new Error('Map not found');
        const monsters = game_1.MONSTER_CONFIG.filter(m => m.mapId === mapId);
        if (monsters.length === 0)
            throw new Error('No monsters on this map');
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new Error('Character not found');
        // Check heaven token BEFORE stamina deduction to prevent token rollback issue
        if (mapConfig.type === '仙界') {
            if (!character.heavenTokens || character.heavenTokens < 1) {
                throw new Error('仙界令牌不足，挑战仙界地图需要1个仙界令牌');
            }
        }
        // Atomically deduct stamina at battle start to prevent race conditions
        const updatedChar = await models_1.Character.findOneAndUpdate({ _id: characterId, stamina: { $gte: 5 } }, { $inc: { stamina: -5 }, isInBattle: true }, { new: true });
        if (!updatedChar) {
            throw new Error('体力不足，需要5点体力');
        }
        character.stamina = updatedChar.stamina;
        const attrs = await AttributeService_1.attributeService.getEffectiveAttributes(characterId);
        const passiveEffects = await AttributeService_1.attributeService.getPassiveEffects(characterId);
        const playerState = (0, BattleShared_1.buildPlayerState)(attrs, character, passiveEffects);
        // Apply continuous pill buffs
        const attrsDoc = await models_1.Attribute.findOne({ characterId });
        if (attrsDoc?.pillBuff) {
            if (attrsDoc.pillBuff.hpRegen) {
                playerState.regenPct = Math.max(playerState.regenPct, attrsDoc.pillBuff.hpRegen);
            }
            if (attrsDoc.pillBuff.defenseBoost) {
                playerState.dmgReduction = Math.max(playerState.dmgReduction, attrsDoc.pillBuff.defenseBoost);
            }
        }
        if (character.shield > 0) {
            playerState.shield = character.shield;
        }
        const now = new Date();
        const activeBuffs = (character.pillBuffs || []).filter((b) => b.expiresAt > now);
        for (const buff of activeBuffs) {
            if (buff.effect?.reviveHpPct) {
                playerState.autoRescuePct = Math.max(playerState.autoRescuePct, buff.effect.reviveHpPct);
            }
            if (buff.effect?.reviveFullPct) {
                playerState.autoRescueFullPct = Math.max(playerState.autoRescueFullPct, buff.effect.reviveFullPct);
            }
            if (buff.effect?.shieldBattlePct) {
                playerState.shield = Math.floor(playerState.maxHp * buff.effect.shieldBattlePct);
            }
            if (buff.effect?.battleHpCostPct && buff.effect?.battleAtkBoostPct) {
                const cost = Math.floor(playerState.maxHp * buff.effect.battleHpCostPct);
                playerState.hp = Math.max(1, playerState.hp - cost);
                playerState.attack = Math.floor(playerState.attack * (1 + buff.effect.battleAtkBoostPct));
                playerState.baseAttack = Math.floor(playerState.baseAttack * (1 + buff.effect.battleAtkBoostPct));
            }
        }
        // Build monster states (wave 1 only)
        const wave1Ids = mapConfig.waves?.[1] || [];
        let wave1Configs = wave1Ids.length > 0
            ? game_1.MONSTER_CONFIG.filter(m => wave1Ids.includes(m.id))
            : monsters; // fallback: all monsters
        // Solo 凡间: 只有1只怪，降低数值到70%
        if (mapConfig.type === '凡间') {
            wave1Configs = [wave1Configs[0]].filter(Boolean).map(m => ({
                ...m,
                hp: Math.floor(m.hp * 0.7),
                attack: Math.floor(m.attack * 0.7),
                skill: Math.floor(m.skill * 0.7),
                defense: Math.floor(m.defense * 0.7),
            }));
        }
        const monsterStates = (0, BattleShared_1.buildMonsterStates)(wave1Configs);
        // Get equipped active skills
        const skillStates = [];
        if (character.equippedSkills && character.equippedSkills.length > 0) {
            const skills = await models_1.Skill.find({ _id: { $in: character.equippedSkills } });
            skills.forEach((s) => {
                const config = game_1.ALL_SKILLS[s.skillName];
                if (!config || config.type !== 'active')
                    return;
                const rarityData = config.damageByRarity?.[s.rarity];
                if (!rarityData)
                    return;
                skillStates.push({
                    index: skillStates.length,
                    name: s.skillName,
                    rarity: s.rarity,
                    cooldown: rarityData.cooldown,
                    remainingCooldown: 0,
                    type: 'active',
                });
            });
        }
        const passiveSkillNames = passiveEffects.map((pe) => ({
            name: pe.name,
            rarity: pe.rarity,
        }));
        return {
            player: playerState,
            monsters: monsterStates,
            skills: skillStates,
            passiveSkills: passiveSkillNames,
            mapConfig,
        };
    }
    async finishBattle(characterId, mapId, victory, extraExpPct = 0, currentHp) {
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new Error('Character not found');
        if (!victory) {
            const defeatAttrs = await AttributeService_1.attributeService.getEffectiveAttributes(characterId);
            character.maxHp = defeatAttrs.maxHp;
            character.currentHp = defeatAttrs.maxHp;
            character.shield = 0;
            character.isInBattle = false;
            await character.save();
            return { victory: false, rewards: null };
        }
        const mapConfig = game_1.MAP_CONFIG.find(m => m.id === mapId);
        if (!mapConfig)
            throw new Error('Map not found');
        // Stamina already deducted atomically at battle start (initBattle)
        if (mapConfig?.type === '仙界' && character.heavenTokens > 0) {
            character.heavenTokens -= 1;
        }
        // Get character fortune for drop rate bonus
        const effectiveAttrs = await AttributeService_1.attributeService.getEffectiveAttributes(characterId);
        const fortune = effectiveAttrs.fortune || 0;
        // Solo 凡间: only 1 monster, white-only drops, reduced rewards
        const isSoloMortal = mapConfig.type === '凡间';
        const wave1MonsterIds = isSoloMortal ? ([...(mapConfig.waves?.[1] || [])].slice(0, 1)) : [];
        const rewards = isSoloMortal
            ? await DropService_1.dropService.generateRewards(characterId, mapId, { isSoloMortal: true, monsterIds: wave1MonsterIds, fortune })
            : await DropService_1.dropService.generateRewards(characterId, mapId, { fortune });
        // Broadcast 彩色 drops to all players
        try {
            const colorfulItems = (rewards.items || []).filter((item) => item.quality === '彩色');
            if (colorfulItems.length > 0) {
                const io = (0, socket_1.getIO)();
                for (const item of colorfulItems) {
                    const itemType = item.type === 'equipment' ? '装备' : '功法';
                    io.emit('chat:message', {
                        channel: 'world',
                        from: '系统',
                        content: `恭喜 ${character.name} 在战斗中获得了${itemType}【${item.name}】！`,
                        time: new Date().toISOString(),
                        segments: [
                            { text: `恭喜 ${character.name} 在战斗中获得了${itemType}【` },
                            { text: item.name, color: '彩色' },
                            { text: '】！' },
                        ],
                    });
                }
            }
        }
        catch (e) {
            console.error('[Battle] Failed to broadcast colorful drop:', e);
        }
        // Realm-based battle exp multiplier to keep combat relevant at high levels
        const realmCfg = game_1.REALM_CONFIG.find(r => r.name === character.realm);
        const realmIdx = realmCfg !== undefined ? game_1.REALM_CONFIG.indexOf(realmCfg) : 0;
        const expMult = Math.max(1, 1 + realmIdx * 1.5); // 练气1x, 道尊17.5x
        rewards.exp = Math.floor(rewards.exp * expMult);
        // Bag capacity check — count unique skill entries (stacked), not total quantities
        const equipmentCount = await models_1.Equipment.countDocuments({ characterId, isEquipped: false });
        const skillCount = await models_1.Skill.countDocuments({ characterId });
        // Count unique key types in pill/material Maps (stacked items share one slot)
        const pillSlots = character.pillInventory?.size || 0;
        const materialSlots = character.materialInventory?.size || 0;
        const totalItems = equipmentCount + skillCount + pillSlots + materialSlots;
        if (totalItems >= character.bagCapacity && rewards.items.length > 0) {
            // Bag full — roll back skill quantity increments and delete equipment
            const equipIds = [];
            for (const item of rewards.items) {
                if (item.type === 'equipment' && item.id) {
                    equipIds.push(new mongoose_1.default.Types.ObjectId(item.id));
                }
                if (item.type === 'skill' && item.skillId) {
                    // Rollback skill $inc (quantity would be 1 since it was just incremented)
                    models_1.Skill.findOneAndUpdate({ characterId, skillId: item.skillId, rarity: item.quality, quantity: { $gt: 0 } }, { $inc: { quantity: -1 } }).catch(() => { });
                }
            }
            if (equipIds.length > 0) {
                await models_1.Equipment.deleteMany({ _id: { $in: equipIds } });
            }
            const mail = new models_1.Mail({
                characterId,
                sender: '系统',
                title: '战斗奖励（背包已满）',
                content: '背包已满，战斗奖励已转移至邮件，请清理背包后领取。',
                attachments: rewards.items.map((item) => ({
                    type: item.type,
                    itemId: item.id || undefined,
                    name: item.name,
                    quantity: item.quantity,
                    quality: item.quality,
                })),
            });
            await mail.save();
            rewards.items = [];
        }
        else {
            // Bag has space — add pills/materials to character (single instance, no write conflict)
            for (const item of rewards.items) {
                if (item.type === 'material') {
                    if (item.name === '仙界令牌') {
                        character.heavenTokens += item.quantity;
                    }
                    else if (HERB_NAMES.has(item.name) || game_1.ENCHANT_MATERIAL_MAP[item.name]) {
                        const current = character.materialInventory?.get(item.name) || 0;
                        character.materialInventory.set(item.name, current + item.quantity);
                        character.markModified('materialInventory');
                    }
                    else {
                        const current = character.pillInventory?.get(item.name) || 0;
                        character.pillInventory.set(item.name, current + item.quantity);
                    }
                }
                else if (item.type === 'pill' || item.type === 'challenge_book') {
                    const current = character.pillInventory?.get(item.name) || 0;
                    character.pillInventory.set(item.name, current + item.quantity);
                }
            }
        }
        // Bonus exp from passive
        const bonusExp = extraExpPct > 0 ? Math.floor(rewards.exp * extraExpPct) : 0;
        const attrsDocFB = await models_1.Attribute.findOne({ characterId });
        const expBoost = attrsDocFB?.pillBuff?.expBoost || 0;
        const pillBoostExp = expBoost > 0 ? Math.floor(rewards.exp * expBoost) : 0;
        // 普渡众仙
        let onlineExpBonus = 0;
        try {
            const passives = await AttributeService_1.attributeService.getPassiveEffects(characterId);
            const puDu = passives.find(p => p.name === '普渡众仙');
            if (puDu) {
                const redis = (0, redis_1.getRedis)();
                const onlineCount = await redis.scard('online:users');
                const perPlayer = puDu.effect.perPlayerPct || 0;
                const maxPct = puDu.effect.maxPct || 0;
                const pct = Math.min(perPlayer * onlineCount, maxPct);
                if (pct > 0)
                    onlineExpBonus = Math.floor(rewards.exp * pct);
            }
        }
        catch { /* Redis unavailable */ }
        const totalExpGained = rewards.exp + bonusExp + pillBoostExp + onlineExpBonus;
        character.exp += totalExpGained;
        character.spiritStones += rewards.spiritStones;
        // effectiveAttrs already fetched above (line ~163)
        character.maxHp = effectiveAttrs.maxHp;
        character.currentHp = effectiveAttrs.maxHp;
        character.shield = 0;
        character.isInBattle = false;
        await character.save();
        // 成就追踪：击杀数和经验
        try {
            const killCount = mapConfig?.monsterCount || 0;
            if (killCount > 0) {
                await AchievementService_1.achievementService.updateProgress(characterId.toString(), 'kill_monster', killCount);
            }
            if (totalExpGained > 0) {
                await AchievementService_1.achievementService.updateProgress(characterId.toString(), 'total_exp', totalExpGained);
            }
        }
        catch (e) {
            console.error('[Achievement] Failed to update battle progress:', e);
        }
        // 宗门任务#1：斩妖除魔（按地图怪物数追踪击杀）
        if (character.sectId && mapConfig) {
            try {
                await SectService_1.sectService.updateMissionProgress(character._id, 'daily', 1, mapConfig.monsterCount);
            }
            catch (e) {
                console.error('[Battle] Failed to update sect mission:', e);
            }
        }
        return {
            victory: true,
            rewards: {
                ...rewards,
                bonusExp,
                totalExp: totalExpGained,
            },
        };
    }
}
exports.BattleService = BattleService;
exports.battleService = new BattleService();
//# sourceMappingURL=BattleService.js.map