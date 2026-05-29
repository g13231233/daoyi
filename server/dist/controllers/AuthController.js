"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authController = exports.AuthController = void 0;
const services_1 = require("../services");
class AuthController {
    async register(req, res, next) {
        try {
            const { username, password, contact } = req.body;
            // Basic validation
            if (!username || username.length < 4 || username.length > 16) {
                return res.status(400).json({ code: 1005, message: '用户名需要4-16位', data: null });
            }
            if (!password || password.length < 6 || password.length > 20) {
                return res.status(400).json({ code: 1005, message: '密码需要6-20位', data: null });
            }
            const result = await services_1.authService.register(username, password, contact);
            res.json({ code: 0, message: '注册成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async login(req, res, next) {
        try {
            const { username, password } = req.body;
            if (!username || !password) {
                return res.status(400).json({ code: 1005, message: '用户名和密码不能为空', data: null });
            }
            const result = await services_1.authService.login(username, password);
            res.json({ code: 0, message: '登录成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async forgotPassword(req, res, next) {
        try {
            const { username, contact, newPassword } = req.body;
            if (!username || !contact || !newPassword) {
                return res.status(400).json({ code: 1005, message: '请填写所有字段', data: null });
            }
            const result = await services_1.authService.forgotPassword(username, contact, newPassword);
            res.json({ code: 0, message: '密码修改成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.AuthController = AuthController;
exports.authController = new AuthController();
//# sourceMappingURL=AuthController.js.map