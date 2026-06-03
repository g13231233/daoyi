"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.enhanceService = exports.EnhanceService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const models_1 = require("../models");
const AttributeService_1 = require("./AttributeService");
const SectService_1 = require("./SectService");
const middleware_1 = require("../middleware");
class EnhanceService {
    /**
     * Enhance an equipment item
     */
    async enhance(characterId, equipmentId) {
        const equipment = await models_1.Equipment.findOne({
            _id: new mongoose_1.default.Types.ObjectId(equipmentId),
            characterId,
        });
        if (!equipment)
            throw new middleware_1.AppError(4001, '装备不存在');
        // Check max level
        if (equipment.enhanceLevel >= 20) {
            throw new middleware_1.AppError(4005, '装备已达最大强化等级 (20级)');
        }
        // Calculate carbon cost: level * 5 + 5
        const cost = equipment.enhanceLevel * 5 + 5;
        // Spirit stone cost: proportional to level
        const stoneCost = cost * 100;
        // Check character carbon
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        if ((character.carbon || 0) < cost) {
            throw new middleware_1.AppError(4006, `灵铁不足，需要 ${cost} 灵铁，当前拥有 ${character.carbon || 0}`);
        }
        if (character.spiritStones < stoneCost) {
            throw new middleware_1.AppError(4006, `灵石不足，需要 ${stoneCost} 灵石，当前拥有 ${character.spiritStones}`);
        }
        // Deduct carbon and spirit stones
        character.carbon = (character.carbon || 0) - cost;
        character.spiritStones -= stoneCost;
        // Increase enhance level
        equipment.enhanceLevel += 1;
        // Update equipment base attributes by +10% of original
        // We compound: each level adds 10% of the then-current value
        // Simpler approach: recalc from stored base * (1 + enhanceLevel * 0.10) in AttributeService
        // So we keep baseAttr as original and handle multiplier in AttributeService
        await Promise.all([character.save(), equipment.save()]);
        // Recalculate equipment bonuses
        await AttributeService_1.attributeService.recalcEquipmentBonuses(characterId);
        // 宗门每日任务：装备淬炼
        if (character.sectId) {
            SectService_1.sectService.updateMissionProgress(characterId, 'daily', 5, 1).catch(() => { });
        }
        return {
            enhanced: true,
            equipmentId: equipment._id.toString(),
            enhanceLevel: equipment.enhanceLevel,
            cost,
            stoneCost,
            remainingCarbon: character.carbon,
            remainingStones: character.spiritStones,
        };
    }
    /**
     * Inherit enhance level from one equipment to another
     * Source equipment's enhance level is reset to 0, target gains the level.
     * Cost: spirit stones = transferredLevels * 500
     */
    async inherit(characterId, fromEquipmentId, toEquipmentId) {
        const [fromEquip, toEquip] = await Promise.all([
            models_1.Equipment.findOne({ _id: new mongoose_1.default.Types.ObjectId(fromEquipmentId), characterId }),
            models_1.Equipment.findOne({ _id: new mongoose_1.default.Types.ObjectId(toEquipmentId), characterId }),
        ]);
        if (!fromEquip)
            throw new middleware_1.AppError(4001, '源装备不存在');
        if (!toEquip)
            throw new middleware_1.AppError(4001, '目标装备不存在');
        if (fromEquip.enhanceLevel <= 0) {
            throw new middleware_1.AppError(4005, '源装备未强化，无法继承');
        }
        if (toEquip.enhanceLevel >= 20) {
            throw new middleware_1.AppError(4005, '目标装备已达最大强化等级 (20级)');
        }
        const transferLevels = fromEquip.enhanceLevel;
        const newToLevel = Math.min(20, toEquip.enhanceLevel + transferLevels);
        const actualTransfer = newToLevel - toEquip.enhanceLevel;
        const stoneCost = actualTransfer * 500;
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        if (character.spiritStones < stoneCost) {
            throw new middleware_1.AppError(4006, `灵石不足，需要 ${stoneCost} 灵石，当前拥有 ${character.spiritStones}`);
        }
        // Deduct cost and transfer levels
        character.spiritStones -= stoneCost;
        fromEquip.enhanceLevel = 0;
        toEquip.enhanceLevel = newToLevel;
        await Promise.all([character.save(), fromEquip.save(), toEquip.save()]);
        // Recalculate equipment bonuses
        await AttributeService_1.attributeService.recalcEquipmentBonuses(characterId);
        return {
            inherited: true,
            fromEquipmentId: fromEquip._id.toString(),
            toEquipmentId: toEquip._id.toString(),
            transferredLevels: actualTransfer,
            newEnhanceLevel: newToLevel,
            stoneCost,
            remainingStones: character.spiritStones,
        };
    }
}
exports.EnhanceService = EnhanceService;
exports.enhanceService = new EnhanceService();
//# sourceMappingURL=EnhanceService.js.map