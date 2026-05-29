"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.worldBossController = exports.WorldBossController = void 0;
const WorldBossService_1 = require("../services/WorldBossService");
const utils_1 = require("../utils");
class WorldBossController {
    /**
     * Get current session status (for entrance display)
     */
    async status(req, res, next) {
        try {
            const data = await WorldBossService_1.worldBossService.getSessionStatus();
            res.json({ code: 0, message: '成功', data });
        }
        catch (error) {
            next(error);
        }
    }
    /**
     * Enter the BOSS battlefield
     */
    async enter(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const data = await WorldBossService_1.worldBossService.enter(characterId.toString(), req.user.userId);
            res.json({ code: 0, message: '进入战场', data });
        }
        catch (error) {
            next(error);
        }
    }
    /**
     * Start hunting (click 开始围猎)
     */
    async startHunt(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const data = await WorldBossService_1.worldBossService.startHunt(characterId.toString());
            res.json({ code: 0, message: '开始围猎', data });
        }
        catch (error) {
            next(error);
        }
    }
    /**
     * Player info (rankings, participant data)
     */
    async playerInfo(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const data = await WorldBossService_1.worldBossService.getPlayerInfo(characterId.toString());
            res.json({ code: 0, message: '成功', data });
        }
        catch (error) {
            next(error);
        }
    }
    /**
     * Hunt tick - process one round of combat
     */
    async huntTick(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { playerState } = req.body;
            if (!playerState) {
                return res.status(400).json({ code: 1005, message: '缺少战斗状态', data: null });
            }
            const data = await WorldBossService_1.worldBossService.huntTick(characterId.toString(), playerState);
            res.json({ code: 0, message: '成功', data });
        }
        catch (error) {
            next(error);
        }
    }
    /**
     * Player revive
     */
    async revive(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const data = await WorldBossService_1.worldBossService.playerRevive(characterId.toString());
            res.json({ code: 0, message: '复活成功', data });
        }
        catch (error) {
            next(error);
        }
    }
    /**
     * Leave battlefield
     */
    async leave(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const data = await WorldBossService_1.worldBossService.leave(characterId.toString());
            res.json({ code: 0, message: '离开战场', data });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.WorldBossController = WorldBossController;
exports.worldBossController = new WorldBossController();
//# sourceMappingURL=WorldBossController.js.map