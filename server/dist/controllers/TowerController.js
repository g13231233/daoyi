"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.towerController = exports.TowerController = void 0;
const TowerService_1 = require("../services/TowerService");
const BattleShared_1 = require("../services/BattleShared");
const utils_1 = require("../utils");
class TowerController {
    async progress(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const progress = await TowerService_1.towerService.getProgress(characterId);
            res.json({ code: 0, message: '成功', data: progress });
        }
        catch (error) {
            next(error);
        }
    }
    async floorInfo(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const floor = parseInt(req.params.floor);
            const info = await TowerService_1.towerService.getFloorInfo(characterId, floor);
            res.json({ code: 0, message: '成功', data: info });
        }
        catch (error) {
            next(error);
        }
    }
    async start(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { floor } = req.body;
            const data = await TowerService_1.towerService.startFloor(characterId, floor);
            res.json({ code: 0, message: '挑战开始', data });
        }
        catch (error) {
            next(error);
        }
    }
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
    async useSkill(req, res, next) {
        try {
            const { skillIndex, player, monsters, skills } = req.body;
            const result = (0, BattleShared_1.useSkill)(skillIndex, player, monsters, skills);
            if (!result) {
                return res.json({ code: 4005, message: '技能冷却中或无效', data: null });
            }
            res.json({ code: 0, message: '技能释放', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async finish(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { floor, victory } = req.body;
            const result = await TowerService_1.towerService.finishFloor(characterId, floor, victory);
            res.json({ code: 0, message: victory ? '挑战成功' : '挑战失败', data: result });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.TowerController = TowerController;
exports.towerController = new TowerController();
//# sourceMappingURL=TowerController.js.map