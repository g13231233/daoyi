"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bagService = exports.BagService = void 0;
const models_1 = require("../models");
const middleware_1 = require("../middleware");
const game_1 = require("../types/game");
const BAG_EXPAND_COSTS = [100, 150, 220, 330, 500, 750, 1120, 1680, 2520, 3780];
class BagService {
    /**
     * Get bag contents
     */
    async getBag(characterId, character) {
        // Only return unequipped items — equipped ones live on the equipment bar
        const equipment = await models_1.Equipment.find({ characterId, isEquipped: false }).sort({ createdAt: -1 });
        if (!character) {
            character = await models_1.Character.findById(characterId);
        }
        const skills = await models_1.Skill.find({ characterId });
        // 统计各功法在「所有方案」+「当前已装备」中的总数量（同一个 _id 可能出现在多个方案）
        const allSchemes = await models_1.SkillScheme.find({ characterId });
        const countByKey = {};
        for (const s of allSchemes) {
            const schemeSkills = await models_1.Skill.find({ _id: { $in: s.skillIds }, characterId });
            for (const sk of schemeSkills) {
                const key = `${sk.skillName}|${sk.rarity}`;
                countByKey[key] = (countByKey[key] || 0) + 1;
            }
        }
        if (character?.equippedSkills?.length) {
            const equippedInSchemes = new Set(allSchemes.flatMap(s => s.skillIds.map((id) => id.toString())));
            const activeSkillDocs = await models_1.Skill.find({ _id: { $in: character.equippedSkills }, characterId });
            for (const sk of activeSkillDocs) {
                // 只计入 equippedSkills 中未被方案保存的部分（装备了但尚未保存方案）
                if (equippedInSchemes.has(sk._id.toString()))
                    continue;
                const key = `${sk.skillName}|${sk.rarity}`;
                countByKey[key] = (countByKey[key] || 0) + 1;
            }
        }
        // 计算剩余数量：quantity - 已装备数，剩余 > 0 才显示
        const unequippedSkills = skills.filter(s => {
            const key = `${s.skillName}|${s.rarity}`;
            const used = countByKey[key] || 0;
            const remaining = s.quantity - used;
            return remaining > 0;
        }).map(s => {
            const doc = s.toObject();
            const key = `${s.skillName}|${s.rarity}`;
            doc.quantity = s.quantity - (countByKey[key] || 0);
            const config = game_1.ALL_SKILLS[s.skillName];
            doc.skillType = config?.type || '';
            return doc;
        });
        // Pill inventory from Character model
        const pillInventory = {};
        let pillTotal = 0;
        if (character?.pillInventory) {
            for (const [name, qty] of character.pillInventory) {
                pillInventory[name] = qty;
                pillTotal += qty;
            }
        }
        // Each unique pill/material/item type takes 1 slot (stackable up to 9999)
        const pillSlots = character?.pillInventory?.size || 0;
        // Material inventory (boss drops etc.)
        const materialInventory = {};
        if (character?.materialInventory) {
            for (const [name, qty] of character.materialInventory) {
                materialInventory[name] = qty;
            }
        }
        const now = Date.now();
        const activeBuffs = (character?.pillBuffs || [])
            .filter((b) => new Date(b.expiresAt).getTime() > now)
            .map(b => ({
            ...(b._doc || b),
            remainingMs: new Date(b.expiresAt).getTime() - now,
        }));
        return {
            capacity: character?.bagCapacity || 100,
            usedCount: equipment.length + unequippedSkills.length + pillSlots,
            equipment,
            skills: unequippedSkills,
            pills: pillInventory,
            materialInventory,
            activeBuffs,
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
        if (character.spiritStones < cost) {
            throw new middleware_1.AppError(9002, '灵石不足');
        }
        character.spiritStones -= cost;
        character.bagCapacity += 10;
        character.bagExpandCount += 1;
        await character.save();
        return {
            newCapacity: character.bagCapacity,
            cost,
            remainingStones: character.spiritStones,
        };
    }
    /**
     * Use an item (pill)
     */
    async useItem(characterId, itemType, itemId, quantity = 1) {
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        if (itemType === 'pill') {
            const pillConfig = game_1.PILL_CONFIG[itemId];
            if (!pillConfig)
                throw new middleware_1.AppError(1005, '物品不存在');
            // Check and deduct pill from inventory before applying effect
            const currentQty = character.pillInventory?.get(itemId) || 0;
            if (currentQty < quantity) {
                throw new middleware_1.AppError(1005, '丹药数量不足');
            }
            if (currentQty <= quantity) {
                character.pillInventory.delete(itemId);
            }
            else {
                character.pillInventory.set(itemId, currentQty - quantity);
            }
            switch (pillConfig.type) {
                case '即时': {
                    await this.applyInstantPill(character, pillConfig, quantity);
                    break;
                }
                case '持续': {
                    await this.applyContinuousPill(character, pillConfig, quantity);
                    break;
                }
                case '特殊': {
                    // 突破丹 - handled in breakthrough flow; restore deducted pill
                    character.pillInventory.set(itemId, currentQty);
                    throw new middleware_1.AppError(1006, '突破丹请在突破界面使用');
                }
            }
            await character.save();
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
        // Exp gain
        if (e.expGain) {
            character.exp += e.expGain * quantity;
        }
        // Stamina gain (体力丹)
        if (e.staminaGain) {
            // Check daily limit
            if ((character.staminaPillUsed || 0) + quantity > 10) {
                throw new middleware_1.AppError(9003, '每日体力丹使用次数已达上限 (10颗)');
            }
            character.staminaPillUsed = (character.staminaPillUsed || 0) + quantity;
            character.stamina = Math.min(character.maxStamina || 1000, character.stamina + e.staminaGain * quantity);
        }
        // Shield (金鼎丹)
        if (e.shieldPct) {
            character.shield = Math.floor((character.maxHp || 100) * e.shieldPct * quantity);
        }
        // HP cost + exp tradeoff (辟邪丹)
        if (e.hpCostPct && e.expGain) {
            const hpCost = Math.floor((character.currentHp || character.maxHp || 100) * e.hpCostPct);
            character.currentHp = Math.max(1, (character.currentHp || character.maxHp || 100) - hpCost);
            character.exp += e.expGain;
        }
        // Exp to next level (玄清丹)
        if (e.expToNext) {
            const realmConfig = game_1.REALM_CONFIG.find(r => r.name === character.realm);
            if (realmConfig) {
                const expNeeded = (0, game_1.getExpRequired)(realmConfig.baseExp, character.realmLevel);
                const currentExp = character.exp || 0;
                character.exp = Math.max(character.exp, expNeeded); // fill to exactly the required amount
            }
        }
        // Permanent max HP increase (混元丹)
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
        const durationMs = (pillConfig.duration || 3600) * 1000; // default 1 hour
        // Check if buff already exists, extend duration
        const existingBuff = character.pillBuffs?.find((b) => b.pillId === pillConfig.name);
        if (existingBuff) {
            // Extend duration
            const remaining = Math.max(0, existingBuff.expiresAt.getTime() - now.getTime());
            const extension = durationMs * quantity;
            existingBuff.expiresAt = new Date(now.getTime() + remaining + extension);
        }
        else {
            // Add new buff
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
        // Reset pill buffs
        attrs.pillBuff = { expBoost: 0, hpRegen: 0, attackBoost: 0, defenseBoost: 0 };
        // Apply active buffs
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
            // skillBoost maps to attackBoost for damage buff
            if (e.skillBoost)
                attrs.pillBuff.attackBoost = Math.max(attrs.pillBuff.attackBoost, e.skillBoost);
        }
        // Clean up expired buffs
        character.pillBuffs = activeBuffs;
        await character.save();
        await attrs.save();
    }
    /**
     * Get active pill buffs for a character
     */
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
    /**
     * Decompose a pill into 天机密令
     */
    async decomposePill(characterId, pillName) {
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        // Check if pill exists in inventory
        const currentQty = character.pillInventory?.get(pillName) || 0;
        if (currentQty < 1) {
            throw new middleware_1.AppError(1005, '丹药数量不足');
        }
        // 突破丹 cannot be decomposed
        if (pillName === '突破丹') {
            throw new middleware_1.AppError(1006, '突破丹无法分解');
        }
        // Define pill tiers
        const normalPills = ['云虚丹', '体力丹', '活血丹'];
        const mediumPills = ['龙涎丹', '疏经丹', '金鼎丹'];
        const highPills = ['攻法丹', '防法丹', '辟邪丹'];
        const rarePills = ['浩元丹'];
        const legendaryPills = ['玄清丹'];
        const mythicPills = ['混元丹'];
        let baseChance;
        let baseQuantity;
        let quantityRange;
        if (normalPills.includes(pillName)) {
            baseChance = 0.15;
            baseQuantity = 1;
            quantityRange = 0;
        }
        else if (mediumPills.includes(pillName)) {
            baseChance = 0.30;
            baseQuantity = 1;
            quantityRange = 0;
        }
        else if (highPills.includes(pillName)) {
            baseChance = 0.45;
            baseQuantity = 1;
            quantityRange = 1; // 1-2
        }
        else if (rarePills.includes(pillName)) {
            baseChance = 0.60;
            baseQuantity = 2;
            quantityRange = 0;
        }
        else if (legendaryPills.includes(pillName)) {
            baseChance = 0.80;
            baseQuantity = 3;
            quantityRange = 0;
        }
        else if (mythicPills.includes(pillName)) {
            baseChance = 0.90;
            baseQuantity = 5;
            quantityRange = 2; // 5-7
        }
        else {
            throw new middleware_1.AppError(1005, '未知丹药');
        }
        // Deduct pill from inventory (before roll — always consumed)
        if (currentQty <= 1) {
            character.pillInventory.delete(pillName);
        }
        else {
            character.pillInventory.set(pillName, currentQty - 1);
        }
        character.markModified('pillInventory');
        // Roll for success
        const success = Math.random() < baseChance;
        let obtainedTokens = 0;
        if (success) {
            obtainedTokens = baseQuantity + (quantityRange > 0 ? Math.floor(Math.random() * (quantityRange + 1)) : 0);
            const currentTokens = character.pillInventory?.get('天机密令') || 0;
            character.pillInventory.set('天机密令', currentTokens + obtainedTokens);
            character.markModified('pillInventory');
        }
        await character.save();
        return {
            decomposed: true,
            pillName,
            success,
            obtainedTokens,
        };
    }
}
exports.BagService = BagService;
exports.bagService = new BagService();
