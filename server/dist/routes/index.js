"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = __importDefault(require("./auth"));
const character_1 = __importDefault(require("./character"));
const game_1 = __importDefault(require("./game"));
const title_1 = __importDefault(require("./title"));
const sect_1 = __importDefault(require("./sect"));
const admin_1 = __importDefault(require("./admin"));
const router = (0, express_1.Router)();
router.use('/auth', auth_1.default);
router.use('/character', character_1.default);
router.use('/game', game_1.default);
router.use('/title', title_1.default);
router.use('/sect', sect_1.default);
router.use('/admin', admin_1.default);
exports.default = router;
//# sourceMappingURL=index.js.map