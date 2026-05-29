"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.redemptionCodeController = exports.RedemptionCodeController = void 0;
const services_1 = require("../services");
const character_1 = require("../utils/character");
class RedemptionCodeController {
    async redeem(req, res, next) {
        try {
            const characterId = (await (0, character_1.requireCharacter)(req.user.userId))._id;
            const { code } = req.body;
            if (!code || typeof code !== 'string') {
                res.status(400).json({ code: 6000, message: '请输入兑换码', data: null });
                return;
            }
            const result = await services_1.redemptionCodeService.redeemCode(characterId, code.trim());
            res.json({ code: 0, message: '兑换成功，奖励已发送至邮箱', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async generate(req, res, next) {
        try {
            const { code, rewards, maxUses, expiresAt } = req.body;
            if (!rewards || !Array.isArray(rewards) || rewards.length === 0) {
                res.status(400).json({ code: 6010, message: '请添加至少一个奖励', data: null });
                return;
            }
            if (!expiresAt) {
                res.status(400).json({ code: 6011, message: '请设置过期时间', data: null });
                return;
            }
            const finalCode = code && typeof code === 'string' && code.trim()
                ? code.trim()
                : this.generateRandomCode();
            const result = await services_1.redemptionCodeService.generateCode(req.user.userId, { code: finalCode, rewards, maxUses: maxUses || 1, expiresAt: new Date(expiresAt) });
            res.json({ code: 0, message: '兑换码生成成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async getItems(req, res, next) {
        try {
            const result = await services_1.redemptionCodeService.getItemOptions();
            res.json({ code: 0, data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async list(req, res, next) {
        try {
            const page = Math.max(1, parseInt(req.query.page) || 1);
            const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize) || 50));
            const result = await services_1.redemptionCodeService.listCodes(page, pageSize);
            res.json({ code: 0, data: result });
        }
        catch (error) {
            next(error);
        }
    }
    generateRandomCode() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let code = '';
        for (let i = 0; i < 8; i++) {
            code += chars[Math.floor(Math.random() * chars.length)];
        }
        return code;
    }
}
exports.RedemptionCodeController = RedemptionCodeController;
exports.redemptionCodeController = new RedemptionCodeController();
//# sourceMappingURL=RedemptionCodeController.js.map