"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.treasureController = exports.TreasureController = void 0;
const services_1 = require("../services");
const utils_1 = require("../utils");
class TreasureController {
    async current(req, res, next) {
        try {
            const character = await (0, utils_1.requireCharacter)(req.user.userId);
            const item = await services_1.treasureService.getCurrentItem(character._id);
            res.json({ code: 0, message: '成功', data: item });
        }
        catch (error) {
            next(error);
        }
    }
    async pool(_req, res, next) {
        try {
            const data = services_1.treasureService.getPool();
            res.json({ code: 0, message: '成功', data });
        }
        catch (error) {
            next(error);
        }
    }
    async join(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const result = await services_1.treasureService.joinTreasure(characterId);
            res.json({ code: 0, message: '参与成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async records(_req, res, next) {
        try {
            const data = await services_1.treasureService.getRecords();
            res.json({ code: 0, message: '成功', data });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.TreasureController = TreasureController;
exports.treasureController = new TreasureController();
//# sourceMappingURL=TreasureController.js.map