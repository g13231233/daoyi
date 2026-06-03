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
exports.Equipment = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const game_1 = require("../types/game");
const EquipmentSchema = new mongoose_1.Schema({
    characterId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'Character',
        required: true,
    },
    equipSlot: {
        type: Number,
        required: true,
        min: 0,
        max: 7,
    },
    slotName: {
        type: String,
        required: true,
    },
    quality: {
        type: String,
        required: true,
        enum: ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色'],
    },
    setName: {
        type: String,
        required: true,
    },
    baseAttr: {
        hp: { type: Number, default: 0 },
        attack: { type: Number, default: 0 },
        skill: { type: Number, default: 0 },
        defense: { type: Number, default: 0 },
        dodge: { type: Number, default: 0 },
    },
    affixes: [{
            type: { type: String, required: true },
            value: { type: Number, required: true },
        }],
    enchant: {
        type: { type: String },
        value: { type: Number },
        label: { type: String },
    },
    isEquipped: {
        type: Boolean,
        default: false,
    },
    enhanceLevel: {
        type: Number,
        default: 0,
        min: 0,
        max: 20,
    },
    locked: {
        type: Boolean,
        default: false,
    },
}, {
    timestamps: true,
});
EquipmentSchema.index({ characterId: 1 });
EquipmentSchema.index({ characterId: 1, isEquipped: 1 });
// Virtual: real equipment piece name
EquipmentSchema.virtual('itemName').get(function () {
    const baseName = (0, game_1.stripSetQuality)(this.setName);
    const names = game_1.EQUIPMENT_PIECE_NAMES[baseName];
    if (!names)
        return `${baseName.replace('套装', '')}${this.slotName}`;
    // If slotName is already a known piece name (e.g. "混沌剑"), return directly
    const knownPieceNames = new Set(Object.values(names));
    if (knownPieceNames.has(this.slotName))
        return this.slotName;
    // Try direct lookup (for records stored with internal slot names)
    if (names[this.slotName])
        return names[this.slotName];
    // Map display slot names (e.g. '头冠') to internal keys (e.g. '头部')
    const SLOT_DISPLAY_TO_INTERNAL = {
        '武器': '武器', '头冠': '头部', '胸甲': '胸部',
        '手套': '手部', '护腿': '腿部', '战靴': '脚部',
        '法器': '法器', '披风': '披风',
    };
    const internalKey = SLOT_DISPLAY_TO_INTERNAL[this.slotName];
    if (internalKey && names[internalKey])
        return names[internalKey];
    // Fallback for unknown combinations
    return `${baseName.replace('套装', '')}${this.slotName}`;
});
// Include virtuals in JSON output
EquipmentSchema.set('toJSON', { virtuals: true });
EquipmentSchema.set('toObject', { virtuals: true });
exports.Equipment = mongoose_1.default.model('Equipment', EquipmentSchema);
//# sourceMappingURL=Equipment.js.map