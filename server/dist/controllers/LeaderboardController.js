"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.leaderboardController = exports.LeaderboardController = void 0;
const services_1 = require("../services");
class LeaderboardController {
    async ranking(req, res, next) {
        try {
            const { type = 'cultivation' } = req.query;
            let result;
            if (type === 'wealth') {
                result = await services_1.leaderboardService.getWealthRanking();
            }
            else if (type === 'tower') {
                result = await services_1.leaderboardService.getTowerRanking();
            }
            else if (type === 'power') {
                result = await services_1.leaderboardService.getPowerRanking();
            }
            else if (type === 'sect') {
                result = await services_1.leaderboardService.getSectRanking();
            }
            else if (type === 'arena') {
                result = await services_1.leaderboardService.getArenaRanking();
            }
            else {
                result = await services_1.leaderboardService.getCultivationRanking();
            }
            res.json({ code: 0, message: '成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.LeaderboardController = LeaderboardController;
exports.leaderboardController = new LeaderboardController();
//# sourceMappingURL=LeaderboardController.js.map