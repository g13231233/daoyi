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
exports.WorldBossInstance = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const ParticipantSchema = new mongoose_1.Schema({
    characterId: { type: String, required: true },
    name: { type: String, required: true },
    realm: { type: String, required: true },
    totalDamage: { type: Number, default: 0 },
    reviveCount: { type: Number, default: 3 },
    enterCount: { type: Number, default: 0 },
    isInBattle: { type: Boolean, default: false },
    isHunting: { type: Boolean, default: false },
    isLastHit: { type: Boolean, default: false },
    joinedAt: { type: Date, default: Date.now },
    lastEnterAt: { type: Date, default: Date.now },
}, { _id: false });
const DamageRankSchema = new mongoose_1.Schema({
    rank: { type: Number, required: true },
    characterId: { type: String, required: true },
    name: { type: String, required: true },
    totalDamage: { type: Number, default: 0 },
}, { _id: false });
const WorldBossInstanceSchema = new mongoose_1.Schema({
    bossId: {
        type: String,
        required: true,
    },
    sessionId: {
        type: String,
        required: true,
        unique: true,
    },
    serverId: {
        type: String,
        required: true,
    },
    currentHp: { type: Number, required: true },
    maxHp: { type: Number, required: true },
    bossAttack: { type: Number, default: 0 },
    bossDefense: { type: Number, default: 0 },
    status: {
        type: String,
        enum: ['prepare', 'fighting', 'reward', 'cooldown'],
        default: 'prepare',
    },
    prepareStartTime: { type: Date, required: true },
    startTime: { type: Date, required: true },
    endTime: { type: Date },
    killStatus: { type: Boolean, default: false },
    participants: [ParticipantSchema],
    damageRanking: [DamageRankSchema],
}, { timestamps: true });
WorldBossInstanceSchema.index({ sessionId: 1 });
WorldBossInstanceSchema.index({ status: 1 });
exports.WorldBossInstance = mongoose_1.default.model('WorldBossInstance', WorldBossInstanceSchema);
//# sourceMappingURL=WorldBossInstance.js.map