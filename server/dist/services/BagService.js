"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bagService = exports.BagService = void 0;
const models_1 = require("../models");
const middleware_1 = require("../middleware");
const game_1 = require("../types/game");
const SectService_1 = require("./SectService");
const BAG_EXPAND_COSTS = [1000, 1500, 2200, 3300, 5000, 7500, 11200, 16800, 25200, 37800];
const BAG_EXPAND_CARBON_COSTS = [5, 8, 12, 18, 27, 40, 60, 90, 135, 200];
const PILL_DAILY_LIMIT = 10;
class BagService {
    /**
     * Get bag contents
     */
    async getBag(characterId, character) {
        const equipment = await models_1.Equipment.find({ characterId, isEquipped: false }).sort({ createdAt: -1 });
        if (!character) {
            character = await models_1.Character.findById(characterId);
        }
        const skills = await models_1.Skill.find({ characterId });
        const allSchemes = await models_1.SkillScheme.find({ characterId });
        // Track per-skill-ID usage count (fixes countByKey bug: duplicate skills with same name/rarity)
        const usedById = {};
        for (const scheme of allSchemes) {
            for (const sid of scheme.skillIds) {
                const key = sid.toString();
                usedById[key] = (usedById[key] || 0) + 1;
            }
        }
        if (character?.equippedSkills?.length) {
            const equippedInSchemes = new Set(allSchemes.flatMap(s => s.skillIds.map((id) => id.toString())));
            for (const eid of character.equippedSkills) {
                const key = eid.toString();
                if (equippedInSchemes.has(key))
                    continue;
                usedById[key] = (usedById[key] || 0) + 1;
            }
        }
        const unequippedSkills = skills.filter(s => {
            const id = s._id.toString();
            const used = usedById[id] || 0;
            const remaining = s.quantity - used;
            return remaining > 0;
        }).map(s => {
            const doc = s.toObject();
            const id = s._id.toString();
            const used = usedById[id] || 0;
            doc.quantity = s.quantity - used;
            const cfg = game_1.ALL_SKILLS[s.skillName];
            doc.skillType = cfg?.type || '';
            return doc;
        });
        const pillInventory = {};
        let pillTotal = 0;
        if (character?.pillInventory) {
            for (const [name, qty] of character.pillInventory) {
                pillInventory[name] = qty;
                pillTotal += qty;
            }
        }
        const pillSlots = character?.pillInventory?.size || 0;
        const materialInventory = {};
        if (character?.materialInventory) {
            for (const [name, qty] of character.materialInventory) {
                materialInventory[name] = qty;
            }
        }
        const now = Date.now();
        const activeBuffs = (character?.pillBuffs || [])
            .filter((b) => new Date(b.expiresAt).getTime() > now)
            .map((b) => ({
            ...(b._doc || b),
            remainingMs: new Date(b.expiresAt).getTime() - now,
        }));
        const expandIndex = character?.bagExpandCount || 0;
        const nextExpandCost = expandIndex < BAG_EXPAND_COSTS.length ? BAG_EXPAND_COSTS[expandIndex] : null;
        const nextExpandCarbonCost = expandIndex < BAG_EXPAND_CARBON_COSTS.length ? BAG_EXPAND_CARBON_COSTS[expandIndex] : null;
        return {
            capacity: character?.bagCapacity || 100,
            usedCount: equipment.length + unequippedSkills.length + pillSlots + (character?.materialInventory?.size || 0),
            equipment,
            skills: unequippedSkills,
            pills: pillInventory,
            materialInventory,
            activeBuffs,
            nextExpandCost,
            nextExpandCarbonCost,
        };
    }
    /**
     * Expand bag capacity
     */
    async expandBag(characterId) {
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        if (character.bagCapacity >= 200) {
            throw new middleware_1.AppError(9001, '背包已达最大容量');
        }
        const expandIndex = character.bagExpandCount;
        if (expandIndex >= BAG_EXPAND_COSTS.length) {
            throw new middleware_1.AppError(9001, '背包已达最大容量');
        }
        const cost = BAG_EXPAND_COSTS[expandIndex];
        const carbonCost = BAG_EXPAND_CARBON_COSTS[expandIndex];
        if (character.spiritStones < cost) {
            throw new middleware_1.AppError(9002, '灵石不足');
        }
        if ((character.carbon || 0) < carbonCost) {
            throw new middleware_1.AppError(4006, `灵铁不足，需要 ${carbonCost} 灵铁`);
        }
        character.spiritStones -= cost;
        character.carbon = (character.carbon || 0) - carbonCost;
        character.bagCapacity += 10;
        character.bagExpandCount += 1;
        await character.save();
        return {
            newCapacity: character.bagCapacity,
            cost,
            carbonCost,
            remainingStones: character.spiritStones,
            remainingCarbon: character.carbon,
        };
    }
    /**
     * Use an item (pill) — validates before deducting
     */
    async useItem(characterId, itemType, itemId, quantity = 1) {
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        if (itemType === 'pill') {
            const pillConfig = game_1.PILL_CONFIG[itemId];
            if (!pillConfig)
                throw new middleware_1.AppError(1005, '物品不存在');
            // Check quantity before any deduction
            const currentQty = character.pillInventory?.get(itemId) || 0;
            if (currentQty < quantity) {
                throw new middleware_1.AppError(1005, '丹药数量不足');
            }
            // 突破丹 — reject early
            if (pillConfig.type === '特殊') {
                throw new middleware_1.AppError(1006, '突破丹请在突破界面使用');
            }
            // 体力丹 — validate daily limit before deducting
            if (pillConfig.effect?.staminaGain) {
                if ((character.staminaPillUsed || 0) + quantity > PILL_DAILY_LIMIT) {
                    throw new middleware_1.AppError(9003, `每日体力丹使用次数已达上限 (${PILL_DAILY_LIMIT}颗)`);
                }
            }
            // All validation passed → deduct item
            if (currentQty <= quantity) {
                character.pillInventory.delete(itemId);
            }
            else {
                character.pillInventory.set(itemId, currentQty - quantity);
            }
            // Apply effects
            switch (pillConfig.type) {
                case '即时': {
                    await this.applyInstantPill(character, pillConfig, quantity);
                    break;
                }
                case '持续': {
                    await this.applyContinuousPill(character, pillConfig, quantity);
                    break;
                }
            }
            await character.save();
            // 宗门每日任务：丹药服食
            if (character.sectId) {
                SectService_1.sectService.updateMissionProgress(characterId, 'daily', 7, 1).catch(() => { });
            }
            // Recalc attributes if buffs changed
            if (pillConfig.type === '持续') {
                await this.recalcPillBuffs(characterId);
            }
            return { used: true, itemName: pillConfig.name, quantity };
        }
        throw new middleware_1.AppError(1005, '无法使用该类型物品');
    }
    /**
     * Apply an instant pill effect
     */
    async applyInstantPill(character, pillConfig, quantity) {
        const e = pillConfig.effect;
        // Heal effects
        if (e.healPct) {
            const healAmount = Math.floor((character.maxHp || 100) * e.healPct * quantity);
            character.currentHp = Math.min(character.maxHp || 100, (character.currentHp || character.maxHp || 100) + healAmount);
        }
        // Exp gain with realm scaling
        if (e.expGain) {
            const realmCfg = game_1.REALM_CONFIG.find(r => r.name === character.realm);
            const realmIdx = realmCfg ? game_1.REALM_CONFIG.indexOf(realmCfg) : 0;
            const realmMult = 1 + realmIdx * 0.5;
            character.exp += Math.floor(e.expGain * realmMult * quantity);
        }
        // Stamina gain — validation done in useItem before deduction
        if (e.staminaGain) {
            character.staminaPillUsed = (character.staminaPillUsed || 0) + quantity;
            character.stamina = Math.min(character.maxStamina || 200, character.stamina + e.staminaGain * quantity);
        }
        // Exp to next level
        if (e.expToNext) {
            const realmConfig = game_1.REALM_CONFIG.find(r => r.name === character.realm);
            if (realmConfig) {
                const expNeeded = (0, game_1.getExpRequired)(realmConfig.baseExp, character.realmLevel);
                const fillAmount = Math.floor(expNeeded * e.expToNext);
                if (e.expToNext < 1) {
                    character.exp = Math.max(character.exp, Math.min(expNeeded, (character.exp || 0) + fillAmount));
                }
                else {
                    character.exp = Math.max(character.exp, expNeeded);
                }
            }
        }
        // Permanent max HP increase
        if (e.maxHpPermanentPct) {
            const hpIncrease = Math.floor((character.maxHp || 100) * e.maxHpPermanentPct);
            character.maxHp = (character.maxHp || 100) + hpIncrease;
            character.currentHp = Math.min(character.currentHp + hpIncrease, character.maxHp);
        }
    }
    /**
     * Apply a continuous (buff) pill effect
     */
    async applyContinuousPill(character, pillConfig, quantity) {
        const now = new Date();
        const durationMs = (pillConfig.duration || 3600) * 1000;
        const existingBuff = character.pillBuffs?.find((b) => b.pillId === pillConfig.name);
        if (existingBuff) {
            const remaining = Math.max(0, existingBuff.expiresAt.getTime() - now.getTime());
            const extension = durationMs * quantity;
            existingBuff.expiresAt = new Date(now.getTime() + remaining + extension);
        }
        else {
            if (!character.pillBuffs)
                character.pillBuffs = [];
            character.pillBuffs.push({
                pillId: pillConfig.name,
                name: pillConfig.name,
                type: '持续',
                effect: pillConfig.effect,
                expiresAt: new Date(now.getTime() + durationMs * quantity),
            });
        }
    }
    /**
     * Recalculate pill buff contributions to attributes
     */
    async recalcPillBuffs(characterId) {
        const character = await models_1.Character.findById(characterId);
        if (!character)
            return;
        const attrs = await models_1.Attribute.findOne({ characterId });
        if (!attrs)
            return;
        attrs.pillBuff = { expBoost: 0, hpRegen: 0, attackBoost: 0, defenseBoost: 0, skillBoost: 0, allStatsBoostPct: 0 };
        const now = new Date();
        const activeBuffs = (character.pillBuffs || []).filter((b) => b.expiresAt > now);
        for (const buff of activeBuffs) {
            const e = buff.effect;
            if (e.expBoost)
                attrs.pillBuff.expBoost = Math.max(attrs.pillBuff.expBoost, e.expBoost);
            if (e.hpRegen)
                attrs.pillBuff.hpRegen = Math.max(attrs.pillBuff.hpRegen, e.hpRegen);
            if (e.attackBoost)
                attrs.pillBuff.attackBoost = Math.max(attrs.pillBuff.attackBoost, e.attackBoost);
            if (e.defenseBoost)
                attrs.pillBuff.defenseBoost = Math.max(attrs.pillBuff.defenseBoost, e.defenseBoost);
            if (e.skillBoost)
                attrs.pillBuff.skillBoost = Math.max(attrs.pillBuff.skillBoost, e.skillBoost);
            if (e.allStatsBoostPct)
                attrs.pillBuff.allStatsBoostPct = Math.max(attrs.pillBuff.allStatsBoostPct, e.allStatsBoostPct);
        }
        character.pillBuffs = activeBuffs;
        await character.save();
        await attrs.save();
    }
    async ensureBagSpace(characterId, newSlots = 1) {
        const { usedCount, capacity } = await this.getBagUsage(characterId);
        if (usedCount + newSlots > capacity) {
            throw new middleware_1.AppError(9001, '背包空间不足，请先整理包裹');
        }
    }
    async getBagUsage(characterId) {
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        const [equipCount, skills, allSchemes] = await Promise.all([
            models_1.Equipment.countDocuments({ characterId, isEquipped: false }),
            models_1.Skill.find({ characterId }),
            models_1.SkillScheme.find({ characterId }),
        ]);
        const usedById = {};
        const schemeIds = new Set();
        for (const scheme of allSchemes) {
            for (const sid of scheme.skillIds) {
                const key = sid.toString();
                usedById[key] = (usedById[key] || 0) + 1;
                schemeIds.add(key);
            }
        }
        const skillCount = skills.filter(s => {
            const id = s._id.toString();
            let remaining = s.quantity - (usedById[id] || 0);
            if (remaining > 0 && character.equippedSkills?.length) {
                const directlyEquipped = character.equippedSkills.some((eid) => eid.toString() === id);
                if (directlyEquipped && !schemeIds.has(id)) {
                    remaining -= 1;
                }
            }
            return remaining > 0;
        }).length;
        return {
            usedCount: equipCount + skillCount
                + (character.pillInventory?.size || 0)
                + (character.materialInventory?.size || 0),
            capacity: character.bagCapacity || 100,
        };
    }
    async getActiveBuffs(characterId) {
        const character = await models_1.Character.findById(characterId);
        if (!character)
            return [];
        const now = new Date();
        return (character.pillBuffs || [])
            .filter((b) => b.expiresAt > now)
            .map((b) => ({
            name: b.name,
            remainingMs: b.expiresAt.getTime() - now.getTime(),
        }));
    }
}
exports.BagService = BagService;
exports.bagService = new BagService();
//# sourceMappingURL=BagService.js.map