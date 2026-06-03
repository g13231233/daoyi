"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildMonsterStates = buildMonsterStates;
exports.buildPlayerState = buildPlayerState;
exports.useSkill = useSkill;
exports.processTick = processTick;
const game_1 = require("../types/game");
const utils_1 = require("../utils");
/**
 * Build MonsterState[] from MONSTER_CONFIG entries by monster IDs.
 * Supports spawning specific monsters (e.g. for wave transitions).
 */
function buildMonsterStates(monsterConfigs) {
    return monsterConfigs.map(m => {
        const state = {
            id: m.id,
            name: m.name,
            hp: m.hp,
            maxHp: m.hp,
            attack: m.attack,
            skill: m.skill || 0,
            defense: m.defense,
            speed: m.speed || 1.0,
            critRate: m.critRate || 0.05,
            critDmg: m.critDmg || 1.5,
            dodge: m.dodge || 0.05,
            burnDps: 0, burnDuration: 0, burnRemaining: 0, burnAccum: 0,
            activeSkills: (m.activeSkills || []).map((as) => {
                const cfg = game_1.ACTIVE_SKILLS[as.name];
                const rd = cfg?.damageByRarity[as.rarity];
                return { name: as.name, rarity: as.rarity, cooldown: rd?.cooldown || 7, remainingCooldown: 0 };
            }),
            passives: m.passives || [],
            shield: 0, attackBoost: 0, dmgReduction: 0, stealRate: 0,
            regenPct: 0, shieldPct: 0, swordTrigger: 0, swordDmgPct: 0,
            penetratePct: 0, hpPctBonus: 0, heartDemonTrigger: 0, heartDemonDmg: 0,
            healSelfPct: 0, healBlocked: false, tickCounter: 0,
            hpCostPct: 0, atkSpeedPct: 0,
            block: m.block || 0, thorns: m.thorns || 0, hit: m.hit || 0,
            lifeSteal: m.lifeSteal || 0, fortune: m.fortune || 0, controlImmune: m.controlImmune || 0, penetrate: m.penetrate || 0, healAmplify: m.healAmplify || 0,
            slowPct: 0, vulnerabilityPct: 0, debuffRemaining: 0,
            hotHealPct: 0, hotRemaining: 0, hotAccum: 0,
            regenAccum: 0, hpCostAccum: 0,
        };
        if (m.passives) {
            for (const p of m.passives) {
                const cfg = game_1.PASSIVE_SKILLS[p.name];
                if (!cfg || cfg.type !== 'passive')
                    continue;
                const effect = cfg.effectByRarity[p.rarity];
                if (!effect)
                    continue;
                if ('attackPct' in effect)
                    state.attackBoost += effect.attackPct;
                if ('skillPct' in effect)
                    state.skill = Math.floor(state.skill * (1 + effect.skillPct));
                if ('dmgReduction' in effect)
                    state.dmgReduction = Math.max(state.dmgReduction, effect.dmgReduction);
                if ('stealRate' in effect)
                    state.stealRate = Math.max(state.stealRate, effect.stealRate);
                if ('regenPct' in effect)
                    state.regenPct = Math.max(state.regenPct, effect.regenPct);
                if ('shieldPct' in effect)
                    state.shieldPct = Math.max(state.shieldPct, effect.shieldPct);
                if ('triggerRate' in effect && 'swordDmgPct' in effect) {
                    state.swordTrigger = Math.max(state.swordTrigger, effect.triggerRate);
                    state.swordDmgPct = Math.max(state.swordDmgPct, effect.swordDmgPct);
                }
                if ('triggerRate' in effect && 'damagePct' in effect) {
                    state.heartDemonTrigger = Math.max(state.heartDemonTrigger, effect.triggerRate);
                    state.heartDemonDmg = Math.max(state.heartDemonDmg, effect.damagePct);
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
        // 吸血属性叠加到总吸血率
        if (state.lifeSteal > 0) {
            state.stealRate = Math.min((state.stealRate || 0) + state.lifeSteal, 0.80);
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
    });
}
function buildPlayerState(attrs, character, passiveEffects, isPvp = false) {
    const state = {
        hp: Math.min(character.currentHp ?? attrs.maxHp, attrs.maxHp),
        maxHp: attrs.maxHp,
        attack: attrs.attack,
        baseAttack: attrs.attack,
        skill: attrs.skill,
        defense: attrs.defense,
        critRate: attrs.critRate,
        critDmg: attrs.critDmg,
        dodge: attrs.dodge,
        speed: attrs.speed,
        hit: attrs.hit || 0,
        shield: 0,
        buffs: [],
        dmgReduction: 0,
        stealRate: 0,
        lifeSteal: (attrs.lifeSteal || 0) / 100,
        controlImmune: (attrs.controlImmune || 0) / 100,
        block: (attrs.block || 0) / 100,
        thorns: (attrs.thorns || 0) / 100,
        penetrate: (attrs.penetrate || 0) / 100,
        healAmplify: (attrs.healAmplify || 0) / 100,
        regenPct: 0,
        extraExpPct: 0,
        shieldPct: 0,
        attackBoost: 0,
        swordTrigger: 0,
        swordDmgPct: 0,
        penetratePct: 0,
        hpPctBonus: 0,
        burnReduction: 0,
        burnDodgePct: 0,
        healBlocked: false,
        isPvpBattle: false,
        autoRescuePct: 0,
        autoRescueUsed: false,
        autoRescueFullPct: 0,
        autoRescueFullUsed: false,
        hpCostPct: 0,
        atkSpeedPct: 0,
        extraExpBonus: 0,
        onlineBonusPct: 0,
        heartDemonTrigger: 0,
        heartDemonDmg: 0,
        stealReductionPct: 0,
        teamHealPct: 0,
    };
    for (const pe of passiveEffects) {
        switch (pe.name) {
            case '玄甲真经':
                state.dmgReduction = pe.effect.dmgReduction;
                break;
            case '五气朝元':
                state.stealRate = Math.min(pe.effect.stealRate, 0.20);
                break;
            case '吸星大法':
                state.extraExpPct = pe.effect.expBonus;
                break;
            case '金钟神笈':
                state.shieldPct = pe.effect.shieldPct;
                break;
            case '回春要术':
                state.regenPct = pe.effect.regenPct;
                state.buffs.push({ name: '回春·再生', type: 'regen', value: pe.effect.regenPct });
                break;
            case '崔金断玉':
                if (pe.effect.attackPct) {
                    state.attack = Math.floor(state.attack * (1 + pe.effect.attackPct));
                    state.buffs.push({ name: '崔金·攻伐', type: 'attackBoost', value: pe.effect.attackPct });
                }
                if (pe.effect.skillPct)
                    state.skill = Math.floor(state.skill * (1 + pe.effect.skillPct));
                break;
            case '万剑朝宗':
                state.swordTrigger = pe.effect.triggerRate;
                state.swordDmgPct = pe.effect.swordDmgPct;
                break;
            case '破甲秘术':
                state.penetratePct = pe.effect.penetratePct;
                break;
            case '法天象地':
                state.hpPctBonus = pe.effect.hpPct;
                break;
            case '御火秘典':
                state.burnReduction = pe.effect.burnReduction;
                state.burnDodgePct = pe.effect.burnDodgePct || 0;
                break;
            case '化血魔功':
                state.hpCostPct = pe.effect.hpCostPct;
                state.atkSpeedPct = pe.effect.atkSpeedPct || 0;
                if (state.hpCostPct > 0)
                    state.buffs.push({ name: '化血·蚀体', type: 'hpCost', value: state.hpCostPct });
                break;
            case '普渡众仙':
                break;
            case '五色神诀':
                state.stealReductionPct = pe.effect.reductionPct;
                break;
            case '仁心真经':
                state.teamHealPct = pe.effect.teamHealPct || 0;
                break;
            case '太阴冥咒':
                state.heartDemonTrigger = pe.effect.triggerRate || 0;
                state.heartDemonDmg = pe.effect.damagePct || 0;
                break;
        }
    }
    if (state.atkSpeedPct > 0) {
        const boostedSpeed = Math.min(state.speed * (1 + state.atkSpeedPct), state.speed * 5);
        if (boostedSpeed !== state.speed) {
            state.buffs.push({ name: '化血·疾速', type: 'speedBoost', value: state.atkSpeedPct });
            state.speed = boostedSpeed;
        }
    }
    if (state.hpPctBonus > 0) {
        const bonusHp = Math.floor(state.maxHp * state.hpPctBonus);
        state.maxHp += bonusHp;
        state.hp += bonusHp;
    }
    // 吸血属性叠加到总吸血率
    if (state.lifeSteal > 0) {
        state.stealRate = Math.min((state.stealRate || 0) + state.lifeSteal, 0.80);
    }
    // 治疗加深：放大所有治疗相关效果
    if (state.healAmplify > 0) {
        state.stealRate = Math.min((state.stealRate || 0) * (1 + state.healAmplify), 0.80);
        if (state.regenPct > 0)
            state.regenPct *= (1 + state.healAmplify);
        if (state.hotHealPct)
            state.hotHealPct *= (1 + state.healAmplify);
        if (state.teamHealPct)
            state.teamHealPct *= (1 + state.healAmplify);
    }
    state.baseAttack = state.attack;
    return state;
}
function useSkill(skillIndex, player, monsters, skills) {
    const skill = skills[skillIndex];
    if (!skill || skill.remainingCooldown > 0)
        return null;
    const aliveMonsters = monsters.filter(m => m.hp > 0);
    if (aliveMonsters.length === 0)
        return null;
    const target = aliveMonsters[0];
    const damageNumbers = [];
    const crit = (0, utils_1.isCritical)(player.critRate / 100);
    const config = game_1.ACTIVE_SKILLS[skill.name];
    if (!config)
        return null;
    const rarityData = config.damageByRarity[skill.rarity];
    if (!rarityData)
        return null;
    // Pre-existing monster burn check (TS relaxation)
    const mbRemaining = player.monsterBurnRemaining;
    if (skill.name === '玄雷天诀') {
        for (let i = 0; i < rarityData.hits; i++) {
            const dmg = (0, utils_1.calculateDamage)(player.skill, Math.floor(target.defense * (1 - (player.penetrate || 0))), rarityData.multiplier, crit, player.critDmg / 100);
            let rem = dmg.damage;
            // 破甲秘术只对普攻生效，技能伤害不穿透护盾
            if (target.shield > 0 && rem > 0) {
                const sa = Math.min(target.shield, rem);
                target.shield -= sa;
                rem -= sa;
                if (sa > 0)
                    damageNumbers.push({ type: 'shield', target: target.id, value: sa, isCrit: false, isDodge: false, label: '护盾' });
            }
            target.hp -= rem;
            damageNumbers.push({
                type: 'skill', target: target.id, value: rem, isCrit: dmg.isCrit, isDodge: false,
                label: `雷霆${i + 1}`,
            });
        }
    }
    else if (skill.name === '焚焱天诀') {
        // Hit ALL alive monsters (AOE)
        for (const m of aliveMonsters) {
            const dmg = (0, utils_1.calculateDamage)(player.skill, m.defense, rarityData.multiplier, crit, player.critDmg / 100);
            let rem = dmg.damage;
            // 破甲秘术只对普攻生效，技能伤害不穿透护盾
            if (m.shield > 0 && rem > 0) {
                const sa = Math.min(m.shield, rem);
                m.shield -= sa;
                rem -= sa;
                if (sa > 0)
                    damageNumbers.push({ type: 'shield', target: m.id, value: sa, isCrit: false, isDodge: false, label: '护盾' });
            }
            m.hp -= rem;
            damageNumbers.push({
                type: 'skill', target: m.id, value: rem, isCrit: dmg.isCrit, isDodge: false,
                label: '焚焱',
            });
        }
        // 禁疗仅彩色稀有度
        if (skill.rarity === '彩色') {
            for (const m of monsters) {
                m.healBlocked = true;
            }
            damageNumbers.push({
                type: 'burn', target: -1, value: 0, isCrit: false, isDodge: false,
                label: '禁疗!',
            });
        }
        if (rarityData.burnDps && rarityData.burnDuration) {
            for (const m of monsters) {
                if (m.hp <= 0)
                    continue;
                m.burnDps = rarityData.burnDps;
                m.burnDuration = rarityData.burnDuration;
                m.burnRemaining = rarityData.burnDuration;
                m.burnAccum = 0;
                damageNumbers.push({
                    type: 'burn', target: m.id, value: 0, isCrit: false, isDodge: false,
                    label: '灼烧',
                });
            }
        }
    }
    else if (skill.name === '玄冰天诀') {
        // Single target damage + apply debuff (slow + vulnerability)
        const dmg = (0, utils_1.calculateDamage)(player.skill, Math.floor(target.defense * (1 - (player.penetrate || 0))), rarityData.multiplier, crit, player.critDmg / 100);
        let rem = dmg.damage;
        if (target.shield > 0 && rem > 0) {
            const sa = Math.min(target.shield, rem);
            target.shield -= sa;
            rem -= sa;
            if (sa > 0)
                damageNumbers.push({ type: 'shield', target: target.id, value: sa, isCrit: false, isDodge: false, label: '护盾' });
        }
        target.hp -= rem;
        damageNumbers.push({
            type: 'skill', target: target.id, value: rem, isCrit: dmg.isCrit, isDodge: false,
            label: '玄冰',
        });
        // Apply debuffs
        target.slowPct = Math.max(target.slowPct, rarityData.slowPct);
        target.vulnerabilityPct = Math.max(target.vulnerabilityPct, rarityData.vulnPct);
        target.debuffRemaining = Math.max(target.debuffRemaining, rarityData.debuffDuration);
        damageNumbers.push({
            type: 'burn', target: target.id, value: 0, isCrit: false, isDodge: false,
            label: '寒蚀!',
        });
    }
    else if (skill.name === '厚土天诀') {
        // Single target damage + player gains shield
        const dmg = (0, utils_1.calculateDamage)(player.skill, Math.floor(target.defense * (1 - (player.penetrate || 0))), rarityData.multiplier, crit, player.critDmg / 100);
        let rem = dmg.damage;
        if (target.shield > 0 && rem > 0) {
            const sa = Math.min(target.shield, rem);
            target.shield -= sa;
            rem -= sa;
            if (sa > 0)
                damageNumbers.push({ type: 'shield', target: target.id, value: sa, isCrit: false, isDodge: false, label: '护盾' });
        }
        target.hp -= rem;
        damageNumbers.push({
            type: 'skill', target: target.id, value: rem, isCrit: dmg.isCrit, isDodge: false,
            label: '厚土',
        });
        // Grant shield to player
        const shieldAmt = Math.floor(player.maxHp * rarityData.shieldPct);
        if (shieldAmt > 0) {
            player.shield += shieldAmt;
            damageNumbers.push({
                type: 'shield', target: -1, value: shieldAmt, isCrit: false, isDodge: false,
                label: '地铠',
            });
        }
    }
    else if (skill.name === '金刚天诀') {
        // Single target damage, ignores defense, execute bonus vs low HP targets
        const effectiveDef = Math.floor(target.defense * (1 - rarityData.ignoreDefPct));
        const dmg = (0, utils_1.calculateDamage)(player.skill, effectiveDef, rarityData.multiplier, crit, player.critDmg / 100);
        let rem = dmg.damage;
        // Execute bonus
        const hpPct = target.hp / target.maxHp;
        if (hpPct <= rarityData.executeThresh) {
            rem = Math.floor(rem * (1 + rarityData.executeBonus));
        }
        if (target.shield > 0 && rem > 0) {
            const sa = Math.min(target.shield, rem);
            target.shield -= sa;
            rem -= sa;
            if (sa > 0)
                damageNumbers.push({ type: 'shield', target: target.id, value: sa, isCrit: false, isDodge: false, label: '护盾' });
        }
        target.hp -= rem;
        damageNumbers.push({
            type: 'skill', target: target.id, value: rem, isCrit: dmg.isCrit, isDodge: false,
            label: hpPct <= rarityData.executeThresh ? '金刚·斩!' : '金刚',
        });
    }
    else if (skill.name === '青木天诀') {
        // Single target damage + player heal + HoT
        const dmg = (0, utils_1.calculateDamage)(player.skill, Math.floor(target.defense * (1 - (player.penetrate || 0))), rarityData.multiplier, crit, player.critDmg / 100);
        let rem = dmg.damage;
        if (target.shield > 0 && rem > 0) {
            const sa = Math.min(target.shield, rem);
            target.shield -= sa;
            rem -= sa;
            if (sa > 0)
                damageNumbers.push({ type: 'shield', target: target.id, value: sa, isCrit: false, isDodge: false, label: '护盾' });
        }
        target.hp -= rem;
        damageNumbers.push({
            type: 'skill', target: target.id, value: rem, isCrit: dmg.isCrit, isDodge: false,
            label: '青木',
        });
        // Instant heal
        const healAmt = !player.healBlocked ? Math.floor(player.maxHp * rarityData.healPct * (1 + (player.healAmplify || 0))) : 0;
        if (healAmt > 0) {
            player.hp = Math.min(player.maxHp, player.hp + healAmt);
            damageNumbers.push({
                type: 'regen', target: -1, value: healAmt, isCrit: false, isDodge: false,
                label: '回春',
            });
        }
        // HoT
        if (rarityData.hotPct && rarityData.hotDuration && !player.healBlocked) {
            player.hotHealPct = Math.max(player.hotHealPct || 0, (rarityData.hotPct || 0) * (1 + (player.healAmplify || 0)));
            player.hotRemaining = Math.max(player.hotRemaining || 0, rarityData.hotDuration);
            player.hotAccum = 0;
            damageNumbers.push({
                type: 'regen', target: -1, value: 0, isCrit: false, isDodge: false,
                label: '木灵',
            });
        }
    }
    skill.remainingCooldown = rarityData.cooldown;
    return {
        player,
        monsters,
        damageNumbers,
        skillCooldowns: [{ index: skillIndex, remaining: rarityData.cooldown }],
    };
}
function useMonsterSkill(monster, skill, player, damageNumbers) {
    const config = game_1.ACTIVE_SKILLS[skill.name];
    if (!config)
        return false;
    const rarityData = config.damageByRarity[skill.rarity];
    if (!rarityData)
        return false;
    const mCrit = monster.critRate > 0 && (0, utils_1.isCritical)(monster.critRate);
    if (skill.name === '玄雷天诀') {
        let totalDmg = 0;
        for (let i = 0; i < rarityData.hits; i++) {
            const dmg = (0, utils_1.calculateDamage)(monster.skill, Math.floor(player.defense * (1 - (monster.penetrate || 0))), rarityData.multiplier, mCrit, monster.critDmg);
            let actual = dmg.damage;
            // Shield absorption (with 破甲秘术 penetration)
            if (player.shield > 0 && actual > 0) {
                if (monster.penetratePct > 0) {
                    const pen = Math.floor(actual * monster.penetratePct);
                    const sa = Math.min(player.shield, actual - pen);
                    player.shield -= sa;
                    actual -= sa;
                }
                else {
                    const sa = Math.min(player.shield, actual);
                    player.shield -= sa;
                    actual -= sa;
                    if (sa > 0)
                        damageNumbers.push({ type: 'shield', target: -1, value: sa, isCrit: false, isDodge: false, label: '护盾' });
                }
            }
            if (player.dmgReduction > 0 && actual > 0)
                actual = Math.max(1, Math.floor(actual * (1 - player.dmgReduction)));
            player.hp -= actual;
            totalDmg += actual;
            damageNumbers.push({ type: 'monster_attack', target: monster.id, value: actual, isCrit: dmg.isCrit, isDodge: false, label: '雷霆' });
        }
        if (monster.stealRate > 0 && !monster.healBlocked && totalDmg > 0) {
            const st = Math.floor(totalDmg * monster.stealRate);
            if (st > 0) {
                monster.hp = Math.min(monster.maxHp, monster.hp + st);
                damageNumbers.push({ type: 'passive', target: monster.id, value: st, isCrit: false, isDodge: false, label: '吸血' });
            }
        }
    }
    else if (skill.name === '焚焱天诀') {
        const dmg = (0, utils_1.calculateDamage)(monster.skill, Math.floor(player.defense * (1 - (monster.penetrate || 0))), rarityData.multiplier, mCrit, monster.critDmg);
        let actual = dmg.damage;
        // Shield absorption (with 破甲秘术 penetration)
        if (player.shield > 0 && actual > 0) {
            if (monster.penetratePct > 0) {
                const pen = Math.floor(actual * monster.penetratePct);
                const sa = Math.min(player.shield, actual - pen);
                player.shield -= sa;
                actual -= sa;
            }
            else {
                const sa = Math.min(player.shield, actual);
                player.shield -= sa;
                actual -= sa;
                if (sa > 0)
                    damageNumbers.push({ type: 'shield', target: -1, value: sa, isCrit: false, isDodge: false, label: '护盾' });
            }
        }
        if (player.dmgReduction > 0 && actual > 0)
            actual = Math.max(1, Math.floor(actual * (1 - player.dmgReduction)));
        player.hp -= actual;
        damageNumbers.push({ type: 'monster_attack', target: monster.id, value: actual, isCrit: dmg.isCrit, isDodge: false, label: '焚焱' });
        // 禁疗仅彩色稀有度（免疫控制有概率抵抗）
        if (skill.rarity === '彩色') {
            player.healBlocked = !(0, utils_1.rollChance)(player.controlImmune || 0);
        }
        if (rarityData.burnDps && rarityData.burnDuration) {
            player.monsterBurnDps = rarityData.burnDps;
            player.monsterBurnRemaining = rarityData.burnDuration * (1 - (player.controlImmune || 0));
            player.monsterBurnAccum = 0;
        }
        if (monster.stealRate > 0 && !monster.healBlocked && actual > 0) {
            const st = Math.floor(actual * monster.stealRate);
            if (st > 0) {
                monster.hp = Math.min(monster.maxHp, monster.hp + st);
                damageNumbers.push({ type: 'passive', target: monster.id, value: st, isCrit: false, isDodge: false, label: '吸血' });
            }
        }
    }
    else if (skill.name === '玄冰天诀') {
        // Monster version: damage + apply slow/vuln debuff to player
        const dmg = (0, utils_1.calculateDamage)(monster.skill, Math.floor(player.defense * (1 - (monster.penetrate || 0))), rarityData.multiplier, mCrit, monster.critDmg);
        let actual = dmg.damage;
        if (player.shield > 0 && actual > 0) {
            if (monster.penetratePct > 0) {
                const pen = Math.floor(actual * monster.penetratePct);
                const sa = Math.min(player.shield, actual - pen);
                player.shield -= sa;
                actual -= sa;
            }
            else {
                const sa = Math.min(player.shield, actual);
                player.shield -= sa;
                actual -= sa;
                if (sa > 0)
                    damageNumbers.push({ type: 'shield', target: -1, value: sa, isCrit: false, isDodge: false, label: '护盾' });
            }
        }
        if (player.dmgReduction > 0 && actual > 0)
            actual = Math.max(1, Math.floor(actual * (1 - player.dmgReduction)));
        player.hp -= actual;
        damageNumbers.push({ type: 'monster_attack', target: monster.id, value: actual, isCrit: dmg.isCrit, isDodge: false, label: '玄冰' });
        // Apply debuffs to player (免疫控制 reduce potency & duration)
        const immuneFactor = 1 - (player.controlImmune || 0);
        player.monsterSlowPct = Math.max(player.monsterSlowPct || 0, (rarityData.slowPct || 0) * immuneFactor);
        player.monsterVulnPct = Math.max(player.monsterVulnPct || 0, (rarityData.vulnPct || 0) * immuneFactor);
        player.monsterDebuffRemaining = Math.max(player.monsterDebuffRemaining || 0, (rarityData.debuffDuration || 0) * immuneFactor);
        damageNumbers.push({ type: 'burn', target: -1, value: 0, isCrit: false, isDodge: false, label: '寒蚀!' });
        if (monster.stealRate > 0 && !monster.healBlocked && actual > 0) {
            const st = Math.floor(actual * monster.stealRate);
            if (st > 0) {
                monster.hp = Math.min(monster.maxHp, monster.hp + st);
                damageNumbers.push({ type: 'passive', target: monster.id, value: st, isCrit: false, isDodge: false, label: '吸血' });
            }
        }
    }
    else if (skill.name === '厚土天诀') {
        // Monster version: damage + monster gains shield
        const dmg = (0, utils_1.calculateDamage)(monster.skill, Math.floor(player.defense * (1 - (monster.penetrate || 0))), rarityData.multiplier, mCrit, monster.critDmg);
        let actual = dmg.damage;
        if (player.shield > 0 && actual > 0) {
            if (monster.penetratePct > 0) {
                const pen = Math.floor(actual * monster.penetratePct);
                const sa = Math.min(player.shield, actual - pen);
                player.shield -= sa;
                actual -= sa;
            }
            else {
                const sa = Math.min(player.shield, actual);
                player.shield -= sa;
                actual -= sa;
                if (sa > 0)
                    damageNumbers.push({ type: 'shield', target: -1, value: sa, isCrit: false, isDodge: false, label: '护盾' });
            }
        }
        if (player.dmgReduction > 0 && actual > 0)
            actual = Math.max(1, Math.floor(actual * (1 - player.dmgReduction)));
        player.hp -= actual;
        damageNumbers.push({ type: 'monster_attack', target: monster.id, value: actual, isCrit: dmg.isCrit, isDodge: false, label: '厚土' });
        // Monster gains shield
        const shieldAmt = Math.floor(monster.maxHp * rarityData.shieldPct);
        if (shieldAmt > 0) {
            monster.shield += shieldAmt;
            damageNumbers.push({ type: 'shield', target: monster.id, value: shieldAmt, isCrit: false, isDodge: false, label: '地铠' });
        }
        if (monster.stealRate > 0 && !monster.healBlocked && actual > 0) {
            const st = Math.floor(actual * monster.stealRate);
            if (st > 0) {
                monster.hp = Math.min(monster.maxHp, monster.hp + st);
                damageNumbers.push({ type: 'passive', target: monster.id, value: st, isCrit: false, isDodge: false, label: '吸血' });
            }
        }
    }
    else if (skill.name === '金刚天诀') {
        // Monster version: damage ignoring player defense, execute bonus
        const effectiveDef = Math.floor(player.defense * (1 - rarityData.ignoreDefPct));
        const dmg = (0, utils_1.calculateDamage)(monster.skill, effectiveDef, rarityData.multiplier, mCrit, monster.critDmg);
        let actual = dmg.damage;
        const hpPct = player.hp / player.maxHp;
        if (hpPct <= rarityData.executeThresh) {
            actual = Math.floor(actual * (1 + rarityData.executeBonus));
        }
        if (player.shield > 0 && actual > 0) {
            if (monster.penetratePct > 0) {
                const pen = Math.floor(actual * monster.penetratePct);
                const sa = Math.min(player.shield, actual - pen);
                player.shield -= sa;
                actual -= sa;
            }
            else {
                const sa = Math.min(player.shield, actual);
                player.shield -= sa;
                actual -= sa;
                if (sa > 0)
                    damageNumbers.push({ type: 'shield', target: -1, value: sa, isCrit: false, isDodge: false, label: '护盾' });
            }
        }
        if (player.dmgReduction > 0 && actual > 0)
            actual = Math.max(1, Math.floor(actual * (1 - player.dmgReduction)));
        player.hp -= actual;
        damageNumbers.push({ type: 'monster_attack', target: monster.id, value: actual, isCrit: dmg.isCrit, isDodge: false, label: hpPct <= rarityData.executeThresh ? '金刚·斩!' : '金刚' });
        if (monster.stealRate > 0 && !monster.healBlocked && actual > 0) {
            const st = Math.floor(actual * monster.stealRate);
            if (st > 0) {
                monster.hp = Math.min(monster.maxHp, monster.hp + st);
                damageNumbers.push({ type: 'passive', target: monster.id, value: st, isCrit: false, isDodge: false, label: '吸血' });
            }
        }
    }
    else if (skill.name === '青木天诀') {
        // Monster version: damage + monster heal + HoT
        const dmg = (0, utils_1.calculateDamage)(monster.skill, Math.floor(player.defense * (1 - (monster.penetrate || 0))), rarityData.multiplier, mCrit, monster.critDmg);
        let actual = dmg.damage;
        if (player.shield > 0 && actual > 0) {
            if (monster.penetratePct > 0) {
                const pen = Math.floor(actual * monster.penetratePct);
                const sa = Math.min(player.shield, actual - pen);
                player.shield -= sa;
                actual -= sa;
            }
            else {
                const sa = Math.min(player.shield, actual);
                player.shield -= sa;
                actual -= sa;
                if (sa > 0)
                    damageNumbers.push({ type: 'shield', target: -1, value: sa, isCrit: false, isDodge: false, label: '护盾' });
            }
        }
        if (player.dmgReduction > 0 && actual > 0)
            actual = Math.max(1, Math.floor(actual * (1 - player.dmgReduction)));
        player.hp -= actual;
        damageNumbers.push({ type: 'monster_attack', target: monster.id, value: actual, isCrit: dmg.isCrit, isDodge: false, label: '青木' });
        // Monster heals itself
        if (!monster.healBlocked) {
            const healAmt = Math.floor(monster.maxHp * rarityData.healPct);
            if (healAmt > 0) {
                monster.hp = Math.min(monster.maxHp, monster.hp + healAmt);
                damageNumbers.push({ type: 'regen', target: monster.id, value: healAmt, isCrit: false, isDodge: false, label: '回春' });
            }
        }
        // Monster HoT
        if (rarityData.hotPct && rarityData.hotDuration && !monster.healBlocked) {
            monster.hotHealPct = Math.max(monster.hotHealPct, rarityData.hotPct);
            monster.hotRemaining = Math.max(monster.hotRemaining, rarityData.hotDuration);
            monster.hotAccum = 0;
            damageNumbers.push({ type: 'regen', target: monster.id, value: 0, isCrit: false, isDodge: false, label: '木灵' });
        }
        if (monster.stealRate > 0 && !monster.healBlocked && actual > 0) {
            const st = Math.floor(actual * monster.stealRate);
            if (st > 0) {
                monster.hp = Math.min(monster.maxHp, monster.hp + st);
                damageNumbers.push({ type: 'passive', target: monster.id, value: st, isCrit: false, isDodge: false, label: '吸血' });
            }
        }
    }
    return true;
}
function processTick(player, monsters, skills, skillIndex) {
    const damageNumbers = [];
    const aliveMonsters = monsters.filter(m => m.hp > 0);
    if (aliveMonsters.length === 0) {
        return { player, monsters, damageNumbers, finished: true, victory: true, skillCooldowns: [] };
    }
    if (player.hp <= 0) {
        // 涅槃丹: revive once on death
        if (!player.autoRescueFullUsed && player.autoRescueFullPct * (1 + (player.healAmplify || 0)) > 0) {
            player.hp = Math.floor(player.maxHp * player.autoRescueFullPct * (1 + (player.healAmplify || 0)));
            player.autoRescueFullUsed = true;
            damageNumbers.push({ type: 'regen', target: -1, value: player.hp, isCrit: false, isDodge: false, label: '涅槃' });
        }
        else {
            return { player, monsters, damageNumbers, finished: true, victory: false, skillCooldowns: [] };
        }
    }
    // ---- Time-based per-second effects ----
    // Calculate real elapsed time since last server tick
    const now = Date.now();
    if (!player.lastTickAt) {
        player.lastTickAt = now;
    }
    const deltaMs = Math.max(100, Math.min(now - player.lastTickAt, 5000));
    player.lastTickAt = now;
    const deltaSec = deltaMs / 1000;
    // Monster burn — discrete 1-second ticks
    for (const mon of monsters) {
        if (mon.hp <= 0)
            continue;
        if (mon.burnRemaining > 0) {
            const dt = Math.min(deltaSec, mon.burnRemaining);
            mon.burnRemaining = Math.max(0, mon.burnRemaining - dt);
            if (mon.burnAccum === undefined)
                mon.burnAccum = 0;
            mon.burnAccum += dt;
            // Fire a tick per whole second so burn pops up exactly burnDuration times
            while (mon.burnAccum >= 1) {
                mon.burnAccum -= 1;
                const tickDmg = Math.floor(mon.maxHp * mon.burnDps);
                if (tickDmg > 0) {
                    mon.hp -= tickDmg;
                    damageNumbers.push({ type: 'burn', target: mon.id, value: tickDmg, isCrit: false, isDodge: false, label: '灼烧' });
                }
            }
            // Fractional remainder when burn expires
            if (mon.burnRemaining <= 0 && mon.burnAccum > 0) {
                const fracDmg = Math.floor(mon.maxHp * mon.burnDps * mon.burnAccum);
                if (fracDmg > 0) {
                    mon.hp -= fracDmg;
                    damageNumbers.push({ type: 'burn', target: mon.id, value: fracDmg, isCrit: false, isDodge: false, label: '灼烧' });
                }
                mon.burnAccum = 0;
            }
            // Reset healBlocked when burn expires
            if (mon.burnRemaining <= 0) {
                mon.healBlocked = false;
            }
        }
    }
    // Monster regen — per-second accumulator
    for (const mon of monsters) {
        if (mon.hp <= 0)
            continue;
        if (mon.regenPct > 0 && !mon.healBlocked) {
            mon.regenAccum += deltaSec;
            while (mon.regenAccum >= 1) {
                mon.regenAccum -= 1;
                const healAmt = Math.max(1, Math.floor(mon.maxHp * mon.regenPct));
                mon.hp = Math.min(mon.maxHp, mon.hp + healAmt);
                damageNumbers.push({ type: 'regen', target: mon.id, value: healAmt, isCrit: false, isDodge: false, label: '回春' });
            }
        }
    }
    // Monster HoT from 青木天诀
    for (const mon of monsters) {
        if (mon.hp <= 0)
            continue;
        if (mon.hotRemaining > 0) {
            const dt = Math.min(deltaSec, mon.hotRemaining);
            mon.hotRemaining = Math.max(0, mon.hotRemaining - dt);
            mon.hotAccum += dt;
            while (mon.hotAccum >= 1) {
                mon.hotAccum -= 1;
                const tickHeal = Math.floor(mon.maxHp * mon.hotHealPct);
                if (tickHeal > 0) {
                    mon.hp = Math.min(mon.maxHp, mon.hp + tickHeal);
                    damageNumbers.push({ type: 'regen', target: mon.id, value: tickHeal, isCrit: false, isDodge: false, label: '木灵' });
                }
            }
            if (mon.hotRemaining <= 0 && mon.hotAccum > 0) {
                const fracHeal = Math.floor(mon.maxHp * mon.hotHealPct * mon.hotAccum);
                if (fracHeal > 0) {
                    mon.hp = Math.min(mon.maxHp, mon.hp + fracHeal);
                    damageNumbers.push({ type: 'regen', target: mon.id, value: fracHeal, isCrit: false, isDodge: false, label: '木灵' });
                }
                mon.hotAccum = 0;
            }
        }
    }
    // Monster water debuff decay (玄冰天诀)
    for (const mon of monsters) {
        if (mon.hp <= 0)
            continue;
        if (mon.debuffRemaining > 0) {
            mon.debuffRemaining = Math.max(0, mon.debuffRemaining - deltaSec);
            if (mon.debuffRemaining <= 0) {
                mon.slowPct = 0;
                mon.vulnerabilityPct = 0;
            }
        }
    }
    // Player regen — per-second accumulator
    if (player.regenPct > 0 && !player.healBlocked) {
        if (player.regenAccum === undefined)
            player.regenAccum = 0;
        player.regenAccum += deltaSec;
        while (player.regenAccum >= 1) {
            player.regenAccum -= 1;
            const regenAmt = Math.max(1, Math.floor(player.maxHp * player.regenPct));
            player.hp = Math.min(player.maxHp, player.hp + regenAmt);
            damageNumbers.push({ type: 'regen', target: -1, value: regenAmt, isCrit: false, isDodge: false, label: '恢复' });
        }
    }
    // Player HoT from 青木天诀
    if (player.hotRemaining && player.hotRemaining > 0 && !player.healBlocked) {
        const dt = Math.min(deltaSec, player.hotRemaining);
        player.hotRemaining = Math.max(0, player.hotRemaining - dt);
        if (!player.hotAccum)
            player.hotAccum = 0;
        player.hotAccum += dt;
        while (player.hotAccum >= 1) {
            player.hotAccum -= 1;
            const tickHeal = Math.floor(player.maxHp * (player.hotHealPct || 0));
            if (tickHeal > 0) {
                player.hp = Math.min(player.maxHp, player.hp + tickHeal);
                damageNumbers.push({ type: 'regen', target: -1, value: tickHeal, isCrit: false, isDodge: false, label: '木灵' });
            }
        }
        if (player.hotRemaining <= 0 && (player.hotAccum || 0) > 0) {
            const fracHeal = Math.floor(player.maxHp * (player.hotHealPct || 0) * player.hotAccum);
            if (fracHeal > 0) {
                player.hp = Math.min(player.maxHp, player.hp + fracHeal);
                damageNumbers.push({ type: 'regen', target: -1, value: fracHeal, isCrit: false, isDodge: false, label: '木灵' });
            }
            player.hotAccum = 0;
        }
    }
    // 化血魔功 — per-second accumulator
    if (player.hpCostPct > 0 && player.hp > 0) {
        if (player.hpCostAccum === undefined)
            player.hpCostAccum = 0;
        player.hpCostAccum += deltaSec;
        while (player.hpCostAccum >= 1) {
            player.hpCostAccum -= 1;
            const hc = Math.max(1, Math.min(Math.floor(player.maxHp * player.hpCostPct), Math.floor(player.maxHp * 0.10)));
            player.hp = Math.max(0, player.hp - hc);
            damageNumbers.push({ type: 'passive', target: -1, value: hc, isCrit: false, isDodge: false, label: '化血' });
        }
    }
    // Monster 化血魔功 — per-second accumulator
    for (const mon of monsters) {
        if (mon.hp <= 0)
            continue;
        if (mon.hpCostPct > 0 && mon.hp > 0) {
            mon.hpCostAccum += deltaSec;
            while (mon.hpCostAccum >= 1) {
                mon.hpCostAccum -= 1;
                const hc = Math.max(1, Math.min(Math.floor(mon.maxHp * mon.hpCostPct), Math.floor(mon.maxHp * 0.10)));
                mon.hp = Math.max(0, mon.hp - hc);
                damageNumbers.push({ type: 'passive', target: mon.id, value: hc, isCrit: false, isDodge: false, label: '化血' });
            }
        }
    }
    // Player burn from monster 焚焱天诀 — discrete 1-second ticks
    if (player.monsterBurnRemaining && player.monsterBurnRemaining > 0) {
        const dt = Math.min(deltaSec, player.monsterBurnRemaining);
        player.monsterBurnRemaining = Math.max(0, player.monsterBurnRemaining - dt);
        if (player.monsterBurnAccum === undefined)
            player.monsterBurnAccum = 0;
        player.monsterBurnAccum += dt;
        while (player.monsterBurnAccum >= 1) {
            player.monsterBurnAccum -= 1;
            const tickDmg = Math.floor(player.maxHp * (player.monsterBurnDps || 0));
            if (tickDmg > 0) {
                let actual = tickDmg;
                if (player.dmgReduction > 0)
                    actual = Math.max(1, Math.floor(actual * (1 - player.dmgReduction)));
                player.hp -= actual;
                damageNumbers.push({ type: 'burn', target: -1, value: actual, isCrit: false, isDodge: false, label: '灼烧' });
            }
        }
        if (player.monsterBurnRemaining <= 0 && (player.monsterBurnAccum || 0) > 0) {
            const fracDmg = Math.floor(player.maxHp * (player.monsterBurnDps || 0) * player.monsterBurnAccum);
            if (fracDmg > 0) {
                let actual = fracDmg;
                if (player.dmgReduction > 0)
                    actual = Math.max(1, Math.floor(actual * (1 - player.dmgReduction)));
                player.hp -= actual;
                damageNumbers.push({ type: 'burn', target: -1, value: actual, isCrit: false, isDodge: false, label: '灼烧' });
            }
            player.monsterBurnAccum = 0;
        }
        // Reset healBlocked when player burn expires
        if (player.monsterBurnRemaining <= 0) {
            player.healBlocked = false;
        }
    }
    // Player debuff decay (from monster 玄冰天诀)
    if (player.monsterDebuffRemaining && player.monsterDebuffRemaining > 0) {
        player.monsterDebuffRemaining = Math.max(0, player.monsterDebuffRemaining - deltaSec);
        if (player.monsterDebuffRemaining <= 0) {
            player.monsterSlowPct = 0;
            player.monsterVulnPct = 0;
        }
    }
    // Monster skill cooldowns (time-based, consistent with player)
    for (const mon of monsters) {
        if (mon.hp <= 0)
            continue;
        for (const as of mon.activeSkills) {
            if (as.remainingCooldown > 0) {
                as.remainingCooldown = Math.max(0, as.remainingCooldown - deltaSec);
            }
        }
    }
    // Skill cooldowns (time-based with fractional accumulator)
    if (player._cdAccum === undefined)
        player._cdAccum = 0;
    player._cdAccum += deltaSec;
    const cdTicks = Math.floor(player._cdAccum);
    if (cdTicks > 0) {
        player._cdAccum -= cdTicks;
        for (const skill of skills) {
            if (skill.remainingCooldown > 0) {
                skill.remainingCooldown = Math.max(0, skill.remainingCooldown - cdTicks);
            }
        }
    }
    // Player attack
    const targets = monsters.filter(m => m.hp > 0);
    if (targets.length > 0) {
        const t = targets[0];
        let acted = false;
        if (skillIndex !== undefined && skillIndex >= 0 && skills[skillIndex] && skills[skillIndex].remainingCooldown <= 0) {
            const sr = useSkill(skillIndex, player, monsters, skills);
            if (sr) {
                damageNumbers.push(...sr.damageNumbers);
                acted = true;
                // 五气朝元: life steal from skill damage
                if (player.stealRate > 0) {
                    const totalSkillDmg = sr.damageNumbers
                        .filter(dn => dn.type === 'skill' && dn.value > 0)
                        .reduce((sum, dn) => sum + dn.value, 0);
                    if (totalSkillDmg > 0) {
                        const s = Math.floor(totalSkillDmg * player.stealRate);
                        if (s > 0) {
                            player.hp = Math.min(player.maxHp, player.hp + s);
                            damageNumbers.push({ type: 'passive', target: -1, value: s, isCrit: false, isDodge: false, label: '窃血' });
                        }
                    }
                }
            }
        }
        if (!acted) {
            const missChance = Math.max(0, (t.dodge || 0) - ((player.hit || 0) / 100));
            if (missChance > 0 && (0, utils_1.isDodged)(missChance)) {
                damageNumbers.push({ type: 'player_attack', target: t.id, value: 0, isCrit: false, isDodge: true });
            }
            else {
                const crit = (0, utils_1.isCritical)(player.critRate / 100);
                const effectiveDef = Math.floor(t.defense * (1 - (player.penetrate || 0)));
                const d = (0, utils_1.calculateDamage)(player.attack, effectiveDef, 1.0, crit, player.critDmg / 100);
                let rem = d.damage;
                // Vulnerability amplify (玄冰天诀 debuff)
                if (t.vulnerabilityPct > 0)
                    rem = Math.floor(rem * (1 + t.vulnerabilityPct));
                // Monster block: 50% damage reduction
                if (t.block > 0 && rem > 0 && (0, utils_1.rollChance)(t.block)) {
                    const blocked = Math.floor(rem * 0.5);
                    rem -= blocked;
                    damageNumbers.push({ type: 'shield', target: t.id, value: blocked, isCrit: false, isDodge: false, label: '格挡' });
                }
                if (t.shield > 0 && t.penetratePct <= 0) {
                    const sa = Math.min(t.shield, rem);
                    t.shield -= sa;
                    rem -= sa;
                    if (sa > 0)
                        damageNumbers.push({ type: 'shield', target: t.id, value: sa, isCrit: false, isDodge: false, label: '护盾' });
                }
                else if (t.shield > 0 && t.penetratePct > 0) {
                    const pen = Math.floor(rem * t.penetratePct);
                    const ab = Math.min(t.shield, rem - pen);
                    t.shield -= ab;
                    rem -= ab;
                }
                t.hp -= rem;
                damageNumbers.push({ type: 'player_attack', target: t.id, value: rem, isCrit: d.isCrit, isDodge: false });
                // Monster thorns: reflect damage back to player
                if (t.thorns > 0 && rem > 0) {
                    const reflectDmg = Math.max(1, Math.floor(rem * t.thorns));
                    player.hp -= reflectDmg;
                    damageNumbers.push({ type: 'passive', target: -1, value: reflectDmg, isCrit: false, isDodge: false, label: '反震' });
                }
                // Passive effects
                if (player.stealRate > 0 && rem > 0) {
                    const s = Math.floor(rem * player.stealRate);
                    player.hp = Math.min(player.maxHp, player.hp + s);
                    damageNumbers.push({ type: 'passive', target: -1, value: s, isCrit: false, isDodge: false, label: '窃血' });
                }
                if (player.swordTrigger > 0 && rem > 0 && (0, utils_1.rollChance)(player.swordTrigger)) {
                    const sw = Math.floor(player.attack * player.swordDmgPct);
                    t.hp -= sw;
                    damageNumbers.push({ type: 'passive', target: t.id, value: sw, isCrit: false, isDodge: false, label: '飞剑' });
                }
                if (t.shieldPct > 0 && rem > 0) {
                    const sg = Math.floor(t.maxHp * t.shieldPct);
                    t.shield += sg;
                    damageNumbers.push({ type: 'shield', target: t.id, value: sg, isCrit: false, isDodge: false, label: '护盾' });
                }
                if (t.heartDemonTrigger > 0 && rem > 0 && (0, utils_1.rollChance)(t.heartDemonTrigger)) {
                    const hd = Math.floor(t.attack * t.heartDemonDmg);
                    player.hp -= hd;
                    damageNumbers.push({ type: 'passive', target: -1, value: hd, isCrit: false, isDodge: false, label: '心魔' });
                    if (t.stealRate > 0)
                        t.hp = Math.min(t.maxHp, t.hp + Math.floor(hd * t.stealRate));
                }
                if (t.healSelfPct > 0 && !t.healBlocked && rem > 0) {
                    const th = Math.floor(player.attack * t.healSelfPct);
                    t.hp = Math.min(t.maxHp, t.hp + th);
                    damageNumbers.push({ type: 'passive', target: t.id, value: th, isCrit: false, isDodge: false, label: '自愈' });
                }
            }
        }
    }
    // Monster attacks
    for (const mon of monsters) {
        if (mon.hp <= 0)
            continue;
        mon.tickCounter++;
        const effectiveSpeed = mon.speed * (1 - mon.slowPct);
        const monsterInterval = Math.max(1, Math.round(player.speed / Math.max(0.1, effectiveSpeed)));
        if (mon.tickCounter < monsterInterval)
            continue;
        mon.tickCounter = 0;
        let skillUsed = false;
        for (const as of mon.activeSkills) {
            if (as.remainingCooldown <= 0) {
                if (useMonsterSkill(mon, as, player, damageNumbers)) {
                    as.remainingCooldown = as.cooldown;
                    skillUsed = true;
                    break;
                }
            }
        }
        if (skillUsed)
            continue;
        const rawDodge = (player.monsterBurnRemaining || 0) > 0
            ? Math.min(0.50, player.dodge / 100 + (player.burnDodgePct || 0))
            : player.dodge / 100;
        const dodgeChance = Math.max(0, rawDodge - (mon.hit || 0));
        if ((0, utils_1.isDodged)(dodgeChance)) {
            damageNumbers.push({ type: 'monster_attack', target: mon.id, value: 0, isCrit: false, isDodge: true });
            continue;
        }
        const mCrit = mon.critRate > 0 && (0, utils_1.isCritical)(mon.critRate);
        const effectivePlayerDef = Math.floor(player.defense * (1 - (mon.penetrate || 0)));
        const md = (0, utils_1.calculateDamage)(mon.attack, effectivePlayerDef, 1.0, mCrit, mon.critDmg);
        let actual = md.damage;
        // Player vulnerability amplify (from monster 玄冰天诀)
        if (player.monsterVulnPct && player.monsterVulnPct > 0)
            actual = Math.floor(actual * (1 + player.monsterVulnPct));
        // 格挡：50%概率减半伤害
        if (player.block > 0 && actual > 0 && (0, utils_1.rollChance)(player.block)) {
            const blocked = Math.floor(actual * 0.5);
            actual -= blocked;
            damageNumbers.push({ type: 'shield', target: -1, value: blocked, isCrit: false, isDodge: false, label: '格挡' });
        }
        // Shield absorption (with 破甲秘术 penetration for monsters)
        if (player.shield > 0 && actual > 0) {
            if (mon.penetratePct > 0) {
                const pen = Math.floor(actual * mon.penetratePct);
                const sa = Math.min(player.shield, actual - pen);
                player.shield -= sa;
                actual -= sa;
            }
            else {
                const sa = Math.min(player.shield, actual);
                player.shield -= sa;
                actual -= sa;
                if (sa > 0)
                    damageNumbers.push({ type: 'shield', target: -1, value: sa, isCrit: false, isDodge: false, label: '护盾' });
            }
        }
        if (player.dmgReduction > 0 && actual > 0)
            actual = Math.max(1, Math.floor(actual * (1 - player.dmgReduction)));
        player.hp -= actual;
        damageNumbers.push({ type: 'monster_attack', target: mon.id, value: actual, isCrit: md.isCrit, isDodge: false });
        // 反震：反弹部分伤害给攻击者
        if (player.thorns > 0 && actual > 0) {
            const reflectDmg = Math.max(1, Math.floor(actual * player.thorns));
            mon.hp -= reflectDmg;
            damageNumbers.push({ type: 'passive', target: mon.id, value: reflectDmg, isCrit: false, isDodge: false, label: '反震' });
        }
        // 金钟神笈: gain shield only when real HP is damaged (actual > 0 after shield absorption)
        if (player.shieldPct > 0 && actual > 0) {
            const sg = Math.floor(player.maxHp * player.shieldPct);
            if (sg > 0) {
                player.shield += sg;
                damageNumbers.push({ type: 'shield', target: -1, value: sg, isCrit: false, isDodge: false, label: '护盾' });
            }
        }
        // Player 太阴冥咒: counterattack when hit
        if (player.heartDemonTrigger > 0 && actual > 0 && (0, utils_1.rollChance)(player.heartDemonTrigger)) {
            const hd = Math.floor(player.attack * (player.heartDemonDmg || 0));
            if (hd > 0) {
                mon.hp -= hd;
                damageNumbers.push({ type: 'passive', target: mon.id, value: hd, isCrit: false, isDodge: false, label: '心魔' });
                if (player.stealRate > 0) {
                    player.hp = Math.min(player.maxHp, player.hp + Math.floor(hd * player.stealRate));
                }
            }
        }
        if (mon.stealRate > 0 && !mon.healBlocked && actual > 0) {
            const sr2 = player.stealReductionPct > 0 ? mon.stealRate * (1 - player.stealReductionPct) : mon.stealRate;
            const st = Math.floor(actual * sr2);
            mon.hp = Math.min(mon.maxHp, mon.hp + st);
            damageNumbers.push({ type: 'passive', target: mon.id, value: st, isCrit: false, isDodge: false, label: '吸血' });
        }
        if (mon.swordTrigger > 0 && actual > 0 && (0, utils_1.rollChance)(mon.swordTrigger)) {
            const sw = Math.floor(mon.attack * mon.swordDmgPct);
            player.hp -= sw;
            damageNumbers.push({ type: 'passive', target: -1, value: sw, isCrit: false, isDodge: false, label: '飞剑' });
        }
        if (actual > 0 && player.teamHealPct > 0) {
            const th = Math.floor(player.attack * player.teamHealPct);
            player.hp = Math.min(player.maxHp, player.hp + th);
            damageNumbers.push({ type: 'passive', target: -1, value: th, isCrit: false, isDodge: false, label: '仁心' });
        }
    }
    // Auto-rescue
    if (!player.autoRescueUsed && player.autoRescuePct > 0 && player.hp <= Math.floor(player.maxHp * 0.1)) {
        const healAmt = Math.floor(player.maxHp * player.autoRescuePct * (1 + (player.healAmplify || 0)));
        player.hp = Math.min(player.maxHp, player.hp + healAmt);
        player.autoRescueUsed = true;
        damageNumbers.push({ type: 'regen', target: -1, value: healAmt, isCrit: false, isDodge: false, label: '护心' });
    }
    if (player.hp <= 0) {
        // 涅槃丹: revive once on death
        if (!player.autoRescueFullUsed && player.autoRescueFullPct * (1 + (player.healAmplify || 0)) > 0) {
            player.hp = Math.floor(player.maxHp * player.autoRescueFullPct * (1 + (player.healAmplify || 0)));
            player.autoRescueFullUsed = true;
            damageNumbers.push({ type: 'regen', target: -1, value: player.hp, isCrit: false, isDodge: false, label: '涅槃' });
        }
        else {
            player.hp = 0;
            return { player, monsters, damageNumbers, finished: true, victory: false, skillCooldowns: skills.map(s => ({ index: s.index, remaining: s.remainingCooldown })) };
        }
    }
    const alive = monsters.filter(m => m.hp > 0);
    if (alive.length === 0) {
        return { player, monsters, damageNumbers, finished: true, victory: true, skillCooldowns: skills.map(s => ({ index: s.index, remaining: s.remainingCooldown })) };
    }
    return { player, monsters, damageNumbers, finished: false, victory: false, skillCooldowns: skills.map(s => ({ index: s.index, remaining: s.remainingCooldown })) };
}
//# sourceMappingURL=BattleShared.js.map