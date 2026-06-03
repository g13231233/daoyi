"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.arenaController = exports.ArenaController = void 0;
const services_1 = require("../services");
const utils_1 = require("../utils");
const middleware_1 = require("../middleware");
const BattleShared_1 = require("../services/BattleShared");
class ArenaController {
    async ranking(req, res, next) {
        try {
            const result = await services_1.arenaService.getRanking();
            res.json({ code: 0, message: '成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async positionInfo(req, res, next) {
        try {
            res.json({ code: 0, message: '成功', data: null });
        }
        catch (error) {
            next(error);
        }
    }
    async occupy(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { rank } = req.body;
            if (typeof rank !== 'number') {
                throw new middleware_1.AppError(1005, '参数错误：请指定要占领的排名位置');
            }
            const result = await services_1.arenaService.occupyPosition(characterId, rank);
            res.json({ code: 0, message: '占领成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    /**
     * Start an arena challenge battle (returns initial battle state)
     */
    async startBattle(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { targetRank } = req.body;
            if (typeof targetRank !== 'number') {
                throw new middleware_1.AppError(1005, '参数错误：请指定挑战目标排名');
            }
            const result = await services_1.arenaService.startBattle(characterId, targetRank);
            res.json({ code: 0, message: '挑战开始', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    /**
     * Process a single battle tick
     */
    async tick(req, res, next) {
        try {
            const { player, monsters, skills, skillIndex } = req.body;
            if (!player || !monsters) {
                return res.status(400).json({ code: 1005, message: '缺少战斗状态', data: null });
            }
            const result = (0, BattleShared_1.processTick)(player, monsters, skills || [], skillIndex);
            res.json({ code: 0, message: '成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    /**
     * Finish arena battle — apply results (victory/defeat)
     */
    async finishBattle(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { targetRank, victory } = req.body;
            if (typeof targetRank !== 'number') {
                throw new middleware_1.AppError(1005, '参数错误：请指定目标排名');
            }
            const result = await services_1.arenaService.finishBattle(characterId, targetRank, victory);
            res.json({ code: 0, message: victory ? '挑战成功' : '挑战失败', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async setDefenseScheme(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { schemeIndex } = req.body;
            const result = await services_1.arenaService.setDefenseScheme(characterId, schemeIndex);
            res.json({ code: 0, message: '防守方案已更新', data: result });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.ArenaController = ArenaController;
exports.arenaController = new ArenaController();
//# sourceMappingURL=ArenaController.js.map