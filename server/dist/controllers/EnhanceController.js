"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.enhanceController = exports.EnhanceController = void 0;
const services_1 = require("../services");
const utils_1 = require("../utils");
class EnhanceController {
    async enhance(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { equipmentId } = req.body;
            const result = await services_1.enhanceService.enhance(characterId, equipmentId);
            res.json({ code: 0, message: `强化成功，当前等级 +${result.enhanceLevel}`, data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async inherit(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { fromEquipmentId, toEquipmentId } = req.body;
            const result = await services_1.enhanceService.inherit(characterId, fromEquipmentId, toEquipmentId);
            res.json({ code: 0, message: `继承成功，强化等级已转移至新装备`, data: result });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.EnhanceController = EnhanceController;
exports.enhanceController = new EnhanceController();
//# sourceMappingURL=EnhanceController.js.map