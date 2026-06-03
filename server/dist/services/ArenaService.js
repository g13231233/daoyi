"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.arenaService = exports.ArenaService = void 0;
const models_1 = require("../models");
const middleware_1 = require("../middleware");
const AttributeService_1 = require("./AttributeService");
const SectService_1 = require("./SectService");
const MailService_1 = require("./MailService");
const BattleShared_1 = require("./BattleShared");
const game_1 = require("../types/game");
class ArenaService {
    /**
     * Initialize 30 arena ranking slots if they don't exist
     */
    async initSlots() {
        const count = await models_1.ArenaRanking.countDocuments();
        if (count >= 30)
            return;
        const existing = await models_1.ArenaRanking.find().select('rank');
        const existingRanks = new Set(existing.map(r => r.rank));
        const slots = [];
        for (let rank = 1; rank <= 30; rank++) {
            if (!existingRanks.has(rank)) {
                slots.push({ rank });
            }
        }
        if (slots.length > 0) {
            await models_1.ArenaRanking.insertMany(slots);
            console.log(`[Arena] Created ${slots.length} missing ranking slots`);
        }
    }
    /**
     * Get arena ranking list
     */
    async getRanking() {
        await this.initSlots();
        const rankings = await models_1.ArenaRanking.find()
            .sort({ rank: 1 })
            .populate('characterId', 'name realm realmLevel nameEffect');
        return rankings.map(r => ({
            rank: r.rank,
            characterId: r.characterId?._id?.toString(),
            name: r.characterId?.name || '空位',
            realm: r.characterId?.realm || '-',
            realmLevel: r.characterId?.realmLevel || 0,
            nameEffect: r.characterId?.nameEffect || '',
            bonus: this.calculateBonus(r.rank),
            defenseSchemeIndex: r.defenseSchemeIndex || 1,
        }));
    }
    /**
     * Calculate cultivation speed bonus based on rank
     */
    calculateBonus(rank) {
        const clamped = Math.max(1, Math.min(30, rank));
        if (clamped === 1)
            return 0.30;
        if (clamped === 30)
            return 0.01;
        return 0.30 - (clamped - 1) * (0.29 / 29);
    }
    /**
     * Occupy an empty position
     */
    async occupyPosition(characterId, rank) {
        const existing = await models_1.ArenaRanking.findOne({ characterId });
        if (existing)
            throw new middleware_1.AppError(6001, '已有占领位置');
        const position = await models_1.ArenaRanking.findOne({ rank });
        if (!position)
            throw new middleware_1.AppError(6002, '位置不存在');
        if (position.characterId)
            throw new middleware_1.AppError(6003, '该位置已被占领');
        position.characterId = characterId;
        position.occupiedAt = new Date();
        await position.save();
        return { rank, bonus: this.calculateBonus(rank) };
    }
    /**
     * Start an arena challenge battle — build both sides' states
     */
    async startBattle(characterId, targetRank) {
        // Check not self
        const challengerRank = await models_1.ArenaRanking.findOne({ characterId });
        if (challengerRank && challengerRank.rank === targetRank) {
            throw new middleware_1.AppError(6005, '不能挑战自己');
        }
        // Can only challenge higher ranks (lower number), not lower ranks
        if (challengerRank && targetRank > challengerRank.rank) {
            throw new middleware_1.AppError(6010, '只能向上挑战，不能挑战排名低于自己的对手');
        }
        // Check position occupied
        const target = await models_1.ArenaRanking.findOne({ rank: targetRank });
        if (!target || !target.characterId)
            throw new middleware_1.AppError(6002, '目标位置无人占领');
        // Check 挑战书
        const challengerChar = await models_1.Character.findById(characterId);
        if (!challengerChar)
            throw new middleware_1.AppError(2004, '角色不存在');
        const challengeBookQty = challengerChar.pillInventory?.get('挑战书') || 0;
        if (challengeBookQty < 1) {
            throw new middleware_1.AppError(6009, '需要挑战书才能挑战');
        }
        // ---- Build challenger state ----
        const challengerAttrs = await AttributeService_1.attributeService.getEffectiveAttributes(characterId);
        const challengerPassiveEffects = await AttributeService_1.attributeService.getPassiveEffects(characterId);
        const challengerPlayerState = (0, BattleShared_1.buildPlayerState)(challengerAttrs, challengerChar, challengerPassiveEffects, true);
        challengerPlayerState.hp = challengerPlayerState.maxHp;
        // Apply pill buffs to challenger
        const attrsDoc = await models_1.Attribute.findOne({ characterId });
        if (attrsDoc?.pillBuff) {
            if (attrsDoc.pillBuff.hpRegen) {
                challengerPlayerState.regenPct = Math.max(challengerPlayerState.regenPct, attrsDoc.pillBuff.hpRegen);
            }
            if (attrsDoc.pillBuff.defenseBoost) {
                challengerPlayerState.dmgReduction = Math.max(challengerPlayerState.dmgReduction, attrsDoc.pillBuff.defenseBoost);
            }
        }
        if (challengerChar.shield > 0) {
            challengerPlayerState.shield = challengerChar.shield;
        }
        // 涅槃丹: apply revive-once buff from active pill buffs
        const arenaNow = new Date();
        const arenaActiveBuffs = (challengerChar.pillBuffs || []).filter((b) => b.expiresAt > arenaNow);
        for (const buff of arenaActiveBuffs) {
            if (buff.effect?.reviveFullPct) {
                challengerPlayerState.autoRescueFullPct = Math.max(challengerPlayerState.autoRescueFullPct, buff.effect.reviveFullPct);
            }
        }
        // Challenger's active skills
        const challengerSkills = [];
        if (challengerChar.equippedSkills && challengerChar.equippedSkills.length > 0) {
            const skills = await models_1.Skill.find({ _id: { $in: challengerChar.equippedSkills } });
            skills.forEach((s) => {
                const config = game_1.ALL_SKILLS[s.skillName];
                if (!config || config.type !== 'active')
                    return;
                const rarityData = config.damageByRarity?.[s.rarity];
                if (!rarityData)
                    return;
                challengerSkills.push({
                    index: challengerSkills.length,
                    name: s.skillName,
                    rarity: s.rarity,
                    cooldown: rarityData.cooldown,
                    remainingCooldown: 0,
                    type: 'active',
                });
            });
        }
        const challengerPassiveSkillNames = challengerPassiveEffects.map((pe) => ({
            name: pe.name,
            rarity: pe.rarity,
        }));
        // ---- Build defender state ----
        const defenderChar = await models_1.Character.findById(target.characterId);
        if (!defenderChar)
            throw new middleware_1.AppError(2004, '防守方角色不存在');
        const defenderAttrs = await AttributeService_1.attributeService.getEffectiveAttributes(target.characterId);
        // Load defender's defense scheme skills
        const defenseScheme = await models_1.SkillScheme.findOne({ characterId: target.characterId, schemeIndex: target.defenseSchemeIndex || 1 });
        let defenderSkillIds = [];
        if (defenseScheme && defenseScheme.skillIds.length > 0) {
            defenderSkillIds = defenseScheme.skillIds;
        }
        else {
            // Fall back to equipped skills
            defenderSkillIds = defenderChar.equippedSkills || [];
        }
        const defenderSkillsData = await models_1.Skill.find({ _id: { $in: defenderSkillIds } });
        // Build defender passive effects manually (using defense scheme skills)
        const defenderPassiveEffects = [];
        const defenderActiveSkillStates = [];
        for (const skill of defenderSkillsData) {
            const activeConfig = game_1.ACTIVE_SKILLS[skill.skillName];
            const passiveConfig = game_1.PASSIVE_SKILLS[skill.skillName];
            if (activeConfig) {
                const rarityData = activeConfig.damageByRarity[skill.rarity];
                if (rarityData) {
                    defenderActiveSkillStates.push({
                        index: defenderActiveSkillStates.length,
                        name: skill.skillName,
                        rarity: skill.rarity,
                        cooldown: rarityData.cooldown,
                        remainingCooldown: 0,
                        type: 'active',
                    });
                }
            }
            else if (passiveConfig) {
                const effect = passiveConfig.effectByRarity[skill.rarity];
                if (effect) {
                    defenderPassiveEffects.push({
                        name: skill.skillName,
                        rarity: skill.rarity,
                        effect: effect,
                    });
                }
            }
        }
        // Build defender as player state first, then convert to monster
        const defenderPlayerState = (0, BattleShared_1.buildPlayerState)(defenderAttrs, defenderChar, defenderPassiveEffects, true);
        defenderPlayerState.hp = defenderPlayerState.maxHp;
        // Apply pill buffs to defender
        const defenderAttrsDoc = await models_1.Attribute.findOne({ characterId: target.characterId });
        if (defenderAttrsDoc?.pillBuff) {
            if (defenderAttrsDoc.pillBuff.hpRegen) {
                defenderPlayerState.regenPct = Math.max(defenderPlayerState.regenPct, defenderAttrsDoc.pillBuff.hpRegen);
            }
            if (defenderAttrsDoc.pillBuff.defenseBoost) {
                defenderPlayerState.dmgReduction = Math.max(defenderPlayerState.dmgReduction, defenderAttrsDoc.pillBuff.defenseBoost);
            }
        }
        // Convert defender to monster state for use with processTick
        const defenderMonster = this.buildDefenderMonsterState(defenderPlayerState, defenderActiveSkillStates, defenderPassiveEffects, defenderChar.name);
        // Store battle info for finish
        // We store the defender info in the ranking temporarily or pass it back for the client to use in tick calls
        return {
            player: challengerPlayerState,
            monsters: [defenderMonster],
            skills: challengerSkills,
            passiveSkills: challengerPassiveSkillNames,
            targetRank,
            defenderName: defenderChar.name,
        };
    }
    /**
     * Convert a defender's player state and skills into a MonsterState for use with processTick
     */
    buildDefenderMonsterState(defender, skills, passiveEffects, name) {
        const state = {
            id: -1,
            name: name || '防守者',
            hp: defender.hp,
            maxHp: defender.maxHp,
            attack: defender.attack,
            skill: defender.skill || 0,
            defense: defender.defense,
            speed: defender.speed,
            critRate: defender.critRate / 100,
            critDmg: defender.critDmg,
            dodge: defender.dodge / 100,
            burnDps: 0, burnDuration: 0, burnRemaining: 0, burnAccum: 0,
            activeSkills: skills.map((s, idx) => ({
                name: s.name,
                rarity: s.rarity,
                cooldown: s.cooldown,
                remainingCooldown: idx, // stagger initial cooldowns
            })),
            passives: passiveEffects.map(pe => ({ name: pe.name, rarity: pe.rarity })),
            shield: defender.shield || 0,
            attackBoost: 0,
            dmgReduction: defender.dmgReduction || 0,
            stealRate: defender.stealRate || 0,
            regenPct: defender.regenPct || 0,
            shieldPct: defender.shieldPct || 0,
            swordTrigger: defender.swordTrigger || 0,
            swordDmgPct: defender.swordDmgPct || 0,
            penetratePct: defender.penetratePct || 0,
            hpPctBonus: 0,
            heartDemonTrigger: 0,
            heartDemonDmg: 0,
            healSelfPct: 0,
            healBlocked: false,
            tickCounter: 0,
            hpCostPct: 0,
            atkSpeedPct: 0,
            block: defender.block || 0,
            thorns: defender.thorns || 0,
            hit: (defender.hit || 0) / 100,
            lifeSteal: defender.lifeSteal || 0,
            fortune: 0, controlImmune: 0,
            penetrate: defender.penetrate || 0,
            healAmplify: defender.healAmplify || 0,
            slowPct: 0, vulnerabilityPct: 0, debuffRemaining: 0,
            hotHealPct: 0, hotRemaining: 0, hotAccum: 0,
            regenAccum: 0, hpCostAccum: 0,
        };
        // Apply additional monster-specific passive effects from defense scheme
        for (const pe of passiveEffects) {
            switch (pe.name) {
                case '太阴冥咒':
                    state.heartDemonTrigger = (pe.effect.triggerRate || 0);
                    state.heartDemonDmg = (pe.effect.damagePct || 0);
                    break;
                case '仁心真经':
                    state.healSelfPct = (pe.effect.teamHealPct || 0);
                    break;
                case '化血魔功':
                    state.hpCostPct = pe.effect.hpCostPct || 0;
                    state.atkSpeedPct = pe.effect.atkSpeedPct || 0;
                    break;
            }
        }
        if (state.atkSpeedPct > 0) {
            state.speed = Math.min(state.speed * (1 + state.atkSpeedPct), state.speed * 5);
        }
        if (state.dmgReduction > 0) {
            state.dmgReduction = Math.min(state.dmgReduction, 0.5);
        }
        return state;
    }
    /**
     * Finish an arena challenge battle — apply results
     */
    async finishBattle(characterId, targetRank, victory) {
        const challengerChar = await models_1.Character.findById(characterId);
        if (!challengerChar)
            throw new middleware_1.AppError(2004, '角色不存在');
        const target = await models_1.ArenaRanking.findOne({ rank: targetRank });
        if (!target)
            throw new middleware_1.AppError(6002, '目标位置不存在');
        if (victory) {
            // Consume 挑战书 on win
            const currentQty = challengerChar.pillInventory?.get('挑战书') || 0;
            if (currentQty <= 1) {
                challengerChar.pillInventory.delete('挑战书');
            }
            else {
                challengerChar.pillInventory.set('挑战书', currentQty - 1);
            }
            challengerChar.markModified('pillInventory');
            await challengerChar.save();
            // 宗门每周任务#1：斩仙试炼（追踪胜利场次）
            if (challengerChar.sectId) {
                SectService_1.sectService.updateMissionProgress(challengerChar._id, 'weekly', 1, 1).catch(() => { });
            }
            // 宗门每日任务#9：斩仙试炼（挑战即算，不论输赢）
            if (challengerChar.sectId) {
                SectService_1.sectService.updateMissionProgress(challengerChar._id, 'daily', 9, 1).catch(() => { });
            }
            // Swap positions: challenger takes target's rank, defender gets challenger's old rank
            const challengerExisting = await models_1.ArenaRanking.findOne({ characterId });
            if (challengerExisting) {
                const challengerOldRank = challengerExisting.rank;
                if (challengerOldRank === targetRank) {
                    return { victory, newRank: targetRank, bonus: this.calculateBonus(targetRank) };
                }
                // Capture defender's characterId BEFORE the swap
                const defenderCharId = target.characterId;
                // Three-step swap to avoid MongoDB unique index violation on rank:
                // Step 1: Free up challenger's old rank via raw updateOne (bypass Mongoose min:1)
                await models_1.ArenaRanking.updateOne({ _id: challengerExisting._id }, { $set: { rank: -1 } });
                // Step 2: Move defender (target) into challenger's old rank — keep defender's characterId
                target.rank = challengerOldRank;
                await target.save();
                // Step 3: Move challenger into target's rank
                challengerExisting.rank = targetRank;
                challengerExisting.characterId = characterId;
                challengerExisting.occupiedAt = new Date();
                await challengerExisting.save();
                // Restore both challenger and defender HP
                const restoreHp = async (cid) => {
                    const c = await models_1.Character.findById(cid);
                    if (c) {
                        const attrs = await AttributeService_1.attributeService.getEffectiveAttributes(cid);
                        c.currentHp = attrs.maxHp;
                        c.shield = 0;
                        await c.save();
                    }
                };
                await restoreHp(characterId);
                if (defenderCharId)
                    await restoreHp(defenderCharId);
                // Send mail to defeated defender
                if (defenderCharId) {
                    const challengerName = challengerChar.name;
                    MailService_1.mailService.sendMail(defenderCharId, '斩仙台——位置被夺', `道友 ${challengerName} 挑战了你的斩仙台第${targetRank}名位置，挑战成功，你的排名已被取代。`).catch(() => { });
                }
            }
            else {
                // Challenger doesn't have a rank yet — take over target's position
                const noRankDefenderId = target.characterId;
                target.characterId = characterId;
                target.occupiedAt = new Date();
                await target.save();
                // Restore challenger HP
                const restoreHp = async (cid) => {
                    const c = await models_1.Character.findById(cid);
                    if (c) {
                        const attrs = await AttributeService_1.attributeService.getEffectiveAttributes(cid);
                        c.currentHp = attrs.maxHp;
                        c.shield = 0;
                        await c.save();
                    }
                };
                await restoreHp(characterId);
                // Send mail to defeated defender
                if (noRankDefenderId) {
                    const challengerName = challengerChar.name;
                    MailService_1.mailService.sendMail(noRankDefenderId, '斩仙台——位置被夺', `道友 ${challengerName} 挑战了你的斩仙台第${targetRank}名位置，挑战成功，你的排名已被取代。`).catch(() => { });
                }
            }
            return { victory, newRank: targetRank, bonus: this.calculateBonus(targetRank) };
        }
        else {
            // Defeat — lose 1% current exp (挑战书 NOT consumed)
            const expLoss = Math.floor(challengerChar.exp * 0.01);
            challengerChar.exp = Math.max(0, challengerChar.exp - expLoss);
            challengerChar.currentHp = challengerChar.maxHp;
            challengerChar.shield = 0;
            await challengerChar.save();
            // Send mail to defender that someone failed to challenge them
            const defenderId = target.characterId;
            if (defenderId) {
                const challengerName = challengerChar.name;
                MailService_1.mailService.sendMail(defenderId, '斩仙台——挑战失败', `道友 ${challengerName} 挑战你的斩仙台第${targetRank}名位置，挑战失败。`).catch(() => { });
            }
            return { victory: false, expLoss };
        }
    }
    async setDefenseScheme(characterId, schemeIndex) {
        if (schemeIndex < 1 || schemeIndex > 5)
            throw new middleware_1.AppError(6007, '方案索引无效');
        const position = await models_1.ArenaRanking.findOne({ characterId });
        if (!position)
            throw new middleware_1.AppError(6006, '未占领任何位置');
        const scheme = await models_1.SkillScheme.findOne({ characterId, schemeIndex });
        if (!scheme)
            throw new middleware_1.AppError(6008, '该功法方案不存在');
        position.defenseSchemeIndex = schemeIndex;
        await position.save();
        return { defenseSchemeIndex: schemeIndex };
    }
}
exports.ArenaService = ArenaService;
exports.arenaService = new ArenaService();
//# sourceMappingURL=ArenaService.js.map