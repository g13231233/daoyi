"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bagController = exports.BagController = void 0;
const services_1 = require("../services");
const utils_1 = require("../utils");
class BagController {
    async getBag(req, res, next) {
        try {
            const character = await (0, utils_1.requireCharacter)(req.user.userId);
            const characterId = character._id;
            const result = await services_1.bagService.getBag(characterId, character);
            // Get pill inventory
            const pillInventory = {};
            if (character?.pillInventory) {
                for (const [key, val] of character.pillInventory) {
                    if (val > 0)
                        pillInventory[key] = val;
                }
            }
            res.json({
                code: 0, message: '成功', data: {
                    ...result,
                    pillInventory,
                },
            });
        }
        catch (error) {
            next(error);
        }
    }
    async expand(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const result = await services_1.bagService.expandBag(characterId);
            res.json({ code: 0, message: '扩容成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async useItem(req, res, next) {
        try {
            const character = await (0, utils_1.requireCharacter)(req.user.userId);
            const characterId = character._id;
            const { itemType, itemId, quantity } = req.body;
            const result = await services_1.bagService.useItem(characterId, itemType, itemId, quantity);
            res.json({ code: 0, message: '使用成功', data: result });
        }
        catch (error) {
            res.json({ code: error.code || 9999, message: error.message || '使用失败', data: null });
        }
    }
    async getBuffs(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const buffs = await services_1.bagService.getActiveBuffs(characterId);
            res.json({ code: 0, message: '成功', data: buffs });
        }
        catch (error) {
            next(error);
        }
    }
    async decomposePill(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { pillName } = req.body;
            const result = await services_1.bagService.decomposePill(characterId, pillName);
            res.json({
                code: 0,
                message: result.success ? `分解成功，获得 ${result.obtainedTokens} 枚天机密令` : '分解失败',
                data: result,
            });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.BagController = BagController;
exports.bagController = new BagController();
//# sourceMappingURL=BagController.js.map