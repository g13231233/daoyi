"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireCharacter = requireCharacter;
const mongoose_1 = __importDefault(require("mongoose"));
const models_1 = require("../models");
const middleware_1 = require("../middleware");
/**
 * Look up a character by userId (from JWT token).
 * Throws AppError(2004, '角色不存在') if not found.
 * Returns the character document with the actual character._id.
 */
async function requireCharacter(userId) {
    if (!mongoose_1.default.Types.ObjectId.isValid(userId)) {
        throw new middleware_1.AppError(1005, '无效的用户ID');
    }
    const character = await models_1.Character.findOne({ userId: new mongoose_1.default.Types.ObjectId(userId) });
    if (!character)
        throw new middleware_1.AppError(2004, '角色不存在');
    return character;
}
//# sourceMappingURL=character.js.map