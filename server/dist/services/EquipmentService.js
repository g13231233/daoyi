"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.equipmentService = exports.EquipmentService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const models_1 = require("../models");
const AttributeService_1 = require("./AttributeService");
const middleware_1 = require("../middleware");
const SLOT_NAMES = ['武器', '头部', '胸部', '手部', '腿部', '脚部', '法器', '披风'];
class EquipmentService {
    /**
     * List all equipment for a character
     */
    async listEquipment(characterId) {
        const items = await models_1.Equipment.find({ characterId }).sort({ isEquipped: -1, createdAt: -1 });
        return items;
    }
    /**
     * Equip an item
     */
    async equipItem(characterId, equipmentId) {
        const equipment = await models_1.Equipment.findOne({ _id: new mongoose_1.default.Types.ObjectId(equipmentId), characterId });
        if (!equipment)
            throw new middleware_1.AppError(4001, '装备不存在');
        // Unequip any current item in the same slot
        await models_1.Equipment.updateMany({ characterId, equipSlot: equipment.equipSlot, _id: { $ne: equipment._id } }, { isEquipped: false });
        equipment.isEquipped = true;
        await equipment.save();
        // Recalculate attributes
        await AttributeService_1.attributeService.recalcEquipmentBonuses(characterId);
        return { equipped: true, slot: SLOT_NAMES[equipment.equipSlot] };
    }
    /**
     * Unequip an item
     */
    async unequipItem(characterId, equipmentId) {
        const equipment = await models_1.Equipment.findOne({ _id: new mongoose_1.default.Types.ObjectId(equipmentId), characterId });
        if (!equipment)
            throw new middleware_1.AppError(4001, '装备不存在');
        equipment.isEquipped = false;
        await equipment.save();
        await AttributeService_1.attributeService.recalcEquipmentBonuses(characterId);
        return { unequipped: true, slot: SLOT_NAMES[equipment.equipSlot] };
    }
    /**
     * Decompose equipment into 碳元素 (carbon element)
     */
    async decomposeItems(characterId, equipmentIds) {
        const objectIds = equipmentIds.map(id => new mongoose_1.default.Types.ObjectId(id));
        const items = await models_1.Equipment.find({ _id: { $in: objectIds }, characterId, isEquipped: false });
        if (items.length === 0)
            throw new middleware_1.AppError(4001, '装备不存在或已装备');
        let totalCarbon = 0;
        const carbonValues = {
            '白色': 1, '绿色': 3, '蓝色': 8, '紫色': 20,
            '金色': 50, '红色': 120, '彩色': 300,
        };
        for (const item of items) {
            totalCarbon += carbonValues[item.quality] || 0;
        }
        await models_1.Equipment.deleteMany({ _id: { $in: objectIds }, characterId });
        // Add carbon to character with 9999 cap
        const char = await models_1.Character.findById(characterId);
        if (char) {
            char.carbon = Math.min((char.carbon || 0) + totalCarbon, 9999);
            await char.save();
        }
        return {
            decomposed: items.length,
            obtainedCarbon: totalCarbon,
        };
    }
    /**
     * Decompose all items of a given quality into 碳元素
     */
    async decomposeAllByQuality(characterId, quality) {
        const items = await models_1.Equipment.find({ characterId, quality, isEquipped: false });
        const carbonValues = {
            '白色': 1, '绿色': 3, '蓝色': 8, '紫色': 20,
            '金色': 50, '红色': 120, '彩色': 300,
        };
        let totalCarbon = items.reduce((sum, item) => sum + (carbonValues[item.quality] || 0), 0);
        await models_1.Equipment.deleteMany({ _id: { $in: items.map(i => i._id) }, characterId });
        // Add carbon to character with 9999 cap
        const char = await models_1.Character.findById(characterId);
        if (char) {
            char.carbon = Math.min((char.carbon || 0) + totalCarbon, 9999);
            await char.save();
        }
        return {
            decomposed: items.length,
            obtainedCarbon: totalCarbon,
        };
    }
}
exports.EquipmentService = EquipmentService;
exports.equipmentService = new EquipmentService();
//# sourceMappingURL=EquipmentService.js.map