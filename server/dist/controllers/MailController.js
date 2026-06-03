"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mailController = exports.MailController = void 0;
const services_1 = require("../services");
const utils_1 = require("../utils");
class MailController {
    async list(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const result = await services_1.mailService.listMails(characterId);
            res.json({ code: 0, message: '成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async claim(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { id } = req.params;
            const result = await services_1.mailService.claimMail(characterId, id);
            res.json({ code: 0, message: '领取成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async claimAll(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const result = await services_1.mailService.claimAllMail(characterId);
            res.json({ code: 0, message: '一键领取成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async delete(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { id } = req.params;
            const result = await services_1.mailService.deleteMail(characterId, id);
            res.json({ code: 0, message: '删除成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async deleteRead(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const result = await services_1.mailService.deleteReadMails(characterId);
            res.json({ code: 0, message: '删除成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async markRead(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { id } = req.params;
            const result = await services_1.mailService.markMailRead(characterId, id);
            res.json({ code: 0, message: '成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async markAllRead(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const result = await services_1.mailService.markAllMailRead(characterId);
            res.json({ code: 0, message: '全部标记已读', data: result });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.MailController = MailController;
exports.mailController = new MailController();
//# sourceMappingURL=MailController.js.map