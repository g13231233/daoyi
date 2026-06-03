"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.teamBattleService = exports.TeamBattleService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const models_1 = require("../models");
const middleware_1 = require("../middleware");
const AttributeService_1 = require("./AttributeService");
const BattleShared_1 = require("./BattleShared");
const DropService_1 = require("./DropService");
const AchievementService_1 = require("./AchievementService");
const game_1 = require("../types/game");
const utils_1 = require("../utils");
const socket_1 = require("../socket");
const HERB_NAMES = new Set(game_1.FARM_HERBS.map(h => h.name));
class TeamBattleService {
    rooms = new Map();
    /**
     * Create a team battle room and start per-entity attack timers
     */
    async createBattleRoom(teamId, leaderId) {
        if (this.rooms.has(teamId)) {
            throw new middleware_1.AppError(8010, '该队伍已开始战斗');
        }
        const team = await models_1.TeamRoom.findById(new mongoose_1.default.Types.ObjectId(teamId));
        if (!team)
            throw new middleware_1.AppError(8003, '队伍不存在');
        if (team.status !== 'recruiting')
            throw new middleware_1.AppError(8004, '战斗已开始');
        // Only leader can start
        if (team.leaderId.toString() !== leaderId.toString()) {
            throw new middleware_1.AppError(8007, '只有队长可以开始挑战');
        }
        // Load map config (needed for圣墟 checks)
        const mapConfig = game_1.MAP_CONFIG.find(m => m.id === team.mapId);
        if (!mapConfig)
            throw new middleware_1.AppError(7001, '地图不存在');
        // Check stamina for all members
        const members = await models_1.Character.find({ _id: { $in: team.members } });
        const staminaCost = mapConfig.type === '圣墟' ? 10 : 5;
        for (const member of members) {
            if (member.stamina < staminaCost) {
                throw new middleware_1.AppError(7002, `队员 ${member.name} 体力不足，需要 ${staminaCost} 点体力`);
            }
        }
        // 圣墟特殊检查
        if (mapConfig.type === '圣墟') {
            // 强制满 4 人
            if (team.members.length < 4) {
                throw new middleware_1.AppError(8011, '圣墟需 4 人组队才能开始');
            }
            for (const member of members) {
                if (!member.heavenTokens || member.heavenTokens < 1) {
                    throw new middleware_1.AppError(7002, `队员 ${member.name} 仙界令牌不足`);
                }
            }
        }
        // Deduct stamina
        for (const member of members) {
            member.stamina -= staminaCost;
            await member.save();
        }
        // 圣墟扣除仙界令牌
        if (mapConfig.type === '圣墟') {
            for (const member of members) {
                member.heavenTokens -= 1;
                await member.save();
            }
        }
        if (!mapConfig.waves)
            throw new middleware_1.AppError(7003, '该地图没有波次配置');
        const wave1Ids = mapConfig.waves[1];
        if (!wave1Ids || wave1Ids.length === 0)
            throw new middleware_1.AppError(7003, '该地图没有怪物');
        const wave1Configs = game_1.MONSTER_CONFIG.filter(m => wave1Ids.includes(m.id));
        const monsterStates = (0, BattleShared_1.buildMonsterStates)(wave1Configs);
        // Build member battle states
        const memberStates = [];
        for (const member of members) {
            const attrs = await AttributeService_1.attributeService.getEffectiveAttributes(member._id);
            const passiveEffects = await AttributeService_1.attributeService.getPassiveEffects(member._id);
            const playerState = (0, BattleShared_1.buildPlayerState)(attrs, member, passiveEffects, false);
            // Apply pill buffs
            const attrsDoc = await models_1.Attribute.findOne({ characterId: member._id });
            if (attrsDoc?.pillBuff) {
                if (attrsDoc.pillBuff.hpRegen) {
                    playerState.regenPct = Math.max(playerState.regenPct, attrsDoc.pillBuff.hpRegen);
                }
                if (attrsDoc.pillBuff.defenseBoost) {
                    playerState.dmgReduction = Math.max(playerState.dmgReduction, attrsDoc.pillBuff.defenseBoost);
                }
            }
            if (member.shield > 0) {
                playerState.shield = member.shield;
            }
            // 龙涎丹/浩元丹/金鼎丹/辟邪丹: check active buffs for battle-start effects
            const tbNow = new Date();
            const tbActiveBuffs = (member.pillBuffs || []).filter((b) => b.expiresAt > tbNow);
            for (const buff of tbActiveBuffs) {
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
            // Get equipped skills
            const skillStates = [];
            if (member.equippedSkills && member.equippedSkills.length > 0) {
                const skills = await models_1.Skill.find({ _id: { $in: member.equippedSkills } });
                skills.forEach((s, idx) => {
                    const config = game_1.ALL_SKILLS[s.skillName];
                    if (!config || config.type !== 'active')
                        return;
                    const rarityData = config.damageByRarity?.[s.rarity];
                    if (!rarityData)
                        return;
                    skillStates.push({
                        index: idx,
                        name: s.skillName,
                        rarity: s.rarity,
                        cooldown: rarityData.cooldown,
                        remainingCooldown: 0,
                        type: 'active',
                    });
                });
            }
            memberStates.push({
                characterId: member._id,
                name: member.name,
                playerState,
                skills: skillStates,
                passiveSkills: passiveEffects.map((pe) => ({
                    name: pe.name,
                    rarity: pe.rarity,
                })),
                isAlive: true,
                lastSkillUsed: null,
                totalDamage: 0,
                totalHealing: 0,
                totalShielded: 0,
            });
        }
        // Create room
        const room = {
            teamId,
            mapId: team.mapId,
            currentWave: 1,
            attackTimers: new Map(),
            statusTimer: null,
            cleanupTimer: null,
            monsters: monsterStates,
            members: memberStates,
            targetMonsterId: null,
            finished: false,
            victory: false,
            battleStartTime: Date.now(),
        };
        this.rooms.set(teamId, room);
        // Update team status
        team.status = 'fighting';
        await team.save();
        // Start per-entity attack timers for each member
        for (const member of memberStates) {
            const interval = this.getAttackInterval(member.playerState.speed);
            const timer = setInterval(() => {
                try {
                    this.entityAttack(teamId, 'player', member.characterId.toString());
                }
                catch (e) {
                    console.error(`[TeamBattle] playerAttack error:`, e);
                }
            }, interval);
            room.attackTimers.set(`player:${member.characterId}`, timer);
        }
        // Start per-entity attack timers for each monster
        for (const monster of monsterStates) {
            const interval = this.getAttackInterval(monster.speed);
            const timer = setInterval(() => {
                try {
                    this.entityAttack(teamId, 'monster', String(monster.id));
                }
                catch (e) {
                    console.error(`[TeamBattle] monsterAttack error:`, e);
                }
            }, interval);
            room.attackTimers.set(`monster:${monster.id}`, timer);
        }
        // Status tick for burn/regen/cooldowns
        room.statusTimer = setInterval(() => {
            try {
                this.processStatusTick(teamId);
            }
            catch (e) {
                console.error(`[TeamBattle] statusTick error for ${teamId}:`, e);
            }
        }, 1000);
        // Broadcast battle started
        return {
            roomId: teamId,
            mapId: team.mapId,
            monsters: this.serializeMonsters(room.monsters),
            members: this.serializeMembers(room.members),
        };
    }
    /**
     * Calculate attack interval based on speed
     * Faster speed = shorter interval = more frequent attacks
     */
    getAttackInterval(speed) {
        return Math.max(500, Math.floor(1000 / Math.max(0.1, speed)));
    }
    /**
     * Single entity attacks — picks a random target, deals damage, broadcasts
     */
    entityAttack(teamId, type, entityId) {
        const room = this.rooms.get(teamId);
        if (!room || room.finished)
            return;
        if (type === 'player') {
            // Member attacks random alive monster
            const member = room.members.find(m => m.characterId.toString() === entityId);
            if (!member || !member.isAlive)
                return;
            const aliveMonsters = room.monsters.filter(m => m.hp > 0);
            if (aliveMonsters.length === 0) {
                if (!room.finished)
                    this.endTeamBattle(teamId, true);
                return;
            }
            // Respect targetMonsterId (focus fire) when set and target is still alive
            let target = null;
            if (room.targetMonsterId != null) {
                target = aliveMonsters.find(m => m.id === room.targetMonsterId);
            }
            if (!target) {
                target = aliveMonsters[Math.floor(Math.random() * aliveMonsters.length)];
            }
            // Dodge check
            if (target.dodge > 0 && (0, utils_1.rollChance)(target.dodge)) {
                const io = (0, socket_1.getIO)();
                io.to(`team:${teamId}`).emit('team:entityAttack', {
                    attackerType: 'player',
                    attackerId: entityId,
                    attackerName: member.name,
                    targetType: 'monster',
                    targetId: target.id,
                    targetName: target.name,
                    damage: { value: 0, isCrit: false, isDodge: true, type: 'player_attack' },
                    monsters: this.serializeMonsters(room.monsters),
                    members: this.serializeMembers(room.members),
                });
                return;
            }
            const isCrit = (0, utils_1.rollChance)(member.playerState.critRate / 100);
            const effectiveDef = Math.floor(target.defense * (1 - (member.playerState.penetrate || 0)));
            const dmg = (0, utils_1.calculateDamage)(member.playerState.attack, effectiveDef, 1.0, isCrit, member.playerState.critDmg / 100);
            let remainingDmg = dmg.damage;
            let shieldAbsorbed = 0;
            if (target.shield > 0 && remainingDmg > 0) {
                if (member.playerState.penetratePct > 0) {
                    // 破甲秘术: penetrate% bypasses shield
                    const pen = Math.floor(remainingDmg * member.playerState.penetratePct);
                    shieldAbsorbed = Math.min(target.shield, remainingDmg - pen);
                    target.shield -= shieldAbsorbed;
                    remainingDmg -= shieldAbsorbed;
                }
                else {
                    shieldAbsorbed = Math.min(target.shield, remainingDmg);
                    target.shield -= shieldAbsorbed;
                    remainingDmg -= shieldAbsorbed;
                }
            }
            target.hp -= remainingDmg;
            if (remainingDmg > 0)
                member.totalDamage += remainingDmg;
            // 五气朝元 — Life steal
            let steal = 0;
            if (member.playerState.stealRate > 0 && remainingDmg > 0) {
                steal = Math.floor(remainingDmg * member.playerState.stealRate);
                member.playerState.hp = Math.min(member.playerState.maxHp, member.playerState.hp + steal);
            }
            // 万剑朝宗 — Flying sword
            let swordDmg = 0;
            if (member.playerState.swordTrigger > 0 && (0, utils_1.rollChance)(member.playerState.swordTrigger) && remainingDmg > 0) {
                swordDmg = Math.floor(member.playerState.attack * member.playerState.swordDmgPct);
                target.hp -= swordDmg;
            }
            // 金钟神笈 — Monster gains shield when hit
            let monsterShieldGain = 0;
            if (target.shieldPct > 0 && remainingDmg > 0) {
                monsterShieldGain = Math.floor(target.maxHp * target.shieldPct);
                target.shield += monsterShieldGain;
            }
            // 太阴冥咒 — Monster counterattack when hit
            let heartDemonDmg = 0;
            if (target.heartDemonTrigger > 0 && remainingDmg > 0 && (0, utils_1.rollChance)(target.heartDemonTrigger)) {
                heartDemonDmg = Math.floor(target.attack * target.heartDemonDmg);
                member.playerState.hp -= heartDemonDmg;
                if (target.stealRate > 0) {
                    target.hp = Math.min(target.maxHp, target.hp + Math.floor(heartDemonDmg * target.stealRate));
                }
            }
            // Check death
            if (target.hp <= 0)
                target.hp = 0;
            // Check end conditions + wave transition
            const allMonstersDead = room.monsters.every(m => m.hp <= 0);
            const allMembersDead = room.members.every(m => !m.isAlive);
            const io = (0, socket_1.getIO)();
            // If all monsters killed and not all dead, try next wave
            if (allMonstersDead && !allMembersDead && this.trySpawnNextWave(room, teamId)) {
                io.to(`team:${teamId}`).emit('team:entityAttack', {
                    attackerType: 'player',
                    attackerId: entityId,
                    attackerName: member.name,
                    targetType: 'monster',
                    targetId: target.id,
                    targetName: target.name,
                    damage: { value: remainingDmg, isCrit, isDodge: false, type: 'player_attack', shieldAbsorbed, swordDmg, steal, monsterShieldGain, heartDemonDmg },
                    monsters: this.serializeMonsters(room.monsters),
                    members: this.serializeMembers(room.members),
                    finished: false,
                    victory: false,
                });
                return;
            }
            io.to(`team:${teamId}`).emit('team:entityAttack', {
                attackerType: 'player',
                attackerId: entityId,
                attackerName: member.name,
                targetType: 'monster',
                targetId: target.id,
                targetName: target.name,
                damage: {
                    value: remainingDmg,
                    isCrit,
                    isDodge: false,
                    type: 'player_attack',
                    shieldAbsorbed,
                    swordDmg,
                    steal,
                    monsterShieldGain,
                    heartDemonDmg,
                },
                monsters: this.serializeMonsters(room.monsters),
                members: this.serializeMembers(room.members),
                finished: allMonstersDead || allMembersDead,
                victory: allMonstersDead && !allMembersDead,
            });
            if (allMonstersDead || allMembersDead) {
                this.endTeamBattle(teamId, allMonstersDead && !allMembersDead);
            }
        }
        else {
            // Monster attacks random alive member
            const monster = room.monsters.find(m => m.id === parseInt(entityId));
            if (!monster || monster.hp <= 0)
                return;
            const aliveMembers = room.members.filter(m => m.isAlive);
            if (aliveMembers.length === 0) {
                if (!room.finished)
                    this.endTeamBattle(teamId, false);
                return;
            }
            const target = aliveMembers[Math.floor(Math.random() * aliveMembers.length)];
            // Dodge check (with 御火秘典 burn dodge bonus, cap 50%, reduced by monster hit)
            const rawDodge = (target.playerState.monsterBurnRemaining || 0) > 0
                ? Math.min(0.50, target.playerState.dodge / 100 + (target.playerState.burnDodgePct || 0))
                : target.playerState.dodge / 100;
            const dodgeChance = Math.max(0, rawDodge - (monster.hit || 0));
            if ((0, utils_1.isDodged)(dodgeChance)) {
                const io = (0, socket_1.getIO)();
                io.to(`team:${teamId}`).emit('team:entityAttack', {
                    attackerType: 'monster',
                    attackerId: monster.id,
                    attackerName: monster.name,
                    targetType: 'player',
                    targetId: target.characterId.toString(),
                    targetName: target.name,
                    damage: { value: 0, isCrit: false, isDodge: true, type: 'monster_attack' },
                    monsters: this.serializeMonsters(room.monsters),
                    members: this.serializeMembers(room.members),
                });
                return;
            }
            const monsterCrit = monster.critRate > 0 && (0, utils_1.rollChance)(monster.critRate);
            const effectivePlayerDef = Math.floor(target.playerState.defense * (1 - (monster.penetrate || 0)));
            const dmg = (0, utils_1.calculateDamage)(monster.attack, effectivePlayerDef, 1.0, monsterCrit, monster.critDmg);
            let actualDmg = dmg.damage;
            let shieldAbsorbed = 0;
            if (target.playerState.shield > 0 && actualDmg > 0) {
                if (monster.penetratePct > 0) {
                    // 破甲秘术: penetrate% bypasses shield
                    const pen = Math.floor(actualDmg * monster.penetratePct);
                    shieldAbsorbed = Math.min(target.playerState.shield, actualDmg - pen);
                    target.playerState.shield -= shieldAbsorbed;
                    actualDmg -= shieldAbsorbed;
                }
                else {
                    shieldAbsorbed = Math.min(target.playerState.shield, actualDmg);
                    target.playerState.shield -= shieldAbsorbed;
                    actualDmg -= shieldAbsorbed;
                }
            }
            // 玄甲真经 — Damage reduction
            if (target.playerState.dmgReduction > 0 && actualDmg > 0) {
                actualDmg = Math.max(1, Math.floor(actualDmg * (1 - target.playerState.dmgReduction)));
            }
            target.playerState.hp -= actualDmg;
            // 反震 — Reflect damage back to monster
            if (target.playerState.thorns > 0 && actualDmg > 0) {
                const reflectDmg = Math.max(1, Math.floor(actualDmg * target.playerState.thorns));
                monster.hp -= reflectDmg;
            }
            // 太阴冥咒 — Counterattack when hit
            if (target.playerState.heartDemonTrigger > 0 && actualDmg > 0 && (0, utils_1.rollChance)(target.playerState.heartDemonTrigger)) {
                const hd = Math.floor(target.playerState.attack * (target.playerState.heartDemonDmg || 0));
                if (hd > 0) {
                    monster.hp -= hd;
                    if (target.playerState.stealRate > 0) {
                        target.playerState.hp = Math.min(target.playerState.maxHp, target.playerState.hp + Math.floor(hd * target.playerState.stealRate));
                    }
                }
            }
            // 金钟神笈 — Gain shield when hit
            let shieldGain = 0;
            if (target.playerState.shieldPct > 0 && actualDmg > 0) {
                shieldGain = Math.floor(target.playerState.maxHp * target.playerState.shieldPct);
                target.playerState.shield += shieldGain;
            }
            // 五气朝元 — Monster life steal
            let monsterSteal = 0;
            if (monster.stealRate > 0 && actualDmg > 0) {
                const sr2 = target.playerState.stealReductionPct > 0 ? monster.stealRate * (1 - target.playerState.stealReductionPct) : monster.stealRate;
                monsterSteal = Math.floor(actualDmg * sr2);
                monster.hp = Math.min(monster.maxHp, monster.hp + monsterSteal);
            }
            // 万剑朝宗 — Monster flying sword
            let monsterSword = 0;
            if (monster.swordTrigger > 0 && actualDmg > 0 && (0, utils_1.rollChance)(monster.swordTrigger)) {
                monsterSword = Math.floor(monster.attack * monster.swordDmgPct);
                target.playerState.hp -= monsterSword;
            }
            // 仁心真经 — Heal all alive teammates when attacked
            let teamHealAmt = 0;
            if (actualDmg > 0 && target.playerState.teamHealPct > 0) {
                teamHealAmt = Math.floor(target.playerState.attack * target.playerState.teamHealPct);
                for (const m of room.members) {
                    if (m.isAlive && m.playerState.hp > 0) {
                        m.playerState.hp = Math.min(m.playerState.maxHp, m.playerState.hp + teamHealAmt);
                    }
                }
            }
            // 龙涎丹/浩元丹: auto-rescue when HP ≤ 10%
            let rescueHealAmt = 0;
            if (!target.playerState.autoRescueUsed && target.playerState.autoRescuePct > 0 && target.playerState.hp > 0 && target.playerState.hp <= Math.floor(target.playerState.maxHp * 0.1)) {
                rescueHealAmt = Math.floor(target.playerState.maxHp * target.playerState.autoRescuePct);
                target.playerState.hp = Math.min(target.playerState.maxHp, target.playerState.hp + rescueHealAmt);
                target.playerState.autoRescueUsed = true;
            }
            if (target.playerState.hp <= 0) {
                target.isAlive = false;
                target.playerState.hp = 0;
            }
            // Check end conditions + wave transition
            const allMonstersDead = room.monsters.every(m => m.hp <= 0);
            const allMembersDead = room.members.every(m => !m.isAlive);
            const io = (0, socket_1.getIO)();
            // If all monsters killed by counterattack (e.g. 太阴冥咒) and not all dead, try next wave
            if (allMonstersDead && !allMembersDead && this.trySpawnNextWave(room, teamId)) {
                io.to(`team:${teamId}`).emit('team:entityAttack', {
                    attackerType: 'monster',
                    attackerId: monster.id,
                    attackerName: monster.name,
                    targetType: 'player',
                    targetId: target.characterId.toString(),
                    targetName: target.name,
                    damage: { value: actualDmg, isCrit: monsterCrit, isDodge: false, type: 'monster_attack', shieldAbsorbed, shieldGain, monsterSteal, monsterSword, teamHeal: teamHealAmt, rescueHeal: rescueHealAmt },
                    monsters: this.serializeMonsters(room.monsters),
                    members: this.serializeMembers(room.members),
                    finished: false,
                    victory: false,
                });
                return;
            }
            io.to(`team:${teamId}`).emit('team:entityAttack', {
                attackerType: 'monster',
                attackerId: monster.id,
                attackerName: monster.name,
                targetType: 'player',
                targetId: target.characterId.toString(),
                targetName: target.name,
                damage: {
                    value: actualDmg,
                    isCrit: monsterCrit,
                    isDodge: false,
                    type: 'monster_attack',
                    shieldAbsorbed,
                    shieldGain,
                    monsterSteal,
                    monsterSword,
                    teamHeal: teamHealAmt,
                    rescueHeal: rescueHealAmt,
                },
                monsters: this.serializeMonsters(room.monsters),
                members: this.serializeMembers(room.members),
                finished: allMonstersDead || allMembersDead,
                victory: allMonstersDead && !allMembersDead,
            });
            if (allMonstersDead || allMembersDead) {
                this.endTeamBattle(teamId, allMonstersDead && !allMembersDead);
            }
        }
    }
    /**
     * Status tick — burn, regen, cooldowns (runs every 1000ms)
     */
    processStatusTick(teamId) {
        const room = this.rooms.get(teamId);
        if (!room || room.finished)
            return;
        let hasStatusDamage = false;
        const statusDmgNumbers = [];
        const monsterStatusDmgNumbers = [];
        // Burn damage on monsters
        for (const monster of room.monsters) {
            if (monster.hp <= 0)
                continue;
            if (monster.burnRemaining > 0) {
                const burnDmg = Math.floor(monster.maxHp * monster.burnDps);
                monster.hp -= burnDmg;
                monster.burnRemaining -= 1;
                hasStatusDamage = true;
            }
            if (monster.burnRemaining <= 0) {
                monster.healBlocked = false;
            }
        }
        // Monster regen (回春要术)
        for (const monster of room.monsters) {
            if (monster.hp <= 0)
                continue;
            if (monster.regenPct > 0 && !monster.healBlocked) {
                const regen = Math.floor(monster.maxHp * monster.regenPct);
                if (regen > 0) {
                    monster.hp = Math.min(monster.maxHp, monster.hp + regen);
                    monsterStatusDmgNumbers.push({ monsterId: monster.id, value: regen, label: '恢复' });
                    hasStatusDamage = true;
                }
            }
        }
        // Member regen (回春要术)
        let memberIdx = 0;
        for (const member of room.members) {
            if (!member.isAlive) {
                memberIdx++;
                continue;
            }
            if (member.playerState.regenPct > 0 && !member.playerState.healBlocked) {
                const regen = Math.floor(member.playerState.maxHp * member.playerState.regenPct);
                if (regen > 0) {
                    member.playerState.hp = Math.min(member.playerState.maxHp, member.playerState.hp + regen);
                    member.totalHealing += regen;
                    statusDmgNumbers.push({ memberIdx, value: regen, label: '恢复' });
                    hasStatusDamage = true;
                }
            }
            memberIdx++;
        }
        // 化血魔功: HP cost per second for each member
        memberIdx = 0;
        for (const member of room.members) {
            if (!member.isAlive || member.playerState.hp <= 0) {
                memberIdx++;
                continue;
            }
            if (member.playerState.hpCostPct > 0) {
                const hc = Math.max(1, Math.min(Math.floor(member.playerState.maxHp * member.playerState.hpCostPct), Math.floor(member.playerState.maxHp * 0.10)));
                member.playerState.hp = Math.max(0, member.playerState.hp - hc);
                statusDmgNumbers.push({ memberIdx, value: hc, label: '化血' });
                hasStatusDamage = true;
            }
            memberIdx++;
        }
        // Decrement skill cooldowns (skills are now manually cast by players)
        for (const member of room.members) {
            for (const skill of member.skills) {
                if (skill.remainingCooldown > 0) {
                    skill.remainingCooldown = Math.max(0, skill.remainingCooldown - 1);
                }
            }
        }
        // Check member death
        for (const member of room.members) {
            if (member.playerState.hp <= 0) {
                member.isAlive = false;
                member.playerState.hp = 0;
            }
        }
        // Clamp negatives
        for (const monster of room.monsters) {
            if (monster.hp < 0)
                monster.hp = 0;
        }
        for (const member of room.members) {
            if (member.playerState.hp < 0)
                member.playerState.hp = 0;
        }
        // Broadcast status update if any status damage/regen happened
        if (hasStatusDamage) {
            const io = (0, socket_1.getIO)();
            io.to(`team:${teamId}`).emit('team:statusTick', {
                monsters: this.serializeMonsters(room.monsters),
                members: this.serializeMembers(room.members),
                statusDmgNumbers,
                monsterStatusDmgNumbers,
            });
        }
        // Check end conditions + wave transition — auto-cast skills may have killed all monsters
        const allMonstersDead = room.monsters.every(m => m.hp <= 0);
        const allMembersDead = room.members.every(m => !m.isAlive);
        if (allMonstersDead && !allMembersDead && this.trySpawnNextWave(room, teamId)) {
            // Broadcast new wave monsters after status tick
            return;
        }
        if (allMonstersDead || allMembersDead) {
            this.endTeamBattle(teamId, allMonstersDead && !allMembersDead);
        }
    }
    /**
     * Handle a team member using a skill
     */
    handleTeamSkill(teamId, characterId, skillIndex) {
        const room = this.rooms.get(teamId);
        if (!room || room.finished)
            return false;
        const member = room.members.find(m => m.characterId.toString() === characterId);
        if (!member || !member.isAlive)
            return false;
        const skill = member.skills[skillIndex];
        if (!skill || skill.remainingCooldown > 0)
            return false;
        const result = (0, BattleShared_1.useSkill)(skillIndex, member.playerState, room.monsters, member.skills);
        if (!result)
            return false;
        member.lastSkillUsed = skill.name;
        member.totalDamage += result.damageNumbers.reduce((sum, dn) => sum + Math.max(0, dn.value), 0);
        const io = (0, socket_1.getIO)();
        io.to(`team:${teamId}`).emit('team:skillUsed', {
            memberId: characterId,
            memberName: member.name,
            skillName: skill.name,
            damageNumbers: result.damageNumbers,
            monsters: this.serializeMonsters(room.monsters),
            members: this.serializeMembers(room.members),
        });
        // Skill may have killed all monsters — try next wave first
        const allMonstersDead = room.monsters.every(m => m.hp <= 0);
        const allMembersDead = room.members.every(m => !m.isAlive);
        if (allMonstersDead && !allMembersDead && this.trySpawnNextWave(room, teamId)) {
            // Broadcast updated monsters with skill event
            io.to(`team:${teamId}`).emit('team:skillUsed', {
                memberId: characterId,
                memberName: member.name,
                skillName: skill.name,
                damageNumbers: result.damageNumbers,
                monsters: this.serializeMonsters(room.monsters),
                members: this.serializeMembers(room.members),
            });
            return true;
        }
        if (allMonstersDead || allMembersDead) {
            this.endTeamBattle(teamId, allMonstersDead && !allMembersDead);
        }
        return true;
    }
    /**
     * Try to spawn the next wave of monsters. Returns true if next wave was spawned.
     */
    trySpawnNextWave(room, teamId) {
        const mapConfig = game_1.MAP_CONFIG.find(m => m.id === room.mapId);
        const nextWave = room.currentWave + 1;
        const waveIds = mapConfig?.waves?.[nextWave];
        if (!waveIds || waveIds.length === 0)
            return false;
        room.currentWave = nextWave;
        const waveConfigs = game_1.MONSTER_CONFIG.filter(m => waveIds.includes(m.id));
        room.monsters = (0, BattleShared_1.buildMonsterStates)(waveConfigs);
        room.targetMonsterId = null; // target dead, clear focus
        // Stop only old monster timers, then start new ones (player timers keep running)
        for (const [key, timer] of room.attackTimers) {
            if (key.startsWith('monster:')) {
                clearInterval(timer);
            }
        }
        for (const monster of room.monsters) {
            const interval = this.getAttackInterval(monster.speed);
            const timer = setInterval(() => {
                this.entityAttack(teamId, 'monster', String(monster.id));
            }, interval);
            room.attackTimers.set(`monster:${monster.id}`, timer);
        }
        try {
            const io = (0, socket_1.getIO)();
            io.to(`team:${teamId}`).emit('team:nextWave', {
                wave: nextWave,
                monsters: this.serializeMonsters(room.monsters),
            });
        }
        catch { /* ignore */ }
        return true;
    }
    /**
     * End team battle and distribute rewards
     */
    async endTeamBattle(teamId, victory) {
        const room = this.rooms.get(teamId);
        if (!room || room.finished)
            return;
        room.finished = true;
        room.victory = victory;
        // Stop all timers
        this.stopAllTimers(room);
        let rewards = null;
        if (victory) {
            try {
                const team = await models_1.TeamRoom.findById(new mongoose_1.default.Types.ObjectId(teamId));
                if (team) {
                    const members = await models_1.Character.find({ _id: { $in: team.members } });
                    rewards = await this.distributeTeamRewards(room, members);
                    for (const member of members) {
                        member.currentHp = member.maxHp;
                        member.shield = 0;
                        member.isInBattle = false;
                        await member.save();
                    }
                    // 圣墟胜利——记录竞速成绩
                    const shengxuConfig = game_1.MAP_CONFIG.find(m => m.id === room.mapId);
                    if (shengxuConfig?.type === '圣墟' && room.battleStartTime) {
                        try {
                            const clearTime = Math.floor((Date.now() - room.battleStartTime) / 1000);
                            const memberInfos = room.members.map(m => {
                                const cm = members.find(cm => cm._id.toString() === m.characterId.toString());
                                return {
                                    characterId: m.characterId,
                                    name: m.name,
                                    realm: cm?.realm || '道尊',
                                    realmLevel: cm?.realmLevel || 9,
                                };
                            });
                            await models_1.SpeedRunRecord.create({
                                teamId: new mongoose_1.default.Types.ObjectId(teamId),
                                mapId: room.mapId,
                                clearTime,
                                members: memberInfos,
                                clearedAt: new Date(),
                            });
                        }
                        catch (err) {
                            console.error('[TeamBattle] Failed to save speedrun record:', err);
                        }
                    }
                    // 成就追踪：组队战斗胜利 + 击杀数
                    try {
                        const teamKillCount = game_1.MAP_CONFIG.find(m => m.id === room.mapId)?.monsterCount || 0;
                        for (const member of members) {
                            await AchievementService_1.achievementService.updateProgress(member._id.toString(), 'team_win', 1);
                            if (teamKillCount > 0) {
                                await AchievementService_1.achievementService.updateProgress(member._id.toString(), 'kill_monster', teamKillCount);
                            }
                        }
                    }
                    catch (e) {
                        console.error('[Achievement] Failed to update team battle achievements:', e);
                    }
                }
            }
            catch (err) {
                console.error('[TeamBattle] Error distributing rewards:', err);
            }
        }
        else {
            // Defeat - full heal all members
            try {
                const team = await models_1.TeamRoom.findById(new mongoose_1.default.Types.ObjectId(teamId));
                if (team) {
                    const members = await models_1.Character.find({ _id: { $in: team.members } });
                    for (const member of members) {
                        member.currentHp = member.maxHp;
                        member.isInBattle = false;
                        await member.save();
                    }
                }
            }
            catch (err) {
                console.error('[TeamBattle] Error healing members on defeat:', err);
            }
        }
        // Update team status
        try {
            await models_1.TeamRoom.findByIdAndUpdate(new mongoose_1.default.Types.ObjectId(teamId), { status: 'recruiting' });
        }
        catch (err) {
            console.error('[TeamBattle] Failed to update team status:', err);
        }
        // Store result on room so reconnecting clients can retrieve it
        const normalizedRewards = rewards ? {
            totalExp: rewards.expPerMember,
            exp: rewards.expPerMember,
            spiritStones: rewards.totalStones,
            items: rewards.items || [],
            memberCount: rewards.memberCount,
        } : null;
        room.battleEndData = {
            victory,
            rewards: normalizedRewards,
            memberStats: room.members.map(m => ({
                memberId: m.characterId.toString(),
                memberName: m.name,
                damage: m.totalDamage,
                healing: m.totalHealing,
                shielded: m.totalShielded,
                isAlive: m.isAlive,
            })),
            expPerMember: rewards?.expPerMember,
            totalStones: rewards?.totalStones,
        };
        // Broadcast battle end
        try {
            const io = (0, socket_1.getIO)();
            io.to(`team:${teamId}`).emit('team:battleEnd', room.battleEndData);
        }
        catch (err) {
            console.error('[TeamBattle] Failed to broadcast battle end:', err);
        }
        // Clean up room after delay
        room.cleanupTimer = setTimeout(() => {
            this.cleanupRoom(teamId);
        }, 30000);
    }
    /**
     * Stop all per-entity timers and the status timer
     */
    stopAllTimers(room) {
        for (const [, timer] of room.attackTimers) {
            clearInterval(timer);
        }
        room.attackTimers.clear();
        if (room.statusTimer) {
            clearInterval(room.statusTimer);
            room.statusTimer = null;
        }
    }
    /**
     * Distribute team rewards
     */
    async distributeTeamRewards(room, members) {
        const mapConfig = game_1.MAP_CONFIG.find(m => m.id === room.mapId);
        const aliveMembers = members.filter(m => {
            const rm = room.members.find(rm => rm.characterId.toString() === m._id.toString());
            return rm?.isAlive;
        });
        const validMembers = aliveMembers.length > 0 ? aliveMembers : members;
        let totalExp = 0;
        let totalStones = 0;
        for (const monster of game_1.MONSTER_CONFIG.filter(m => m.mapId === room.mapId)) {
            totalExp += monster.expReward;
            totalStones += monster.stoneReward;
        }
        const expPerMember = Math.floor(totalExp / validMembers.length);
        const items = [];
        for (const member of validMembers) {
            member.exp += expPerMember;
            if (Math.random() < 0.25) {
                member.spiritStones += totalStones;
                items.push({
                    memberId: member._id.toString(),
                    memberName: member.name,
                    type: 'spiritStones',
                    name: `灵石 ×${totalStones}`,
                });
            }
            if (mapConfig && mapConfig.equipDropRate && mapConfig.equipDropRate > 0) {
                for (const monster of game_1.MONSTER_CONFIG.filter(m => m.mapId === room.mapId)) {
                    if (Math.random() < 0.3) {
                        const equipDrop = await DropService_1.dropService.generateEquipmentDrop(member._id, mapConfig);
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
            }
            // ── Herb + 灵泉 + 异火 drops (herb maps only) ──
            if (mapConfig && mapConfig.herbDropRate && mapConfig.herbDropRate > 0) {
                for (const monster of game_1.MONSTER_CONFIG.filter(m => m.mapId === room.mapId)) {
                    // 草药掉落
                    if (Math.random() < mapConfig.herbDropRate) {
                        const herb = DropService_1.dropService.generateHerbDrop(mapConfig.herbQualityRatio);
                        if (herb) {
                            items.push({
                                memberId: member._id.toString(),
                                memberName: member.name,
                                type: herb.type,
                                name: herb.name,
                                quality: herb.quality,
                                quantity: herb.quantity,
                            });
                            // 草药进 materialInventory（炼丹系统从此取材料）
                            const curHerb = member.materialInventory?.get(herb.name) || 0;
                            member.materialInventory.set(herb.name, curHerb + herb.quantity);
                            member.markModified('materialInventory');
                        }
                    }
                    // 灵泉 8%
                    if (Math.random() < 0.08) {
                        items.push({
                            memberId: member._id.toString(),
                            memberName: member.name,
                            type: 'material',
                            name: '灵泉',
                            quantity: 1,
                        });
                        const cur = member.pillInventory?.get('灵泉') || 0;
                        member.pillInventory.set('灵泉', cur + 1);
                    }
                    // 异火 5%
                    if (Math.random() < 0.05) {
                        items.push({
                            memberId: member._id.toString(),
                            memberName: member.name,
                            type: 'material',
                            name: '异火',
                            quantity: 1,
                        });
                        const cur = member.pillInventory?.get('异火') || 0;
                        member.pillInventory.set('异火', cur + 1);
                    }
                }
            }
            // ── Skill / 功法 drops (all maps) ──
            if (mapConfig && mapConfig.skillDropRate && mapConfig.skillDropRate > 0) {
                for (const monster of game_1.MONSTER_CONFIG.filter(m => m.mapId === room.mapId)) {
                    if (Math.random() < mapConfig.skillDropRate) {
                        const skill = await DropService_1.dropService.generateSkillDrop(member._id, mapConfig.skillQualityRatio);
                        if (skill) {
                            items.push({
                                memberId: member._id.toString(),
                                memberName: member.name,
                                type: skill.type,
                                name: skill.name,
                                quality: skill.quality,
                                quantity: skill.quantity,
                            });
                        }
                    }
                }
            }
            // ── 挑战书 drop (凡间 maps only, 1% per monster) ──
            if (mapConfig && mapConfig.type === '凡间') {
                for (const _ of game_1.MONSTER_CONFIG.filter(m => m.mapId === room.mapId)) {
                    if (Math.random() < 0.01) {
                        const current = member.pillInventory?.get('挑战书') || 0;
                        member.pillInventory.set('挑战书', current + 1);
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
            // ── 圣墟专属掉落 ──
            if (mapConfig && mapConfig.type === '圣墟') {
                for (const _ of game_1.MONSTER_CONFIG.filter(m => m.mapId === room.mapId)) {
                    if (Math.random() < 0.01) {
                        items.push({
                            memberId: member._id.toString(),
                            memberName: member.name,
                            type: 'material',
                            name: '天界令牌',
                            quantity: 1,
                        });
                        const cur = member.pillInventory?.get('天界令牌') || 0;
                        member.pillInventory.set('天界令牌', cur + 1);
                    }
                    if (Math.random() < 0.05) {
                        const qty = (0, utils_1.randomInt)(1, 3);
                        items.push({
                            memberId: member._id.toString(),
                            memberName: member.name,
                            type: 'material',
                            name: '功法残卷',
                            quantity: qty,
                        });
                        const cur = member.pillInventory?.get('功法残卷') || 0;
                        member.pillInventory.set('功法残卷', cur + qty);
                    }
                    if (Math.random() < 0.03) {
                        items.push({
                            memberId: member._id.toString(),
                            memberName: member.name,
                            type: 'material',
                            name: '天机密令',
                            quantity: 1,
                        });
                        const cur = member.pillInventory?.get('天机密令') || 0;
                        member.pillInventory.set('天机密令', cur + 1);
                    }
                    if (Math.random() < 0.02) {
                        items.push({
                            memberId: member._id.toString(),
                            memberName: member.name,
                            type: 'material',
                            name: '仙界令牌',
                            quantity: 1,
                        });
                        member.heavenTokens = (member.heavenTokens || 0) + 1;
                    }
                    if (Math.random() < 0.02) {
                        items.push({
                            memberId: member._id.toString(),
                            memberName: member.name,
                            type: 'challenge_book',
                            name: '挑战书',
                            quality: '金色',
                            quantity: 1,
                        });
                        const cur = member.pillInventory?.get('挑战书') || 0;
                        member.pillInventory.set('挑战书', cur + 1);
                    }
                }
            }
            await member.save();
        }
        // Broadcast 彩色 drops to all players
        try {
            const colorfulItems = items.filter((item) => item.quality === '彩色');
            if (colorfulItems.length > 0) {
                const io = (0, socket_1.getIO)();
                for (const item of colorfulItems) {
                    const itemType = item.type === 'equipment' ? '装备' : '功法';
                    io.emit('chat:message', {
                        channel: 'world',
                        from: '系统',
                        content: `恭喜 ${item.memberName} 在组队战斗中获得了${itemType}【${item.name}】！`,
                        time: new Date().toISOString(),
                        segments: [
                            { text: `恭喜 ${item.memberName} 在组队战斗中获得了${itemType}【` },
                            { text: item.name, color: '彩色' },
                            { text: '】！' },
                        ],
                    });
                }
            }
        }
        catch (e) {
            console.error('[TeamBattle] Failed to broadcast colorful drop:', e);
        }
        return {
            expPerMember,
            totalStones,
            items,
            memberCount: validMembers.length,
        };
    }
    /**
     * Set team target monster (leader's focus target)
     */
    setTargetMonster(teamId, characterId, monsterId) {
        const room = this.rooms.get(teamId);
        if (!room || room.finished)
            return false;
        room.targetMonsterId = monsterId;
        return true;
    }
    /**
     * Get room state
     */
    getRoom(teamId) {
        return this.rooms.get(teamId);
    }
    /**
     * Clean up a room
     */
    cleanupRoom(teamId) {
        const room = this.rooms.get(teamId);
        if (room) {
            this.stopAllTimers(room);
            this.rooms.delete(teamId);
        }
    }
    /**
     * Restart battle after victory — resets room with fresh monsters and member states.
     * Only the team leader can call this.
     */
    async restartBattle(teamId, leaderId) {
        const room = this.rooms.get(teamId);
        if (!room)
            throw new middleware_1.AppError(8001, '战斗房间不存在');
        if (!room.finished)
            throw new middleware_1.AppError(8005, '当前战斗尚未结束');
        if (!room.victory)
            throw new middleware_1.AppError(8006, '只有胜利后才能再次挑战');
        const team = await models_1.TeamRoom.findById(new mongoose_1.default.Types.ObjectId(teamId));
        if (!team)
            throw new middleware_1.AppError(8003, '队伍不存在');
        // Only leader can restart
        if (team.leaderId.toString() !== leaderId.toString()) {
            throw new middleware_1.AppError(8007, '只有队长可以发起再次挑战');
        }
        // Check and deduct stamina for all members
        const members = await models_1.Character.find({ _id: { $in: team.members } });
        for (const member of members) {
            if (member.stamina < 5) {
                throw new middleware_1.AppError(7002, `队员 ${member.name} 体力不足`);
            }
        }
        for (const member of members) {
            member.stamina -= 5;
            await member.save();
        }
        // Cancel cleanup timer
        if (room.cleanupTimer) {
            clearTimeout(room.cleanupTimer);
            room.cleanupTimer = null;
        }
        // Stop old battle timers
        this.stopAllTimers(room);
        // Rebuild monsters — wave 1 only
        room.currentWave = 1;
        const mapConfig = game_1.MAP_CONFIG.find(m => m.id === room.mapId);
        const wave1Ids = mapConfig?.waves?.[1];
        if (!wave1Ids || wave1Ids.length === 0)
            throw new middleware_1.AppError(7003, '该地图没有怪物');
        room.monsters = (0, BattleShared_1.buildMonsterStates)(game_1.MONSTER_CONFIG.filter(m => wave1Ids.includes(m.id)));
        // Rebuild member states with fresh attributes
        const newMemberStates = [];
        for (const member of members) {
            const attrs = await AttributeService_1.attributeService.getEffectiveAttributes(member._id);
            const passiveEffects = await AttributeService_1.attributeService.getPassiveEffects(member._id);
            const playerState = (0, BattleShared_1.buildPlayerState)(attrs, member, passiveEffects, false);
            // Apply pill buffs
            const attrsDoc = await models_1.Attribute.findOne({ characterId: member._id });
            if (attrsDoc?.pillBuff) {
                if (attrsDoc.pillBuff.hpRegen) {
                    playerState.regenPct = Math.max(playerState.regenPct, attrsDoc.pillBuff.hpRegen);
                }
                if (attrsDoc.pillBuff.defenseBoost) {
                    playerState.dmgReduction = Math.max(playerState.dmgReduction, attrsDoc.pillBuff.defenseBoost);
                }
            }
            if (member.shield > 0) {
                playerState.shield = member.shield;
            }
            // 龙涎丹/浩元丹/金鼎丹/辟邪丹: check active buffs for battle-start effects
            const tbNow = new Date();
            const tbActiveBuffs = (member.pillBuffs || []).filter((b) => b.expiresAt > tbNow);
            for (const buff of tbActiveBuffs) {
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
            // Get equipped skills
            const skillStates = [];
            if (member.equippedSkills && member.equippedSkills.length > 0) {
                const skills = await models_1.Skill.find({ _id: { $in: member.equippedSkills } });
                skills.forEach((s, idx) => {
                    const config = game_1.ALL_SKILLS[s.skillName];
                    if (!config || config.type !== 'active')
                        return;
                    const rarityData = config.damageByRarity?.[s.rarity];
                    if (!rarityData)
                        return;
                    skillStates.push({
                        index: idx,
                        name: s.skillName,
                        rarity: s.rarity,
                        cooldown: rarityData.cooldown,
                        remainingCooldown: 0,
                        type: 'active',
                    });
                });
            }
            newMemberStates.push({
                characterId: member._id,
                name: member.name,
                playerState,
                skills: skillStates,
                passiveSkills: passiveEffects.map((pe) => ({
                    name: pe.name,
                    rarity: pe.rarity,
                })),
                isAlive: true,
                lastSkillUsed: null,
                totalDamage: 0,
                totalHealing: 0,
                totalShielded: 0,
            });
        }
        room.members = newMemberStates;
        // Reset room state
        room.finished = false;
        room.victory = false;
        room.battleEndData = undefined;
        room.targetMonsterId = null;
        // Restart attack timers for each member
        for (const member of room.members) {
            const interval = this.getAttackInterval(member.playerState.speed);
            const timer = setInterval(() => {
                try {
                    this.entityAttack(teamId, 'player', member.characterId.toString());
                }
                catch (e) {
                    console.error(`[TeamBattle] playerAttack error:`, e);
                }
            }, interval);
            room.attackTimers.set(`player:${member.characterId}`, timer);
        }
        // Restart attack timers for each monster
        for (const monster of room.monsters) {
            const interval = this.getAttackInterval(monster.speed);
            const timer = setInterval(() => {
                this.entityAttack(teamId, 'monster', String(monster.id));
            }, interval);
            room.attackTimers.set(`monster:${monster.id}`, timer);
        }
        // Restart status tick timer
        room.statusTimer = setInterval(() => {
            this.processStatusTick(teamId);
        }, 1000);
        // Broadcast new battle to all team members
        const io = (0, socket_1.getIO)();
        io.to(`team:${teamId}`).emit('team:battleStarted', {
            teamId,
            mapId: room.mapId,
            currentWave: room.currentWave,
            monsters: this.serializeMonsters(room.monsters),
            members: this.serializeMembers(room.members),
        });
    }
    serializeMonsters(monsters) {
        return monsters.map(m => ({
            id: m.id,
            name: m.name,
            hp: Math.max(0, Math.floor(m.hp)),
            maxHp: m.maxHp,
            attack: m.attack,
            defense: m.defense,
            speed: m.speed,
            critRate: m.critRate,
            shield: Math.floor(m.shield),
            burnRemaining: m.burnRemaining,
            healBlocked: m.healBlocked,
            debuffRemaining: m.debuffRemaining,
            hotRemaining: m.hotRemaining,
        }));
    }
    serializeMembers(members) {
        return members.map((m, idx) => ({
            index: idx,
            characterId: m.characterId.toString(),
            name: m.name,
            hp: Math.max(0, Math.floor(m.playerState.hp)),
            maxHp: m.playerState.maxHp,
            attack: m.playerState.attack,
            defense: m.playerState.defense,
            speed: m.playerState.speed,
            critRate: m.playerState.critRate,
            shield: Math.floor(m.playerState.shield),
            monsterBurnRemaining: m.playerState.monsterBurnRemaining || 0,
            monsterDebuffRemaining: m.playerState.monsterDebuffRemaining || 0,
            healBlocked: m.playerState.healBlocked || false,
            hotRemaining: m.playerState.hotRemaining || 0,
            isAlive: m.isAlive,
            lastSkillUsed: m.lastSkillUsed,
            skills: m.skills.map(s => ({
                index: s.index,
                name: s.name,
                rarity: s.rarity,
                cooldown: s.cooldown,
                remainingCooldown: s.remainingCooldown,
                type: s.type,
            })),
            passiveSkills: m.passiveSkills,
            buffs: (m.playerState.buffs || []).map((b) => ({
                name: b.name,
                type: b.type,
                duration: b.duration,
            })),
        }));
    }
}
exports.TeamBattleService = TeamBattleService;
exports.teamBattleService = new TeamBattleService();
//# sourceMappingURL=TeamBattleService.js.map