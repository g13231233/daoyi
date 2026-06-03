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
exports.Character = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const CharacterSchema = new mongoose_1.Schema({
    userId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        unique: true,
    },
    name: {
        type: String,
        required: true,
        unique: true,
        trim: true,
    },
    gender: {
        type: String,
        enum: ['male', 'female'],
        required: true,
    },
    realm: {
        type: String,
        default: '练气',
    },
    realmLevel: {
        type: Number,
        default: 1,
        min: 1,
        max: 9,
    },
    exp: {
        type: Number,
        default: 0,
    },
    stamina: {
        type: Number,
        default: 200,
        min: 0,
    },
    maxStamina: {
        type: Number,
        default: 200,
    },
    staminaPillUsed: {
        type: Number,
        default: 0,
    },
    spiritStones: {
        type: Number,
        default: 0,
    },
    bagCapacity: {
        type: Number,
        default: 100,
    },
    bagExpandCount: {
        type: Number,
        default: 0,
    },
    currentHp: {
        type: Number,
        default: 100,
    },
    maxHp: {
        type: Number,
        default: 100,
    },
    totalPower: {
        type: Number,
        default: 0,
    },
    skillSchemeIndex: {
        type: Number,
        default: 1,
    },
    equippedSkills: [{
            type: mongoose_1.Schema.Types.ObjectId,
            ref: 'Skill',
        }],
    isCultivating: {
        type: Boolean,
        default: false,
    },
    cultivationStartedAt: {
        type: Date,
        default: null,
    },
    lastOnlineAt: {
        type: Date,
        default: Date.now,
    },
    offlineExp: {
        type: Number,
        default: 0,
    },
    pillBuffs: [{
            pillId: { type: String, required: true },
            name: { type: String, required: true },
            type: { type: String, enum: ['持续', '即时', '特殊', 'sect_meditate'], required: true },
            effect: { type: mongoose_1.Schema.Types.Mixed, default: {} },
            expiresAt: { type: Date, required: true },
        }],
    pillInventory: { type: Map, of: Number, default: {} },
    materialInventory: { type: Map, of: Number, default: {} },
    heavenTokens: { type: Number, default: 0 },
    arenaPoints: { type: Number, default: 0 },
    daoYiOccupyCount: { type: Number, default: 0 },
    jade: { type: Number, default: 0 },
    consecutiveFailures: { type: Number, default: 0 },
    carbon: { type: Number, default: 0 },
    breakthroughCooldownUntil: { type: Date, default: null },
    isInBattle: { type: Boolean, default: false },
    shield: { type: Number, default: 0 },
    avatar: { type: String, default: null },
    activeTitle: { type: String, default: null },
    nameEffect: { type: String, default: '' },
    cardType: { type: String, enum: ['none', 'monthly', 'quarterly', 'yearly'], default: 'none' },
    monthlyCardExpiresAt: { type: Date, default: null },
    marketSlots: { type: Number, default: 1, min: 1, max: 20 },
    marketExpandCount: { type: Number, default: 0 },
    dailyMarketSpent: { type: Number, default: 0 },
    dailyMarketDate: { type: Date, default: null },
    sectId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Sect', default: null },
    sectLeaveAt: { type: Date, default: null },
    skillPoints: { type: Number, default: 0 },
    skillTree: { type: Map, of: Number, default: {} },
    isAdventuring: { type: Boolean, default: false },
    adventureStartedAt: { type: Date, default: null },
    adventureItems: [{
            type: { type: String, enum: ['equipment', 'pill', 'skill', 'material', 'item'], required: true },
            itemId: { type: String, default: '' },
            name: { type: String, required: true },
            quantity: { type: Number, default: 1 },
            quality: String,
            data: mongoose_1.Schema.Types.Mixed,
        }],
    adventureLog: [{
            timestamp: { type: Date, required: true },
            timeLabel: { type: String, required: true },
            location: { type: String, required: true },
            title: { type: String, required: true },
            description: { type: String, required: true },
            rewards: {
                exp: Number,
                spiritStones: Number,
                items: [String],
            },
            eventType: { type: String, required: true },
        }],
}, {
    timestamps: true,
});
exports.Character = mongoose_1.default.model('Character', CharacterSchema);
//# sourceMappingURL=Character.js.map