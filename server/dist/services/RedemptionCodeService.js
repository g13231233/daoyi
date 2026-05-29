"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.redemptionCodeService = exports.RedemptionCodeService = void 0;
const models_1 = require("../models");
const middleware_1 = require("../middleware");
const game_1 = require("../types/game");
const MailService_1 = require("./MailService");
class RedemptionCodeService {
    async redeemCode(characterId, code) {
        const doc = await models_1.RedemptionCode.findOne({ code: code.toUpperCase() });
        if (!doc)
            throw new middleware_1.AppError(6001, '兑换码不存在');
        if (doc.expiresAt < new Date())
            throw new middleware_1.AppError(6002, '兑换码已过期');
        if (doc.usedBy.some(id => id.equals(characterId))) {
            throw new middleware_1.AppError(6003, '该兑换码已使用过');
        }
        if (doc.usedCount >= doc.maxUses)
            throw new middleware_1.AppError(6004, '兑换码已达使用上限');
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(6005, '角色不存在');
        // Send rewards via mail instead of direct application
        const attachments = doc.rewards.map(r => ({
            type: r.type,
            itemId: r.itemId,
            name: r.name,
            quantity: r.quantity,
            quality: r.quality,
        }));
        await MailService_1.mailService.sendMail(characterId, '兑换码奖励', `恭喜！您已成功兑换仙令【${doc.code}】，附件奖励请查收。`, attachments);
        doc.usedBy.push(characterId);
        doc.usedCount += 1;
        await doc.save();
        return {
            rewards: doc.rewards,
        };
    }
    async generateCode(adminId, data) {
        const doc = new models_1.RedemptionCode({
            code: data.code.toUpperCase(),
            rewards: data.rewards,
            maxUses: data.maxUses || 1,
            expiresAt: data.expiresAt,
            createdBy: adminId,
        });
        await doc.save();
        return doc;
    }
    async listCodes(page = 1, pageSize = 50) {
        const skip = (page - 1) * pageSize;
        const [items, total] = await Promise.all([
            models_1.RedemptionCode.find()
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(pageSize)
                .lean(),
            models_1.RedemptionCode.countDocuments(),
        ]);
        return { items, total, page, pageSize };
    }
    async getItemOptions() {
        const materials = [
            { name: '灵石', defaultQuantity: 1000 },
            { name: '灵铁', defaultQuantity: 1 },
        ];
        const pills = Object.keys(game_1.PILL_CONFIG).map(name => ({
            name,
            defaultQuantity: 1,
        }));
        const skills = Object.keys(game_1.ALL_SKILLS).map(name => ({
            name,
            defaultQuantity: 1,
        }));
        const items = game_1.ITEM_TYPES.map(name => ({
            name,
            defaultQuantity: 1,
        }));
        return { material: materials, pill: pills, skill: skills, item: items };
    }
}
exports.RedemptionCodeService = RedemptionCodeService;
exports.redemptionCodeService = new RedemptionCodeService();
//# sourceMappingURL=RedemptionCodeService.js.map