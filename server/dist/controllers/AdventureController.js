"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adventureController = exports.AdventureController = void 0;
const AdventureService_1 = require("../services/AdventureService");
class AdventureController {
    async start(req, res, next) {
        try {
            const userId = req.user.userId;
            const result = await AdventureService_1.adventureService.startAdventure(userId);
            res.json({ code: 0, message: '开始历练', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async end(req, res, next) {
        try {
            const userId = req.user.userId;
            const result = await AdventureService_1.adventureService.endAdventure(userId);
            res.json({ code: 0, message: '历练结束', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async status(req, res, next) {
        try {
            const userId = req.user.userId;
            const result = await AdventureService_1.adventureService.getStatus(userId);
            res.json({ code: 0, message: '成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.AdventureController = AdventureController;
exports.adventureController = new AdventureController();
//# sourceMappingURL=AdventureController.js.map