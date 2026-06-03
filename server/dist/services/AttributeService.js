"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.attributeService = exports.AttributeService = void 0;
const models_1 = require("../models");
const game_1 = require("../types/game");
const TitleService_1 = require("./TitleService");
class AttributeService {
    /**
     * Initialize base attributes for a new character
     */
    async initAttributes(characterId, gender = 'male') {
        const base = gender === 'female'
            ? {
                hp: 90, attack: 18, skill: 18, defense: 8,
                critRate: 6, critDmg: 150, dodge: 6, speed: 1.1,
                hit: 4, fortune: 6,
                lifeSteal: 1, controlImmune: 1, block: 0, thorns: 0,
                penetrate: 1, healAmplify: 0,
            }
            : {
                hp: 120, attack: 22, skill: 13, defense: 12,
                critRate: 4, critDmg: 150, dodge: 4, speed: 1.0,
                hit: 6, fortune: 3,
                lifeSteal: 0.5, controlImmune: 0, block: 2, thorns: 0,
                penetrate: 0, healAmplify: 0,
            };
        const attrs = new models_1.Attribute({ characterId, base });
        await attrs.save();
        return attrs;
    }
    /**
     * Update base attributes after realm breakthrough
     */
    async addBreakthroughBonus(characterId, isMajorBreakthrough) {
        const attrs = await models_1.Attribute.findOne({ characterId });
        if (!attrs)
            return;
        // Small realm breakthrough
        attrs.base.hp += 25;
        attrs.base.attack += 4;
        attrs.base.skill += 3;
        attrs.base.defense += 3;
        attrs.base.critRate += 0.3;
        attrs.base.critDmg += 2;
        attrs.base.dodge += 0.2;
        attrs.base.speed += 0.02;
        attrs.base.hit = (attrs.base.hit || 0) + 0.3;
        attrs.base.fortune = (attrs.base.fortune || 0) + 0.2;
        attrs.base.lifeSteal = (attrs.base.lifeSteal || 0) + 0.1;
        attrs.base.controlImmune = (attrs.base.controlImmune || 0) + 0.1;
        attrs.base.block = (attrs.base.block || 0) + 0.1;
        attrs.base.thorns = (attrs.base.thorns || 0) + 0.05;
        attrs.base.penetrate = (attrs.base.penetrate || 0) + 0.1;
        attrs.base.healAmplify = (attrs.base.healAmplify || 0) + 0.05;
        // Extra bonus for major breakthrough (new realm)
        if (isMajorBreakthrough) {
            attrs.base.hp += 60;
            attrs.base.attack += 10;
            attrs.base.skill += 8;
            attrs.base.defense += 6;
            attrs.base.critRate += 1;
            attrs.base.critDmg += 5;
            attrs.base.dodge += 0.5;
            attrs.base.speed += 0.05;
            attrs.base.hit = (attrs.base.hit || 0) + 1.0;
            attrs.base.fortune = (attrs.base.fortune || 0) + 0.5;
            attrs.base.lifeSteal = (attrs.base.lifeSteal || 0) + 0.5;
            attrs.base.controlImmune = (attrs.base.controlImmune || 0) + 0.3;
            attrs.base.block = (attrs.base.block || 0) + 0.5;
            attrs.base.thorns = (attrs.base.thorns || 0) + 0.2;
            attrs.base.penetrate = (attrs.base.penetrate || 0) + 0.5;
            attrs.base.healAmplify = (attrs.base.healAmplify || 0) + 0.2;
        }
        await attrs.save();
        return attrs;
    }
    /**
     * Calculate effective attributes with all bonuses applied
     */
    async getEffectiveAttributes(characterId) {
        const attrs = await models_1.Attribute.findOne({ characterId });
        if (!attrs) {
            throw new Error('Attributes not found');
        }
        const b = attrs.base;
        const e = attrs.equipment;
        const s = attrs.setBonus;
        const sp = attrs.skillPercent;
        const pb = attrs.pillBuff;
        // Calculate flat values
        const flatHp = b.hp + e.hp + s.hp;
        const flatAttack = b.attack + e.attack + s.attack;
        const flatSkill = b.skill + e.skill + s.skill;
        const flatDefense = b.defense + e.defense + s.defense;
        const flatCritRate = b.critRate + e.critRate + s.critRate;
        const flatCritDmg = b.critDmg + e.critDmg + s.critDmg;
        const flatDodge = b.dodge + e.dodge + s.dodge;
        const flatSpeed = b.speed + e.speed + s.speed;
        const flatLifeSteal = (b.lifeSteal || 0) + (e.lifeSteal || 0) + (s.lifeSteal || 0);
        const flatControlImmune = (b.controlImmune || 0) + (e.controlImmune || 0) + (s.controlImmune || 0);
        const flatBlock = (b.block || 0) + (e.block || 0) + (s.block || 0);
        const flatThorns = (b.thorns || 0) + (e.thorns || 0) + (s.thorns || 0);
        const flatPenetrate = (b.penetrate || 0) + (e.penetrate || 0) + (s.penetrate || 0);
        const flatHealAmplify = (b.healAmplify || 0) + (e.healAmplify || 0) + (s.healAmplify || 0);
        const flatHit = (b.hit || 0) + (e.hit || 0) + (s.hit || 0);
        const flatFortune = (b.fortune || 0) + (e.fortune || 0) + (s.fortune || 0);
        // Apply percentage bonuses (not applied to speed or critDmg per design)
        const totalHpPct = 1 + sp.hp / 100 + sp.all / 100;
        const totalAttackPct = 1 + sp.attack / 100 + sp.all / 100 + (pb.attackBoost || 0);
        const totalSkillPct = 1 + sp.skill / 100 + sp.all / 100 + (pb.skillBoost || 0);
        const totalDefensePct = 1 + sp.defense / 100 + sp.all / 100 + (pb.defenseBoost || 0);
        const totalLifeStealPct = 1 + sp.lifeSteal / 100 + sp.all / 100;
        const totalControlImmunePct = 1 + sp.controlImmune / 100 + sp.all / 100;
        const totalBlockPct = 1 + sp.block / 100 + sp.all / 100;
        const totalThornsPct = 1 + sp.thorns / 100 + sp.all / 100;
        const totalPenetratePct = 1 + sp.penetrate / 100 + sp.all / 100;
        const totalHealAmplifyPct = 1 + sp.healAmplify / 100 + sp.all / 100;
        const totalHitPct = 1 + sp.hit / 100 + sp.all / 100;
        const totalFortunePct = 1 + sp.fortune / 100 + sp.all / 100;
        // Apply active title effects (multiplicative with existing bonuses)
        const titleEffects = await TitleService_1.titleService.getActiveTitleEffects(characterId);
        let titleHpPct = 0, titleAttackPct = 0, titleSkillPct = 0, titleDefPct = 0;
        let titleCritRatePct = 0, titleCritDmgPct = 0, titleDodgePct = 0, titleAllPct = 0;
        let titleLifeStealPct = 0, titleControlImmunePct = 0;
        let titleBlockPct = 0, titleThornsPct = 0, titlePenetratePct = 0, titleHealAmplifyPct = 0;
        let titleHitPct = 0, titleFortunePct = 0;
        for (const effect of titleEffects) {
            if (!effect.isPercent)
                continue;
            const val = effect.value / 100;
            switch (effect.stat) {
                case 'hp':
                    titleHpPct += val;
                    break;
                case 'attack':
                    titleAttackPct += val;
                    break;
                case 'skill':
                    titleSkillPct += val;
                    break;
                case 'defense':
                    titleDefPct += val;
                    break;
                case 'critRate':
                    titleCritRatePct += val;
                    break;
                case 'critDmg':
                    titleCritDmgPct += val;
                    break;
                case 'dodge':
                    titleDodgePct += val;
                    break;
                case 'lifeSteal':
                    titleLifeStealPct += val;
                    break;
                case 'controlImmune':
                    titleControlImmunePct += val;
                    break;
                case 'block':
                    titleBlockPct += val;
                    break;
                case 'thorns':
                    titleThornsPct += val;
                    break;
                case 'penetrate':
                    titlePenetratePct += val;
                    break;
                case 'healAmplify':
                    titleHealAmplifyPct += val;
                    break;
                case 'hit':
                    titleHitPct += val;
                    break;
                case 'fortune':
                    titleFortunePct += val;
                    break;
                case 'all':
                    titleAllPct += val;
                    break;
            }
        }
        const pillAllBoost = pb.allStatsBoostPct || 0;
        const finalHpPct = totalHpPct * (1 + titleHpPct + titleAllPct + pillAllBoost);
        const finalAttackPct = totalAttackPct * (1 + titleAttackPct + titleAllPct + pillAllBoost);
        const finalSkillPct = totalSkillPct * (1 + titleSkillPct + titleAllPct + pillAllBoost);
        const finalDefensePct = totalDefensePct * (1 + titleDefPct + titleAllPct + pillAllBoost);
        // Cap crit rate and dodge at 80%
        const cappedCritRate = Math.min(80, flatCritRate * (1 + sp.critRate / 100 + titleCritRatePct + titleAllPct + pillAllBoost));
        const cappedDodge = Math.min(80, flatDodge * (1 + titleDodgePct + titleAllPct + pillAllBoost));
        // Cap lifeSteal at 80%, controlImmune at 100%
        const cappedLifeSteal = Math.min(80, flatLifeSteal * totalLifeStealPct * (1 + titleLifeStealPct + titleAllPct + pillAllBoost));
        const cappedControlImmune = Math.min(100, flatControlImmune * totalControlImmunePct * (1 + titleControlImmunePct + titleAllPct + pillAllBoost));
        // Cap block at 80%, thorns at 50%, penetrate at 80%, healAmplify at 100%
        const cappedBlock = Math.min(80, flatBlock * totalBlockPct * (1 + titleBlockPct + titleAllPct + pillAllBoost));
        const cappedThorns = Math.min(50, flatThorns * totalThornsPct * (1 + titleThornsPct + titleAllPct + pillAllBoost));
        const cappedPenetrate = Math.min(80, flatPenetrate * totalPenetratePct * (1 + titlePenetratePct + titleAllPct + pillAllBoost));
        const cappedHealAmplify = Math.min(100, flatHealAmplify * totalHealAmplifyPct * (1 + titleHealAmplifyPct + titleAllPct + pillAllBoost));
        // Round to avoid floating-point precision issues (e.g. 6.4999999999999964)
        const round1 = (v) => Math.round(v * 10) / 10;
        const round2 = (v) => Math.round(v * 100) / 100;
        return {
            maxHp: Math.floor(flatHp * finalHpPct),
            attack: Math.floor(flatAttack * finalAttackPct),
            skill: Math.floor(flatSkill * finalSkillPct),
            defense: Math.floor(flatDefense * finalDefensePct),
            critRate: round1(cappedCritRate),
            critDmg: round1(flatCritDmg * (1 + sp.critDmg / 100 + titleCritDmgPct + titleAllPct + pillAllBoost)),
            dodge: round1(cappedDodge),
            speed: round2(flatSpeed * (1 + titleAllPct + pillAllBoost)), // Title all affects speed, other title effects via speed stat
            hit: round1(flatHit * totalHitPct * (1 + titleHitPct + titleAllPct + pillAllBoost)),
            fortune: round1(flatFortune * totalFortunePct * (1 + titleFortunePct + titleAllPct + pillAllBoost)),
            lifeSteal: round1(cappedLifeSteal),
            controlImmune: round1(cappedControlImmune),
            block: round1(cappedBlock),
            thorns: round1(cappedThorns),
            penetrate: round1(cappedPenetrate),
            healAmplify: round1(cappedHealAmplify),
        };
    }
    /**
     * Recalculate and save equipment bonuses
     */
    async recalcEquipmentBonuses(characterId) {
        const attrs = await models_1.Attribute.findOne({ characterId });
        if (!attrs)
            return;
        // Reset equipment bonuses
        attrs.equipment = { hp: 0, attack: 0, skill: 0, defense: 0, critRate: 0, critDmg: 0, dodge: 0, speed: 0, hit: 0, fortune: 0, lifeSteal: 0, controlImmune: 0, block: 0, thorns: 0, penetrate: 0, healAmplify: 0 };
        attrs.setBonus = { hp: 0, attack: 0, skill: 0, defense: 0, critRate: 0, critDmg: 0, dodge: 0, speed: 0, hit: 0, fortune: 0, lifeSteal: 0, controlImmune: 0, block: 0, thorns: 0, penetrate: 0, healAmplify: 0 };
        // Reset all% from set bonuses (recalculated below); other skillPercent fields are managed by recalcSkillBonuses
        attrs.skillPercent.all = 0;
        // Get equipped items
        const equippedItems = await models_1.Equipment.find({ characterId, isEquipped: true });
        // Track equipped counts per setName for set bonuses
        const setCounts = {};
        for (const item of equippedItems) {
            // Apply enhance multiplier
            const enhanceMultiplier = 1 + (item.enhanceLevel || 0) * 0.10;
            // Base equipment stats
            if (item.baseAttr.hp)
                attrs.equipment.hp += Math.floor(item.baseAttr.hp * enhanceMultiplier);
            if (item.baseAttr.attack)
                attrs.equipment.attack += Math.floor(item.baseAttr.attack * enhanceMultiplier);
            if (item.baseAttr.skill)
                attrs.equipment.skill += Math.floor(item.baseAttr.skill * enhanceMultiplier);
            if (item.baseAttr.defense)
                attrs.equipment.defense += Math.floor(item.baseAttr.defense * enhanceMultiplier);
            if (item.baseAttr.dodge)
                attrs.equipment.dodge += Math.floor((item.baseAttr.dodge * 100) * enhanceMultiplier) / 100; // Keep as percentage points
            // Affixes (not enhanced)
            for (const affix of item.affixes) {
                this.addAffixToStats(attrs.equipment, affix.type, affix.value);
            }
            // 附魔属性（独立字段，不受强化加成）
            if (item.enchant) {
                this.addAffixToStats(attrs.equipment, item.enchant.type, item.enchant.value);
            }
            // Handle enchant allStats → apply to skillPercent.all for %-based calculation
            if (attrs.equipment.allStats) {
                attrs.skillPercent.all = (attrs.skillPercent.all || 0) + attrs.equipment.allStats;
                attrs.equipment.allStats = 0;
            }
            // Count set pieces
            setCounts[item.setName] = (setCounts[item.setName] || 0) + 1;
        }
        // Apply set bonuses (cumulative: 2p → 2p bonus, 4p → 2p+4p, 6p → 2p+4p+6p)
        const allSetBonuses = {};
        for (const [setName, count] of Object.entries(setCounts)) {
            const setConfig = game_1.EQUIPMENT_SETS[setName];
            if (!setConfig)
                continue;
            if (count >= 2)
                this.mergeBonuses(allSetBonuses, setConfig.setBonus[2]);
            if (count >= 4)
                this.mergeBonuses(allSetBonuses, setConfig.setBonus[4]);
            if (count >= 6)
                this.mergeBonuses(allSetBonuses, setConfig.setBonus[6]);
            if (count >= 8)
                this.mergeBonuses(allSetBonuses, setConfig.setBonus[8]);
        }
        // Apply merged bonuses
        attrs.setBonus.hp = (allSetBonuses.hp || 0);
        attrs.setBonus.attack = (allSetBonuses.attack || 0);
        attrs.setBonus.skill = (allSetBonuses.skill || 0);
        attrs.setBonus.defense = (allSetBonuses.defense || 0);
        attrs.setBonus.critRate = (allSetBonuses.critRate || 0);
        attrs.setBonus.critDmg = (allSetBonuses.critDmg || 0);
        attrs.setBonus.dodge = (allSetBonuses.dodge || 0);
        attrs.setBonus.speed = (allSetBonuses.speed || 0);
        attrs.setBonus.hit = (allSetBonuses.hit || 0);
        attrs.setBonus.fortune = (allSetBonuses.fortune || 0);
        attrs.setBonus.lifeSteal = (allSetBonuses.lifeSteal || 0);
        attrs.setBonus.controlImmune = (allSetBonuses.controlImmune || 0);
        attrs.setBonus.block = (allSetBonuses.block || 0);
        attrs.setBonus.thorns = (allSetBonuses.thorns || 0);
        attrs.setBonus.penetrate = (allSetBonuses.penetrate || 0);
        attrs.setBonus.healAmplify = (allSetBonuses.healAmplify || 0);
        // Handle "all" stat bonus (e.g., Chaos 7-piece: all +5%)
        // This goes into skillPercent.all for percentage-based calculation
        if (allSetBonuses.all) {
            attrs.skillPercent.all = (attrs.skillPercent.all || 0) + allSetBonuses.all;
        }
        await attrs.save();
        // Sync character maxHp with computed effective value
        const effective = await this.getEffectiveAttributes(characterId);
        const char = await models_1.Character.findById(characterId);
        if (char) {
            char.maxHp = effective.maxHp;
            char.currentHp = Math.min(char.currentHp, char.maxHp);
            await char.save();
        }
        // Sync total power
        await this.syncPower(characterId);
        return attrs;
    }
    mergeBonuses(target, bonus) {
        for (const [key, value] of Object.entries(bonus)) {
            target[key] = (target[key] || 0) + value;
        }
    }
    addAffixToStats(target, type, value) {
        if (!type)
            return;
        // Handle enchant affixes (stored as "enchant_xxx")
        const rawType = type.replace(/^enchant_/, '');
        switch (rawType) {
            case 'hp':
                target.hp += value;
                break;
            case 'attack':
                target.attack += value;
                break;
            case 'skill':
                target.skill += value;
                break;
            case 'defense':
                target.defense += value;
                break;
            case 'critRate':
                target.critRate += value;
                break;
            case 'critDmg':
                target.critDmg += value;
                break;
            case 'dodge':
                target.dodge += value;
                break;
            case 'speed':
                target.speed += value / 100;
                break;
            case 'hit':
                target.hit += value;
                break;
            case 'fortune':
                target.fortune += value;
                break;
            case 'lifeSteal':
                target.lifeSteal += value;
                break;
            case 'controlImmune':
                target.controlImmune += value;
                break;
            case 'block':
                target.block += value;
                break;
            case 'thorns':
                target.thorns += value;
                break;
            case 'penetrate':
                target.penetrate += value;
                break;
            case 'healAmplify':
                target.healAmplify += value;
                break;
            case 'allStats': // allStats handled as flat bonus via skillPercent
                target.allStats = (target.allStats || 0) + value;
                break;
            // Legacy Chinese affix names (for old equipment)
            case '命中':
                target.hit += value;
                break;
            case '福缘':
                target.fortune += value;
                break;
            case '气血上限':
            case '气血':
                target.hp += value;
                break;
            case '普攻伤害':
                target.attack += value;
                break;
            case '技能伤害':
                target.skill += value;
                break;
            case '防御':
                target.defense += value;
                break;
            case '暴击率':
                target.critRate += value;
                break;
            case '暴击伤害':
                target.critDmg += value;
                break;
            case '闪避':
                target.dodge += value;
                break;
            case '攻速':
            case '攻击速度':
                target.speed += value / 100;
                break;
            case '生命偷取':
                target.lifeSteal += value;
                break;
            case '免疫控制':
                target.controlImmune += value;
                break;
            case '格挡':
                target.block += value;
                break;
            case '反震':
                target.thorns += value;
                break;
            case '穿透':
                target.penetrate += value;
                break;
            case '治疗加深':
                target.healAmplify += value;
                break;
        }
    }
    /**
     * Recalculate and save passive skill percentage bonuses
     */
    async recalcSkillBonuses(characterId) {
        const attrs = await models_1.Attribute.findOne({ characterId });
        if (!attrs)
            return;
        // Reset skill percent bonuses
        attrs.skillPercent = {
            hp: 0, attack: 0, skill: 0, defense: 0,
            critRate: 0, critDmg: 0, dodge: 0, speed: 0,
            hit: 0, fortune: 0,
            lifeSteal: 0, controlImmune: 0, all: 0,
            block: 0, thorns: 0, penetrate: 0, healAmplify: 0,
        };
        // Get character's equipped skills
        const character = await models_1.Character.findById(characterId);
        if (!character || !character.equippedSkills.length) {
            await attrs.save();
            return;
        }
        const skills = await models_1.Skill.find({ _id: { $in: character.equippedSkills } });
        for (const skill of skills) {
            const passiveConfig = game_1.PASSIVE_SKILLS[skill.skillName];
            if (!passiveConfig)
                continue;
            const effect = passiveConfig.effectByRarity[skill.rarity];
            if (!effect)
                continue;
            // Map passive effects to skillPercent
            if ('dmgReduction' in effect) {
                attrs.skillPercent.defense += effect.dmgReduction * 100;
            }
            if ('attackPct' in effect) {
                attrs.skillPercent.attack += effect.attackPct * 100;
            }
            if ('skillPct' in effect) {
                attrs.skillPercent.skill += effect.skillPct * 100;
            }
            if ('hpPct' in effect) {
                attrs.skillPercent.hp += effect.hpPct * 100;
            }
        }
        // Apply skill tree combat bonuses (progressive per-level)
        const combatLevel = Math.min(character.skillTree?.get('combat') || 0, 12);
        if (combatLevel > 0) {
            const nodes = game_1.SKILL_TREE_EFFECTS.combat;
            for (let i = 0; i < combatLevel; i++) {
                const node = nodes[i];
                if (!node)
                    break;
                attrs.skillPercent.attack += node.attack || 0;
                attrs.skillPercent.skill += node.skill || 0;
                attrs.skillPercent.critRate = (attrs.skillPercent.critRate || 0) + (node.critRate || 0);
            }
        }
        await attrs.save();
        // Sync character maxHp with computed effective value
        const effective = await this.getEffectiveAttributes(characterId);
        const char = await models_1.Character.findById(characterId);
        if (char) {
            char.maxHp = effective.maxHp;
            char.currentHp = Math.min(char.currentHp, char.maxHp);
            await char.save();
        }
        // Sync total power
        await this.syncPower(characterId);
        return attrs;
    }
    /**
     * Compute total battle power from effective attributes
     */
    computePower(attrs) {
        return Math.floor(attrs.maxHp * 0.5 +
            attrs.attack * 5 +
            attrs.skill * 5 +
            attrs.defense * 5 +
            attrs.critRate * 10 +
            attrs.critDmg * 0.5 +
            attrs.dodge * 10 +
            attrs.speed * 100 +
            attrs.hit * 8 +
            attrs.fortune * 8 +
            attrs.lifeSteal * 10 +
            attrs.controlImmune * 20 +
            attrs.block * 10 +
            attrs.thorns * 15 +
            attrs.penetrate * 10 +
            attrs.healAmplify * 15);
    }
    /**
     * Get and sync total power to Character model
     */
    async syncPower(characterId) {
        const attrs = await this.getEffectiveAttributes(characterId);
        const power = this.computePower(attrs);
        const char = await models_1.Character.findById(characterId);
        if (char && char.totalPower !== power) {
            char.totalPower = power;
            await char.save();
        }
        return power;
    }
    /**
     * Get passive skill battle effects for a character
     */
    async getPassiveEffects(characterId) {
        const character = await models_1.Character.findById(characterId);
        if (!character || !character.equippedSkills?.length)
            return [];
        const skills = await models_1.Skill.find({ _id: { $in: character.equippedSkills } });
        const effects = [];
        for (const skill of skills) {
            const passiveConfig = game_1.PASSIVE_SKILLS[skill.skillName];
            if (!passiveConfig)
                continue;
            const effect = passiveConfig.effectByRarity[skill.rarity];
            if (!effect)
                continue;
            effects.push({
                name: skill.skillName,
                rarity: skill.rarity,
                effect: effect,
            });
        }
        return effects;
    }
    /**
     * Get set bonus info for display - returns which sets are active and their bonuses
     */
    async getSetBonusInfo(characterId) {
        const equippedItems = await models_1.Equipment.find({ characterId, isEquipped: true });
        const setCounts = {};
        for (const item of equippedItems) {
            setCounts[item.setName] = (setCounts[item.setName] || 0) + 1;
        }
        const result = [];
        for (const [setName, count] of Object.entries(setCounts)) {
            const setConfig = game_1.EQUIPMENT_SETS[setName];
            if (!setConfig)
                continue;
            const bonuses = {};
            for (const tier of [2, 4, 6, 8]) {
                if (setConfig.setBonus[tier]) {
                    bonuses[String(tier)] = {
                        desc: this.formatSetBonusDesc(setConfig.setBonus[tier]),
                        unlocked: count >= tier,
                    };
                }
            }
            result.push({ setName, count, bonuses });
        }
        return result;
    }
    formatSetBonusDesc(bonus) {
        const map = {
            hp: '气血上限', attack: '普攻伤害', skill: '技能伤害',
            defense: '防御', critRate: '暴击率', critDmg: '暴击伤害',
            dodge: '闪避', speed: '攻击速度', all: '全属性',
            hit: '命中', fortune: '福缘',
            lifeSteal: '生命偷取', controlImmune: '免疫控制',
            block: '格挡', thorns: '反震', penetrate: '穿透', healAmplify: '治疗加深',
        };
        return Object.entries(bonus)
            .map(([k, v]) => {
            const label = map[k] || k;
            if (k === 'critRate' || k === 'critDmg' || k === 'dodge' || k === 'hit' || k === 'fortune' || k === 'lifeSteal' || k === 'controlImmune' || k === 'block' || k === 'thorns' || k === 'penetrate' || k === 'healAmplify')
                return `${label}+${v}%`;
            if (k === 'speed')
                return `${label}+${v}`;
            if (k === 'all')
                return `全属性+${v}%`;
            return `${label}+${v}`;
        })
            .join('，');
    }
}
exports.AttributeService = AttributeService;
exports.attributeService = new AttributeService();
//# sourceMappingURL=AttributeService.js.map