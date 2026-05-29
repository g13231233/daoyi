"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authService = exports.AuthService = void 0;
const models_1 = require("../models");
const utils_1 = require("../utils");
const middleware_1 = require("../middleware");
const LOCK_THRESHOLD = 5;
const LOCK_DURATION_MINUTES = 15;
class AuthService {
    async getNextUid() {
        const counter = await models_1.Counter.findByIdAndUpdate('uid', { $inc: { seq: 1 } }, { new: true, upsert: true });
        return counter.seq;
    }
    async register(username, password, contact = '') {
        // Check if username exists
        const existingUser = await models_1.User.findOne({ username: username.toLowerCase() });
        if (existingUser) {
            throw new middleware_1.AppError(1001, '用户名已存在');
        }
        // Create user
        const hashedPassword = await (0, utils_1.hashPassword)(password);
        const uid = await this.getNextUid();
        const user = new models_1.User({
            username: username.toLowerCase(),
            password: hashedPassword,
            uid,
            contact,
        });
        await user.save();
        // Generate token
        const token = (0, utils_1.signToken)({ userId: user._id.toString(), username: user.username, role: user.role });
        return {
            token,
            userId: user._id.toString(),
            uid,
            role: user.role,
            hasCharacter: false,
        };
    }
    async login(username, password) {
        const user = await models_1.User.findOne({ username: username.toLowerCase() });
        if (!user) {
            throw new middleware_1.AppError(1002, '用户名或密码错误');
        }
        // Check if account is locked
        if (user.lockedUntil && user.lockedUntil > new Date()) {
            throw new middleware_1.AppError(1003, '账号已被锁定，请15分钟后再试');
        }
        // Verify password
        const isPasswordValid = await (0, utils_1.comparePassword)(password, user.password);
        if (!isPasswordValid) {
            user.loginAttempts += 1;
            if (user.loginAttempts >= LOCK_THRESHOLD) {
                user.lockedUntil = new Date(Date.now() + LOCK_DURATION_MINUTES * 60 * 1000);
            }
            await user.save();
            throw new middleware_1.AppError(1002, '用户名或密码错误');
        }
        // Reset login attempts on successful login
        user.loginAttempts = 0;
        user.lockedUntil = null;
        // Assign uid for legacy users who don't have one
        if (!user.uid) {
            user.uid = await this.getNextUid();
        }
        await user.save();
        // Check if character exists
        const character = await models_1.Character.findOne({ userId: user._id });
        const token = (0, utils_1.signToken)({ userId: user._id.toString(), username: user.username, role: user.role });
        return {
            token,
            userId: user._id.toString(),
            uid: user.uid,
            role: user.role,
            hasCharacter: !!character,
            characterName: character?.name || null,
        };
    }
    async forgotPassword(username, contact, newPassword) {
        const user = await models_1.User.findOne({ username: username.toLowerCase() });
        if (!user) {
            throw new middleware_1.AppError(1002, '用户名不存在');
        }
        // Verify contact matches
        if (!user.contact || user.contact !== contact) {
            throw new middleware_1.AppError(1006, '预留联系方式不匹配');
        }
        // Validate new password
        if (!newPassword || newPassword.length < 6 || newPassword.length > 20) {
            throw new middleware_1.AppError(1005, '新密码需要6-20位');
        }
        // Update password
        const hashedPassword = await (0, utils_1.hashPassword)(newPassword);
        user.password = hashedPassword;
        user.loginAttempts = 0;
        user.lockedUntil = null;
        await user.save();
        return { message: '密码修改成功' };
    }
}
exports.AuthService = AuthService;
exports.authService = new AuthService();
//# sourceMappingURL=AuthService.js.map