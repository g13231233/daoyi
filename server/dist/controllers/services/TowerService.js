"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.towerService = exports.TowerService = void 0;
const models_1 = require("../models");
const AttributeService_1 = require("./AttributeService");
const SectService_1 = require("./SectService");
const BattleShared_1 = require("./BattleShared");
const game_1 = require("../types/game");
const redis_1 = require("../config/redis");
function randomRarity(min, max) {
    const rarities = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色'];
    const minIdx = rarities.indexOf(min);
    const maxIdx = rarities.indexOf(max);
    const idx = minIdx + Math.floor(Math.random() * (maxIdx - minIdx + 1));
    return rarities[idx];
}
class TowerService {
    /**
     * Build monster state from config
     */
    buildMonsterState(config) {
        const rarity = randomRarity(config.minRarity, config.maxRarity);
        const state = {
            id: 0, name: config.name,
            hp: config.hp, maxHp: config.hp,
            attack: config.attack, skill: config.skill || 0,
            defense: config.defense, speed: config.speed || 1.0,
            critRate: config.critRate || 0.05, critDmg: config.critDmg || 1.5,
            dodge: config.dodge || 0.05,
            burnDps: 0, burnDuration: 0, burnRemaining: 0, burnAccum: 0,
            activeSkills: (config.activeSkills || []).map((as, idx) => {
                const cfg = game_1.ACTIVE_SKILLS[as.name];
                const rd = cfg?.damageByRarity[rarity];
                return { name: as.name, rarity, cooldown: rd?.cooldown || 7, remainingCooldown: idx };
            }),
            passives: (config.passives || []).map(p => ({ name: p, rarity })),
            shield: 0, attackBoost: 0, dmgReduction: 0, stealRate: 0,
            regenPct: 0, shieldPct: 0, swordTrigger: 0, swordDmgPct: 0,
            penetratePct: 0, hpPctBonus: 0, heartDemonTrigger: 0, heartDemonDmg: 0,
            healEnemyPct: 0, healSelfPct: 0, healBlocked: false, tickCounter: 0,
            hpCostPct: 0, atkSpeedPct: 0,
        };
        if (config.passives) {
            for (const pName of config.passives) {
                const cfg = game_1.PASSIVE_SKILLS[pName];
                if (!cfg || cfg.type !== 'passive')
                    continue;
                const effect = cfg.effectByRarity[rarity];
                if (!effect)
                    continue;
                if ('attackPct' in effect)
                    state.attackBoost += effect.attackPct;
                if ('dmgReduction' in effect)
                    state.dmgReduction = Math.max(state.dmgReduction, effect.dmgReduction);
                if ('stealRate' in effect)
                    state.stealRate = Math.max(state.stealRate, effect.stealRate);
                if ('regenPct' in effect)
                    state.regenPct = Math.max(state.regenPct, effect.regenPct);
                if ('shieldPct' in effect)
                    state.shieldPct = Math.max(state.shieldPct, effect.shieldPct);
                if ('triggerRate' in effect && 'swordDmgPct' in effect) {
                    state.swordTrigger = Math.max(state.swordTrigger, effect.triggerRate || 0);
                    state.swordDmgPct = Math.max(state.swordDmgPct, effect.swordDmgPct || 0);
                }
                if ('triggerRate' in effect && 'damagePct' in effect) {
                    state.heartDemonTrigger = Math.max(state.heartDemonTrigger, effect.triggerRate || 0);
                    state.heartDemonDmg = Math.max(state.heartDemonDmg, effect.damagePct || 0);
                }
                if ('penetratePct' in effect)
                    state.penetratePct = Math.max(state.penetratePct, effect.penetratePct);
                if ('hpPct' in effect)
                    state.hpPctBonus = Math.max(state.hpPctBonus, effect.hpPct);
                if ('teamHealPct' in effect)
                    state.healSelfPct = Math.max(state.healSelfPct, effect.teamHealPct);
                if ('hpCostPct' in effect)
                    state.hpCostPct = Math.max(state.hpCostPct, effect.hpCostPct);
                if ('atkSpeedPct' in effect)
                    state.atkSpeedPct = Math.max(state.atkSpeedPct, effect.atkSpeedPct);
            }
        }
        if (state.atkSpeedPct > 0) {
            state.speed = Math.min(state.speed * (1 + state.atkSpeedPct), state.speed * 5);
        }
        if (state.attackBoost > 0) {
            state.attack = Math.floor(state.attack * (1 + state.attackBoost));
        }
        if (state.hpPctBonus > 0) {
            const bonusHp = Math.floor(state.maxHp * state.hpPctBonus);
            state.maxHp += bonusHp;
            state.hp += bonusHp;
        }
        return state;
    }
    async getProgress(characterId) {
        let progress = await models_1.TowerProgress.findOne({ characterId });
        if (!progress) {
            progress = await models_1.TowerProgress.create({ characterId, highestFloor: 0, currentFloor: 1, floorCache: [] });
        }
        return progress;
    }
    async getOrCreateFloorCache(progress, floor) {
        const existing = progress.floorCache?.find((f) => f.floor === floor);
        if (existing)
            return existing;
        const isBoss = floor % 10 === 0;
        const passives = this.pickPassives(floor, isBoss);
        const name = isBoss ? `第${floor}层守卫` : `塔妖·${floor}层`;
        const rarity = randomRarity(isBoss ? '白色' : '白色', isBoss ? '彩色' : '紫色');
        progress.floorCache.push({ floor, monsterPassives: passives, monsterName: name, monsterRarity: rarity });
        await progress.save();
        return { monsterPassives: passives, monsterName: name, monsterRarity: rarity };
    }
    async getFloorInfo(characterId, floor) {
        let progress = await models_1.TowerProgress.findOne({ characterId });
        if (!progress) {
            progress = await models_1.TowerProgress.create({ characterId, highestFloor: 0, currentFloor: 1, floorCache: [] });
        }
        const cached = await this.getOrCreateFloorCache(progress, floor);
        const scale = 1 + (floor - 1) * 0.08;
        const base = game_1.TOWER_BASE_MONSTER;
        const bossFloor = floor % 10 === 0;
        return {
            floor,
            isBoss: bossFloor,
            monsters: [{
                    ...base,
                    name: cached.monsterName,
                    hp: Math.floor(base.hp * scale),
                    attack: Math.floor(base.attack * scale),
                    skill: Math.floor(base.skill * scale),
                    defense: Math.floor(base.defense * scale),
                    passives: cached.monsterPassives,
                    rarity: cached.monsterRarity,
                }],
            rewards: this.getFloorRewards(floor),
        };
    }
    pickPassives(floor, isBoss) {
        const count = isBoss ? Math.min(4, 1 + Math.floor(floor / 10)) : Math.min(3, 1 + Math.floor(floor / 5));
        const pool = [...game_1.TOWER_MONSTER_PASSIVE_POOL];
        const picked = [];
        for (let i = 0; i < count && pool.length > 0; i++) {
            const idx = Math.floor(Math.random() * pool.length);
            picked.push(pool.splice(idx, 1)[0]);
        }
        return picked;
    }
    getFloorRewards(floor, reduced = false) {
        const baseExp = 50 + floor * 15;
        const baseStones = 20 + floor * 8;
        const ratio = reduced ? 0.5 : 1;
        return {
            exp: Math.floor(baseExp * ratio),
            spiritStones: Math.floor(baseStones * ratio),
            bonusExp: Math.floor(baseExp * 0.1 * ratio),
        };
    }
    async startFloor(characterId, floor) {
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new Error('Character not found');
        const attrs = await AttributeService_1.attributeService.getEffectiveAttributes(characterId);
        const passiveEffects = await AttributeService_1.attributeService.getPassiveEffects(characterId);
        const playerState = (0, BattleShared_1.buildPlayerState)(attrs, character, passiveEffects);
        // Reset HP to full for each floor
        playerState.hp = playerState.maxHp;
        // Apply pill buffs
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
        // Build floor monster (use cached passives so monsters don't change on refresh)
        let progress = await models_1.TowerProgress.findOne({ characterId });
        if (!progress) {
            progress = await models_1.TowerProgress.create({ characterId, highestFloor: 0, currentFloor: 1, floorCache: [] });
        }
        const cached = await this.getOrCreateFloorCache(progress, floor);
        const isBossFloor = floor % 10 === 0;
        const scale = 1 + (floor - 1) * 0.08;
        const base = game_1.TOWER_BASE_MONSTER;
        const monsterConfig = {
            name: cached.monsterName,
            hp: Math.floor(base.hp * scale),
            attack: Math.floor(base.attack * scale),
            skill: Math.floor(base.skill * scale),
            defense: Math.floor(base.defense * scale),
            speed: base.speed || 1.0,
            critRate: base.critRate || 0.05,
            critDmg: base.critDmg || 1.5,
            dodge: base.dodge || 0.05,
            minRarity: cached.monsterRarity,
            maxRarity: cached.monsterRarity,
            passives: cached.monsterPassives,
            activeSkills: [],
            expReward: 0,
            stoneReward: 0,
            isBoss: isBossFloor,
        };
        const monster = this.buildMonsterState(monsterConfig);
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
            monsters: [monster],
            skills: skillStates,
            passiveSkills: passiveSkillNames,
            floor,
            isBoss: floor % 10 === 0,
        };
    }
    async finishFloor(characterId, floor, victory) {
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new Error('Character not found');
        let progress = await models_1.TowerProgress.findOne({ characterId });
        if (!progress) {
            progress = await models_1.TowerProgress.create({ characterId, highestFloor: 0, currentFloor: 1, floorCache: [] });
        }
        const isNewFloor = floor > progress.highestFloor;
        const reduced = !isNewFloor;
        if (victory) {
            const rewards = this.getFloorRewards(floor, reduced);
            // 预生成下一层的怪物缓存，确保玩家进入下一层时功法已固定
            const nextFloor = floor + 1;
            const nextCached = progress.floorCache?.find((f) => f.floor === nextFloor);
            if (!nextCached) {
                const isNextBoss = nextFloor % 10 === 0;
                const nextPassives = this.pickPassives(nextFloor, isNextBoss);
                const nextRarity = randomRarity('白色', isNextBoss ? '彩色' : '紫色');
                progress.floorCache.push({
                    floor: nextFloor,
                    monsterPassives: nextPassives,
                    monsterName: isNextBoss ? `第${nextFloor}层守卫` : `塔妖·${nextFloor}层`,
                    monsterRarity: nextRarity,
                });
            }
            // Apply bonus exp from passive (吸星大法)
            const passives = await AttributeService_1.attributeService.getPassiveEffects(characterId);
            const xxdh = passives.find(p => p.name === '吸星大法');
            const extraExpPct = xxdh ? xxdh.effect.expBonus : 0;
            // 普渡众仙
            let onlineExpBonus = 0;
            try {
                const pdzx = passives.find(p => p.name === '普渡众仙');
                if (pdzx) {
                    const redis = (0, redis_1.getRedis)();
                    const onlineCount = await redis.scard('online:users');
                    const perPlayer = pdzx.effect.perPlayerPct || 0;
                    const maxPct = pdzx.effect.maxPct || 0;
                    const pct = Math.min(perPlayer * onlineCount, maxPct);
                    if (pct > 0)
                        onlineExpBonus = Math.floor(rewards.exp * pct);
                }
            }
            catch { /* Redis unavailable */ }
            const bonusExp = extraExpPct > 0 ? Math.floor(rewards.exp * extraExpPct) : 0;
            character.exp += rewards.exp + bonusExp + onlineExpBonus;
            character.spiritStones += rewards.spiritStones;
            // Update progress
            if (isNewFloor) {
                progress.highestFloor = floor;
            }
            progress.currentFloor = floor + 1;
            if (isNewFloor) {
                progress.totalFloorsCleared += 1;
            }
            await progress.save();
            // Restore character
            const effectiveAttrs = await AttributeService_1.attributeService.getEffectiveAttributes(characterId);
            character.maxHp = effectiveAttrs.maxHp;
            character.currentHp = effectiveAttrs.maxHp;
            character.shield = 0;
            await character.save();
            // 宗门任务#4：通天试炼（每日，追踪通关层数）
            if (character.sectId) {
                SectService_1.sectService.updateMissionProgress(character._id, 'daily', 4, 1).catch(() => { });
            }
            return {
                victory,
                floor,
                nextFloor: floor + 1,
                rewards,
                isNewFloor,
            };
        }
        // Defeat — restore character HP
        const effectiveAttrs = await AttributeService_1.attributeService.getEffectiveAttributes(characterId);
        character.maxHp = effectiveAttrs.maxHp;
        character.currentHp = effectiveAttrs.maxHp;
        character.shield = 0;
        await character.save();
        return {
            victory,
            floor,
            nextFloor: floor,
            rewards: null,
        };
    }
}
exports.TowerService = TowerService;
exports.towerService = new TowerService();
