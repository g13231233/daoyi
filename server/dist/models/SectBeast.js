"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.SectBeast = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const BeastChallengeSchema = new mongoose_1.Schema({
    characterId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Character', required: true },
    damage: { type: Number, default: 0 },
    challengeDate: { type: Date, default: Date.now },
}, { _id: false });
const SectBeastSchema = new mongoose_1.Schema({
    sectId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Sect', required: true },
    weekId: { type: String, required: true },
    name: { type: String, required: true },
    maxHp: { type: Number, required: true },
    currentHp: { type: Number, required: true },
    isDefeated: { type: Boolean, default: false },
    challenges: [BeastChallengeSchema],
    generatedAt: { type: Date, default: Date.now },
}, { timestamps: true });
SectBeastSchema.index({ sectId: 1, weekId: 1 }, { unique: true });
exports.SectBeast = mongoose_1.default.model('SectBeast', SectBeastSchema);
//# sourceMappingURL=SectBeast.js.map