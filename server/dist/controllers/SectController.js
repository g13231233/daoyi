"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sectController = void 0;
const SectService_1 = require("../services/SectService");
const SectWorkshopService_1 = require("../services/SectWorkshopService");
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
    // ─── 宗门商店 ─────────────────────────────────────
    async shopList(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.query;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectService_1.sectService.getShopList(char._id, sectId);
            res.json({ code: 0, message: 'ok', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async buyShopItem(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, itemId } = req.body;
            if (!sectId || itemId === undefined)
                throw new middleware_1.AppError(1005, '缺少参数');
            const result = await SectService_1.sectService.buyShopItem(char._id, sectId, itemId, char.name);
            res.json({ code: 0, message: '购买成功', data: result });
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
    // ═════════════════════════════════════════════════════
    // 宗门工坊
    // ═════════════════════════════════════════════════════
    /** 工坊信息 */
    async workshopInfo(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId } = req.query;
            if (!sectId)
                throw new middleware_1.AppError(1005, '缺少宗门ID');
            const result = await SectWorkshopService_1.sectWorkshopService.getWorkshopInfo(sectId, char._id);
            res.json({ code: 0, message: 'ok', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    /** 设置工坊价格（仅宗主） */
    async workshopSetPrice(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, facility, price } = req.body;
            if (!sectId || !facility || price === undefined)
                throw new middleware_1.AppError(1005, '缺少参数');
            const result = await SectWorkshopService_1.sectWorkshopService.setPrice(sectId, char._id, facility, price);
            res.json({ code: 0, message: '设置成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    /** 升级工坊设施（仅宗主） */
    async workshopUpgrade(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, facility } = req.body;
            if (!sectId || !facility)
                throw new middleware_1.AppError(1005, '缺少参数');
            const result = await SectWorkshopService_1.sectWorkshopService.upgradeFacility(sectId, char._id, facility, char.name);
            res.json({ code: 0, message: '升级成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    /** 化灵台 - 分解装备 */
    async workshopDecompose(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, equipmentIds } = req.body;
            if (!sectId || !equipmentIds)
                throw new middleware_1.AppError(1005, '缺少参数');
            const result = await SectWorkshopService_1.sectWorkshopService.decompose(sectId, char._id, equipmentIds);
            res.json({ code: 0, message: '分解完成', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    /** 凝宝坛 - 合成功法（单次） */
    async workshopSynthesize(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, skillIds } = req.body;
            if (!sectId || !skillIds)
                throw new middleware_1.AppError(1005, '缺少参数');
            const result = await SectWorkshopService_1.sectWorkshopService.synthesize(sectId, char._id, skillIds);
            res.json({ code: 0, message: result.success ? '合成成功' : '合成失败', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    /** 凝宝坛 - 一键合成（勾选功法批量合成） */
    async workshopBatchSynthesize(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, skillIds } = req.body;
            if (!sectId || !skillIds)
                throw new middleware_1.AppError(1005, '缺少参数');
            const result = await SectWorkshopService_1.sectWorkshopService.batchSynthesize(sectId, char._id, skillIds);
            res.json({ code: 0, message: '一键合成完成', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    /** 淬灵鼎 - 强化装备 */
    async workshopEnhance(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, equipmentId } = req.body;
            if (!sectId || !equipmentId)
                throw new middleware_1.AppError(1005, '缺少参数');
            const result = await SectWorkshopService_1.sectWorkshopService.enhance(sectId, char._id, equipmentId);
            res.json({ code: 0, message: result.success ? '强化成功' : '强化失败', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    /** 绘符案 - 获取附魔材料列表 */
    async workshopEnchantMaterials(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const result = await SectWorkshopService_1.sectWorkshopService.getEnchantMaterials(char._id);
            res.json({ code: 0, message: 'ok', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    /** 绘符案 - 附魔装备 */
    async workshopEnchant(req, res, next) {
        try {
            const char = await this.getChar(req.user.userId);
            const { sectId, equipmentId, materialName } = req.body;
            if (!sectId || !equipmentId || !materialName)
                throw new middleware_1.AppError(1005, '缺少参数');
            const result = await SectWorkshopService_1.sectWorkshopService.enchant(sectId, char._id, equipmentId, materialName);
            res.json({ code: 0, message: '附魔成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.sectController = new SectController();
//# sourceMappingURL=SectController.js.map