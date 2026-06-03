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
            healEnemyPct: 0, healSelfPct: 0, healBlocked: false, tickCounter: 0,
            hpCostPct: 0, atkSpeedPct: 0,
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
        shield: 0,
        buffs: [],
        dmgReduction: 0,
        stealRate: 0,
        regenPct: 0,
        extraExpPct: 0,
        shieldPct: 0,
        attackBoost: 0,
        skillBoost: 0,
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
        hpCostPct: 0,
        atkSpeedPct: 0,
        extraExpBonus: 0,
        onlineBonusPct: 0,
        stealReductionPct: 0,
        teamHealPct: 0,
    };
    const pvpOnlyPassives = ['吸星大法', '御火秘典', '五色神诀'];
    for (const pe of passiveEffects) {
        if (!isPvp && pvpOnlyPassives.includes(pe.name))
            continue;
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
                break;
            case '崔金断玉':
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
                break;
            case '普渡众仙':
                break;
            case '五色神诀':
                state.stealReductionPct = pe.effect.reductionPct;
                break;
            case '仁心真经':
                state.teamHealPct = pe.effect.teamHealPct || 0;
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
    if (skill.name === '玄雷天诀') {
        for (let i = 0; i < rarityData.hits; i++) {
            const dmg = (0, utils_1.calculateDamage)(player.skill, target.defense, rarityData.multiplier, crit, player.critDmg / 100);
            target.hp -= dmg.damage;
            damageNumbers.push({
                type: 'skill', target: target.id, value: dmg.damage, isCrit: dmg.isCrit, isDodge: false,
                label: `雷霆${i + 1}`,
            });
        }
    }
    else if (skill.name === '焚焱天诀') {
        // Hit ALL alive monsters (AOE)
        for (const m of aliveMonsters) {
            const dmg = (0, utils_1.calculateDamage)(player.skill, m.defense, rarityData.multiplier, crit, player.critDmg / 100);
            m.hp -= dmg.damage;
            damageNumbers.push({
                type: 'skill', target: m.id, value: dmg.damage, isCrit: dmg.isCrit, isDodge: false,
                label: '焚焱',
            });
        }
        // Heal block on ALL monsters
        for (const m of monsters) {
            m.healBlocked = true;
        }
        damageNumbers.push({
            type: 'burn', target: -1, value: 0, isCrit: false, isDodge: false,
            label: '禁疗!',
        });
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
            const dmg = (0, utils_1.calculateDamage)(monster.skill, player.defense, rarityData.multiplier, mCrit, monster.critDmg);
            let actual = dmg.damage;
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
        const dmg = (0, utils_1.calculateDamage)(monster.skill, player.defense, rarityData.multiplier, mCrit, monster.critDmg);
        let actual = dmg.damage;
        if (player.dmgReduction > 0 && actual > 0)
            actual = Math.max(1, Math.floor(actual * (1 - player.dmgReduction)));
        player.hp -= actual;
        damageNumbers.push({ type: 'monster_attack', target: monster.id, value: actual, isCrit: dmg.isCrit, isDodge: false, label: '焚焱' });
        player.healBlocked = true;
        if (rarityData.burnDps && rarityData.burnDuration) {
            player.monsterBurnDps = rarityData.burnDps;
            player.monsterBurnRemaining = rarityData.burnDuration;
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
    return true;
}
function processTick(player, monsters, skills, skillIndex) {
    const damageNumbers = [];
    const aliveMonsters = monsters.filter(m => m.hp > 0);
    if (aliveMonsters.length === 0) {
        return { player, monsters, damageNumbers, finished: true, victory: true, skillCooldowns: [] };
    }
    if (player.hp <= 0) {
        return { player, monsters, damageNumbers, finished: true, victory: false, skillCooldowns: [] };
    }
    // ---- Time-based per-second effects ----
    // Calculate real elapsed time since last server tick
    const now = Date.now();
    if (!player.lastTickAt) {
        player.lastTickAt = now - Math.max(200, 800 / player.speed);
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
        }
    }
    // Monster regen (time-based)
    for (const mon of monsters) {
        if (mon.hp <= 0)
            continue;
        if (mon.regenPct > 0 && !mon.healBlocked) {
            const healAmt = Math.floor(mon.maxHp * mon.regenPct * deltaSec);
            if (healAmt > 0) {
                mon.hp = Math.min(mon.maxHp, mon.hp + healAmt);
                damageNumbers.push({ type: 'regen', target: mon.id, value: healAmt, isCrit: false, isDodge: false, label: '回春' });
            }
        }
    }
    // Player regen (time-based)
    if (player.regenPct > 0 && !player.healBlocked) {
        const regenAmt = Math.floor(player.maxHp * player.regenPct * deltaSec);
        if (regenAmt > 0) {
            player.hp = Math.min(player.maxHp, player.hp + regenAmt);
            damageNumbers.push({ type: 'regen', target: -1, value: regenAmt, isCrit: false, isDodge: false, label: '恢复' });
        }
    }
    // 化血魔功 (time-based)
    if (player.hpCostPct > 0 && player.hp > 0) {
        const hc = Math.max(1, Math.min(Math.floor(player.maxHp * player.hpCostPct * deltaSec), Math.floor(player.maxHp * 0.10 * deltaSec)));
        player.hp = Math.max(0, player.hp - hc);
        damageNumbers.push({ type: 'passive', target: -1, value: hc, isCrit: false, isDodge: false, label: '化血' });
    }
    // Monster 化血魔功 (time-based)
    for (const mon of monsters) {
        if (mon.hp <= 0)
            continue;
        if (mon.hpCostPct > 0 && mon.hp > 0 && !mon.healBlocked) {
            const hc = Math.max(1, Math.min(Math.floor(mon.maxHp * mon.hpCostPct * deltaSec), Math.floor(mon.maxHp * 0.10 * deltaSec)));
            mon.hp = Math.max(0, mon.hp - hc);
            damageNumbers.push({ type: 'passive', target: mon.id, value: hc, isCrit: false, isDodge: false, label: '化血' });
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
            }
        }
        if (!acted) {
            if (t.dodge > 0 && (0, utils_1.isDodged)(t.dodge)) {
                damageNumbers.push({ type: 'player_attack', target: t.id, value: 0, isCrit: false, isDodge: true });
            }
            else {
                const crit = (0, utils_1.isCritical)(player.critRate / 100);
                const d = (0, utils_1.calculateDamage)(player.attack, t.defense, 1.0, crit, player.critDmg / 100);
                let rem = d.damage;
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
                if (t.shieldPct > 0) {
                    const sg = Math.floor(t.maxHp * t.shieldPct);
                    t.shield += sg;
                    damageNumbers.push({ type: 'shield', target: t.id, value: sg, isCrit: false, isDodge: false, label: '护盾' });
                }
                if (t.heartDemonTrigger > 0 && rem > 0 && (0, utils_1.rollChance)(t.heartDemonTrigger)) {
                    const hd = Math.floor(player.attack * t.heartDemonDmg);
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
        const monsterInterval = Math.max(1, Math.round(player.speed / Math.max(0.1, mon.speed)));
        if (mon.tickCounter < monsterInterval)
            continue;
        mon.tickCounter = 0;
        for (const as of mon.activeSkills) {
            if (as.remainingCooldown > 0)
                as.remainingCooldown--;
        }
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
        const dodgeChance = player.monsterBurnRemaining > 0
            ? Math.min(0.50, player.dodge / 100 + (player.burnDodgePct || 0))
            : player.dodge / 100;
        if ((0, utils_1.isDodged)(dodgeChance)) {
            damageNumbers.push({ type: 'monster_attack', target: mon.id, value: 0, isCrit: false, isDodge: true });
            continue;
        }
        const mCrit = mon.critRate > 0 && (0, utils_1.isCritical)(mon.critRate);
        const md = (0, utils_1.calculateDamage)(mon.attack, player.defense, 1.0, mCrit, mon.critDmg);
        let actual = md.damage;
        if (player.shield > 0) {
            const sa = Math.min(player.shield, actual);
            player.shield -= sa;
            actual -= sa;
            if (sa > 0)
                damageNumbers.push({ type: 'shield', target: -1, value: sa, isCrit: false, isDodge: false, label: '护盾' });
        }
        if (player.dmgReduction > 0 && actual > 0)
            actual = Math.max(1, Math.floor(actual * (1 - player.dmgReduction)));
        player.hp -= actual;
        damageNumbers.push({ type: 'monster_attack', target: mon.id, value: actual, isCrit: md.isCrit, isDodge: false });
        // 金钟神笈: gain shield only when real HP is damaged (actual > 0 after shield absorption)
        if (player.shieldPct > 0 && actual > 0) {
            const sg = Math.floor(player.maxHp * player.shieldPct);
            if (sg > 0) {
                player.shield += sg;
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
    if (!player.autoRescueUsed && player.autoRescuePct > 0 && player.hp > 0 && player.hp <= Math.floor(player.maxHp * 0.1)) {
        const healAmt = Math.floor(player.maxHp * player.autoRescuePct);
        player.hp = Math.min(player.maxHp, player.hp + healAmt);
        player.autoRescueUsed = true;
        damageNumbers.push({ type: 'regen', target: -1, value: healAmt, isCrit: false, isDodge: false, label: '护心' });
    }
    if (player.hp <= 0) {
        player.hp = 0;
        return { player, monsters, damageNumbers, finished: true, victory: false, skillCooldowns: skills.map(s => ({ index: s.index, remaining: s.remainingCooldown })) };
    }
    const alive = monsters.filter(m => m.hp > 0);
    if (alive.length === 0) {
        return { player, monsters, damageNumbers, finished: true, victory: true, skillCooldowns: skills.map(s => ({ index: s.index, remaining: s.remainingCooldown })) };
    }
    return { player, monsters, damageNumbers, finished: false, victory: false, skillCooldowns: skills.map(s => ({ index: s.index, remaining: s.remainingCooldown })) };
}
