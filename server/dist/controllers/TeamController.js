"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.teamController = exports.TeamController = void 0;
const TeamService_1 = require("../services/TeamService");
const utils_1 = require("../utils");
class TeamController {
    async create(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { mapId } = req.body;
            const result = await TeamService_1.teamService.createTeam(characterId, mapId);
            res.json({ code: 0, message: '队伍创建成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async info(req, res, next) {
        try {
            const { id } = req.params;
            const result = await TeamService_1.teamService.getTeamInfo(id);
            res.json({ code: 0, message: '成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async current(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const result = await TeamService_1.teamService.getCurrentTeam(characterId);
            res.json({ code: 0, message: '成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async list(req, res, next) {
        try {
            const mapId = req.query.mapId ? parseInt(req.query.mapId) : undefined;
            const result = await TeamService_1.teamService.listTeams(mapId);
            res.json({ code: 0, message: '成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async join(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { teamId } = req.body;
            const result = await TeamService_1.teamService.joinTeam(characterId, teamId);
            res.json({ code: 0, message: '加入成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async leave(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { teamId } = req.body;
            const result = await TeamService_1.teamService.leaveTeam(characterId, teamId);
            res.json({ code: 0, message: '退出成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async startBattle(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { teamId } = req.body;
            const result = await TeamService_1.teamService.startBattle(characterId, teamId);
            res.json({ code: 0, message: result.victory ? '战斗胜利' : '战斗失败', data: result });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.TeamController = TeamController;
exports.teamController = new TeamController();
//# sourceMappingURL=TeamController.js.map