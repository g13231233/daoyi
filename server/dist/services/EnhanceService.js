"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.enhanceService = exports.EnhanceService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const models_1 = require("../models");
const AttributeService_1 = require("./AttributeService");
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
        if (equipment.enhanceLevel >= 10) {
            throw new middleware_1.AppError(4005, '装备已达最大强化等级 (10级)');
        }
        // Calculate carbon cost: level * 5 + 5
        const cost = equipment.enhanceLevel * 5 + 5;
        // Check character carbon
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        if ((character.carbon || 0) < cost) {
            throw new middleware_1.AppError(4006, `灵铁不足，需要 ${cost} 灵铁，当前拥有 ${character.carbon || 0}`);
        }
        // Deduct carbon
        character.carbon = (character.carbon || 0) - cost;
        // Increase enhance level
        equipment.enhanceLevel += 1;
        // Update equipment base attributes by +10% of original
        // We compound: each level adds 10% of the then-current value
        // Simpler approach: recalc from stored base * (1 + enhanceLevel * 0.10) in AttributeService
        // So we keep baseAttr as original and handle multiplier in AttributeService
        await Promise.all([character.save(), equipment.save()]);
        // Recalculate equipment bonuses
        await AttributeService_1.attributeService.recalcEquipmentBonuses(characterId);
        return {
            enhanced: true,
            equipmentId: equipment._id.toString(),
            enhanceLevel: equipment.enhanceLevel,
            cost,
            remainingCarbon: character.carbon,
        };
    }
}
exports.EnhanceService = EnhanceService;
exports.enhanceService = new EnhanceService();
//# sourceMappingURL=EnhanceService.js.map