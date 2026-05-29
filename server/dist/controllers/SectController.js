"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sectController = void 0;
const SectService_1 = require("../services/SectService");
const middleware_1 = require("../middleware");
const character_1 = require("../utils/character");
class SectController {
    // ─── Helper ──────────────────────────────────────
    async getChar(userId) {
        return (0, character_1.requireCharacter)(userId);
    }
    // ─── 宗门基础 ─────────────────────────────────────
    async list(req, res, next) {
        try {
            const { page = '1', pageSize = '20', search = '' } = req.query;
            const result = await SectService_1.sectService.getSectList(parseInt(page), parseInt(pageSize), search);
            res.json({ code: 0, message: 'ok', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async create(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { name } = req.body;
            if (!name || name.length < 2 || name.length > 8)
                throw new middleware_1.AppError(1005, '宗门名称需2-8个汉字');
            const result = await SectService_1.sectService.createSect(char._id, name, char.realm, char.spiritStones, char.name);
            res.json({ code: 0, message: '创建成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async info(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.query;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.getSectInfo(sectId, char._id);
            res.json({ code: 0, message: 'ok', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async apply(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.body;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.applyJoin(char._id, sectId, char.realm, char.name);
            res.json({ code: 0, message: '申请成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async approve(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, characterId } = req.body;
            if (!sectId || !characterId)
                throw new middleware_1.AppError(1005, '缺少参数');
            const result = await SectService_1.sectService.approveJoin(char._id, characterId, sectId, char.name);
            res.json({ code: 0, message: '已批准', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async leave(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const result = await SectService_1.sectService.leaveSect(char._id, char.name);
            res.json({ code: 0, message: '已退出宗门', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async kick(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, characterId } = req.body;
            if (!sectId || !characterId)
                throw new middleware_1.AppError(1005, '缺少参数');
            const result = await SectService_1.sectService.kickMember(char._id, characterId, sectId, char.name);
            res.json({ code: 0, message: '已踢出', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async transfer(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, characterId } = req.body;
            if (!sectId || !characterId)
                throw new middleware_1.AppError(1005, '缺少参数');
            const result = await SectService_1.sectService.transferLeader(char._id, characterId, sectId, char.name);
            res.json({ code: 0, message: '转让成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async dismiss(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.body;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.dismissSect(char._id, sectId, char.name);
            res.json({ code: 0, message: '宗门已解散', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    // ─── 宗门管理 ─────────────────────────────────────
    async upgrade(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.body;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.upgradeSect(char._id, sectId, char.name);
            res.json({ code: 0, message: '升级成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async facilityUpgrade(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, facility } = req.body;
            if (!sectId || !facility)
                throw new middleware_1.AppError(1005, '缺少参数');
            const result = await SectService_1.sectService.upgradeFacility(char._id, sectId, facility, char.name);
            res.json({ code: 0, message: '升级成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async declaration(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, text } = req.body;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.updateDeclaration(char._id, sectId, text);
            res.json({ code: 0, message: '更新成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async appoint(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, characterId, role } = req.body;
            if (!sectId || !characterId || !role)
                throw new middleware_1.AppError(1005, '缺少参数');
            const result = await SectService_1.sectService.appointRole(char._id, characterId, sectId, role, char.name);
            res.json({ code: 0, message: '任命成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async joinMode(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.body;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.toggleJoinMode(char._id, sectId);
            res.json({ code: 0, message: '切换成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async pendingApps(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.query;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.getPendingApplications(sectId, char._id);
            res.json({ code: 0, message: 'ok', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    // ─── 捐献与任务 ───────────────────────────────────
    async donate(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, amount } = req.body;
            if (!sectId || !amount)
                throw new middleware_1.AppError(1005, '缺少参数');
            const result = await SectService_1.sectService.donate(char._id, sectId, amount, char.name, char.spiritStones);
            res.json({ code: 0, message: '捐献成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async missions(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.query;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.getMissions(char._id, sectId);
            res.json({ code: 0, message: 'ok', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async claimMission(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, missionId } = req.body;
            if (!sectId || missionId === undefined)
                throw new middleware_1.AppError(1005, '缺少参数');
            const result = await SectService_1.sectService.claimMission(char._id, sectId, missionId);
            res.json({ code: 0, message: '领取成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    // ─── 签到 ─────────────────────────────────────────
    async checkIn(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.body;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.checkIn(char._id, sectId, char.name);
            res.json({ code: 0, message: '签到成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async checkInStatus(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.query;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.getCheckInStatus(char._id, sectId);
            res.json({ code: 0, message: 'ok', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    // ─── 宗门日志 ─────────────────────────────────────
    async logs(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, page = '1', pageSize = '20' } = req.query;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.getLogs(sectId, char._id, parseInt(page), parseInt(pageSize));
            res.json({ code: 0, message: 'ok', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    // ─── 弹劾 ─────────────────────────────────────────
    async impeach(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.body;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.initiateImpeachment(char._id, sectId, char.name);
            res.json({ code: 0, message: '弹劾已发起', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async voteImpeach(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, vote } = req.body;
            if (!sectId || !vote)
                throw new middleware_1.AppError(1005, '缺少参数');
            const result = await SectService_1.sectService.voteImpeachment(char._id, sectId, vote, char.name);
            res.json({ code: 0, message: '投票成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    // ─── 妖兽 ─────────────────────────────────────────
    async beast(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.query;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.getOrGenerateBeast(char._id, sectId);
            res.json({ code: 0, message: 'ok', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async challengeBeast(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.body;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.challengeBeast(char._id, sectId, char.totalPower || 0);
            res.json({ code: 0, message: '挑战完成', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async beastRankings(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.query;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.getBeastRankings(char._id, sectId);
            res.json({ code: 0, message: 'ok', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    // ─── 宗门战 ───────────────────────────────────────
    async warSignup(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.body;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.signupWar(char._id, sectId, char.name);
            res.json({ code: 0, message: '报名成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async warStatus(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.query;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.getWarStatus(char._id, sectId);
            res.json({ code: 0, message: 'ok', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    // ─── 排行榜 ───────────────────────────────────────
    async leaderboard(req, res, next) {
        try {
            const result = await SectService_1.sectService.getPrestigeLeaderboard();
            res.json({ code: 0, message: 'ok', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    // ─── 藏经阁 ───────────────────────────────────────
    async exchangeSkill(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, cost } = req.body;
            if (!sectId || !cost)
                throw new middleware_1.AppError(1005, '缺少参数');
            const result = await SectService_1.sectService.exchangeSkill(char._id, sectId, cost);
            res.json({ code: 0, message: '兑换成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async meditate(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.body;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.meditate(char._id, sectId);
            res.json({ code: 0, message: '参悟成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async sutraDraw(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.body;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.sutraDraw(char._id, sectId);
            res.json({ code: 0, message: '抽取成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    // ─── 我的宗门信息 ─────────────────────────────────
    async mySect(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const result = await SectService_1.sectService.getMySect(char._id);
            res.json({ code: 0, message: 'ok', data: result });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.sectController = new SectController();
//# sourceMappingURL=SectController.js.map