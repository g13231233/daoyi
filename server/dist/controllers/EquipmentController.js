"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.equipmentController = exports.EquipmentController = void 0;
const services_1 = require("../services");
const utils_1 = require("../utils");
class EquipmentController {
    async list(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const items = await services_1.equipmentService.listEquipment(characterId);
            res.json({ code: 0, message: '成功', data: items });
        }
        catch (error) {
            next(error);
        }
    }
    async equip(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { equipmentId } = req.body;
            const result = await services_1.equipmentService.equipItem(characterId, equipmentId);
            res.json({ code: 0, message: '穿戴成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async unequip(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { equipmentId } = req.body;
            const result = await services_1.equipmentService.unequipItem(characterId, equipmentId);
            res.json({ code: 0, message: '卸下成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async decompose(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { equipmentIds } = req.body;
            const result = await services_1.equipmentService.decomposeItems(characterId, equipmentIds);
            res.json({ code: 0, message: '分解成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async decomposeAll(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { quality } = req.body;
            const result = await services_1.equipmentService.decomposeAllByQuality(characterId, quality);
            res.json({ code: 0, message: '一键分解成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.EquipmentController = EquipmentController;
exports.equipmentController = new EquipmentController();
//# sourceMappingURL=EquipmentController.js.map