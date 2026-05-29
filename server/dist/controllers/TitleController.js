"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.titleController = exports.TitleController = void 0;
const TitleService_1 = require("../services/TitleService");
const models_1 = require("../models");
class TitleController {
    /**
     * GET /api/title/list — 全部称号配置（含已拥有/未拥有状态）
     */
    async list(req, res, next) {
        try {
            const character = await models_1.Character.findOne({ userId: req.user.userId });
            if (!character) {
                res.json({ code: 2004, message: '角色不存在', data: null });
                return;
            }
            const data = await TitleService_1.titleService.getAllTitleStatus(character._id);
            res.json({ code: 0, message: 'ok', data });
        }
        catch (error) {
            next(error);
        }
    }
    /**
     * GET /api/title/owned — 玩家已拥有称号列表
     */
    async owned(req, res, next) {
        try {
            const character = await models_1.Character.findOne({ userId: req.user.userId });
            if (!character) {
                res.json({ code: 2004, message: '角色不存在', data: null });
                return;
            }
            const data = await TitleService_1.titleService.getOwnedTitles(character._id);
            res.json({ code: 0, message: 'ok', data });
        }
        catch (error) {
            next(error);
        }
    }
    /**
     * POST /api/title/activate — 激活称号
     */
    async activate(req, res, next) {
        try {
            const { titleId } = req.body;
            if (!titleId) {
                res.json({ code: 4001, message: '缺少称号ID', data: null });
                return;
            }
            const character = await models_1.Character.findOne({ userId: req.user.userId });
            if (!character) {
                res.json({ code: 2004, message: '角色不存在', data: null });
                return;
            }
            const data = await TitleService_1.titleService.activateTitle(character._id, titleId);
            res.json({ code: 0, message: '称号已激活', data });
        }
        catch (error) {
            next(error);
        }
    }
    /**
     * POST /api/title/deactivate — 解除激活称号
     */
    async deactivate(req, res, next) {
        try {
            const character = await models_1.Character.findOne({ userId: req.user.userId });
            if (!character) {
                res.json({ code: 2004, message: '角色不存在', data: null });
                return;
            }
            await TitleService_1.titleService.deactivateTitle(character._id);
            res.json({ code: 0, message: '称号已解除', data: null });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.TitleController = TitleController;
exports.titleController = new TitleController();
//# sourceMappingURL=TitleController.js.map