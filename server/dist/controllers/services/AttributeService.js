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
    async initAttributes(characterId) {
        const attrs = new models_1.Attribute({
            characterId,
            base: {
                hp: 100,
                attack: 20,
                skill: 15,
                defense: 10,
                critRate: 5,
                critDmg: 150,
                dodge: 5,
                speed: 1.0,
            },
        });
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
        attrs.base.hp += 5;
        attrs.base.attack += 1;
        attrs.base.skill += 1;
        attrs.base.defense += 1;
        attrs.base.critRate += 0.1;
        attrs.base.critDmg += 1;
        attrs.base.dodge += 0.1;
        attrs.base.speed += 0.01;
        // Extra bonus for major breakthrough (new realm)
        if (isMajorBreakthrough) {
            attrs.base.hp += 20;
            attrs.base.attack += 5;
            attrs.base.skill += 5;
            attrs.base.defense += 3;
            attrs.base.critRate += 0.5;
            attrs.base.critDmg += 5;
            attrs.base.dodge += 0.5;
            attrs.base.speed += 0.05;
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
        // Apply percentage bonuses (not applied to speed or critDmg per design)
        const totalHpPct = 1 + sp.hp / 100 + sp.all / 100;
        const totalAttackPct = 1 + sp.attack / 100 + sp.all / 100 + (pb.attackBoost || 0);
        const totalSkillPct = 1 + sp.skill / 100 + sp.all / 100;
        const totalDefensePct = 1 + sp.defense / 100 + sp.all / 100 + (pb.defenseBoost || 0);
        // Apply active title effects (multiplicative with existing bonuses)
        const titleEffects = await TitleService_1.titleService.getActiveTitleEffects(characterId);
        let titleHpPct = 0, titleAttackPct = 0, titleSkillPct = 0, titleDefPct = 0;
        let titleCritRatePct = 0, titleCritDmgPct = 0, titleDodgePct = 0, titleAllPct = 0;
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
                case 'all':
                    titleAllPct += val;
                    break;
            }
        }
        const finalHpPct = totalHpPct * (1 + titleHpPct + titleAllPct);
        const finalAttackPct = totalAttackPct * (1 + titleAttackPct + titleAllPct);
        const finalSkillPct = totalSkillPct * (1 + titleSkillPct + titleAllPct);
        const finalDefensePct = totalDefensePct * (1 + titleDefPct + titleAllPct);
        // Cap crit rate and dodge at 80%
        const cappedCritRate = Math.min(80, flatCritRate * (1 + titleCritRatePct + titleAllPct));
        const cappedDodge = Math.min(80, flatDodge * (1 + titleDodgePct + titleAllPct));
        // Round to avoid floating-point precision issues (e.g. 6.4999999999999964)
        const round1 = (v) => Math.round(v * 10) / 10;
        const round2 = (v) => Math.round(v * 100) / 100;
        return {
            maxHp: Math.floor(flatHp * finalHpPct),
            attack: Math.floor(flatAttack * finalAttackPct),
            skill: Math.floor(flatSkill * finalSkillPct),
            defense: Math.floor(flatDefense * finalDefensePct),
            critRate: round1(cappedCritRate),
            critDmg: round1(flatCritDmg * (1 + titleCritDmgPct + titleAllPct)),
            dodge: round1(cappedDodge),
            speed: round2(flatSpeed * (1 + titleAllPct)), // Title all affects speed, other title effects via speed stat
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
        attrs.equipment = { hp: 0, attack: 0, skill: 0, defense: 0, critRate: 0, critDmg: 0, dodge: 0, speed: 0 };
        attrs.setBonus = { hp: 0, attack: 0, skill: 0, defense: 0, critRate: 0, critDmg: 0, dodge: 0, speed: 0 };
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
        switch (type) {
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
            critRate: 0, critDmg: 0, dodge: 0, speed: 0, all: 0,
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
            attrs.speed * 100);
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
        };
        return Object.entries(bonus)
            .map(([k, v]) => {
            const label = map[k] || k;
            if (k === 'critRate' || k === 'critDmg' || k === 'dodge')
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
