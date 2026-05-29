"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.shopController = exports.ShopController = void 0;
const services_1 = require("../services");
const utils_1 = require("../utils");
class ShopController {
    async status(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const result = await services_1.shopService.getStatus(characterId);
            res.json({ code: 0, message: '成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async drawSkill(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const paid = req.body.paid === true;
            const result = await services_1.shopService.drawSkill(characterId, paid);
            res.json({ code: 0, message: '抽取成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async drawPill(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const paid = req.body.paid === true;
            const result = await services_1.shopService.drawPill(characterId, paid);
            res.json({ code: 0, message: '抽取成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.ShopController = ShopController;
exports.shopController = new ShopController();
//# sourceMappingURL=ShopController.js.map