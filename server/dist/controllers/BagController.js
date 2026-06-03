"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bagController = exports.BagController = void 0;
const services_1 = require("../services");
const middleware_1 = require("../middleware");
const utils_1 = require("../utils");
class BagController {
    async getBag(req, res, next) {
        try {
            const character = await (0, utils_1.requireCharacter)(req.user.userId);
            // 迁移旧数据：pillInventory 中的仙界令牌 → heavenTokens 专用字段
            let dirty = false;
            for (const key of ['仙界令牌', '天界令牌']) {
                const oldQty = (character.pillInventory?.get(key) || 0) + (character.materialInventory?.get(key) || 0);
                if (oldQty > 0) {
                    character.heavenTokens = (character.heavenTokens || 0) + oldQty;
                    character.pillInventory?.delete(key);
                    character.materialInventory?.delete(key);
                    dirty = true;
                }
            }
            // 清理已废弃的旧物品
            if (character.pillInventory?.has('万神帖')) {
                character.pillInventory.delete('万神帖');
                dirty = true;
            }
            if (dirty) {
                character.markModified('pillInventory');
                character.markModified('materialInventory');
                await character.save();
            }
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
                    heavenTokens: character.heavenTokens || 0,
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
            let { itemType, itemId, quantity } = req.body;
            quantity = typeof quantity === 'number' && quantity > 0 ? Math.floor(quantity) : 1;
            if (typeof itemType !== 'string' || !itemType || typeof itemId !== 'string' || !itemId) {
                throw new middleware_1.AppError(1005, '参数错误');
            }
            const result = await services_1.bagService.useItem(characterId, itemType, itemId, quantity);
            res.json({ code: 0, message: '使用成功', data: result });
        }
        catch (error) {
            next(error);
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
}
exports.BagController = BagController;
exports.bagController = new BagController();
//# sourceMappingURL=BagController.js.map