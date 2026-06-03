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
exports.Attribute = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const AttributeSchema = new mongoose_1.Schema({
    characterId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'Character',
        required: true,
        unique: true,
    },
    base: {
        hp: { type: Number, default: 100 },
        attack: { type: Number, default: 20 },
        skill: { type: Number, default: 20 },
        defense: { type: Number, default: 10 },
        critRate: { type: Number, default: 5 },
        critDmg: { type: Number, default: 150 },
        dodge: { type: Number, default: 5 },
        speed: { type: Number, default: 1.0 },
        hit: { type: Number, default: 5 },
        fortune: { type: Number, default: 5 },
        lifeSteal: { type: Number, default: 0 },
        controlImmune: { type: Number, default: 0 },
        block: { type: Number, default: 0 },
        thorns: { type: Number, default: 0 },
        penetrate: { type: Number, default: 0 },
        healAmplify: { type: Number, default: 0 },
    },
    equipment: {
        hp: { type: Number, default: 0 },
        attack: { type: Number, default: 0 },
        skill: { type: Number, default: 0 },
        defense: { type: Number, default: 0 },
        critRate: { type: Number, default: 0 },
        critDmg: { type: Number, default: 0 },
        dodge: { type: Number, default: 0 },
        speed: { type: Number, default: 0 },
        hit: { type: Number, default: 0 },
        fortune: { type: Number, default: 0 },
        lifeSteal: { type: Number, default: 0 },
        controlImmune: { type: Number, default: 0 },
        block: { type: Number, default: 0 },
        thorns: { type: Number, default: 0 },
        penetrate: { type: Number, default: 0 },
        healAmplify: { type: Number, default: 0 },
    },
    setBonus: {
        hp: { type: Number, default: 0 },
        attack: { type: Number, default: 0 },
        skill: { type: Number, default: 0 },
        defense: { type: Number, default: 0 },
        critRate: { type: Number, default: 0 },
        critDmg: { type: Number, default: 0 },
        dodge: { type: Number, default: 0 },
        speed: { type: Number, default: 0 },
        hit: { type: Number, default: 0 },
        fortune: { type: Number, default: 0 },
        lifeSteal: { type: Number, default: 0 },
        controlImmune: { type: Number, default: 0 },
        block: { type: Number, default: 0 },
        thorns: { type: Number, default: 0 },
        penetrate: { type: Number, default: 0 },
        healAmplify: { type: Number, default: 0 },
    },
    skillPercent: {
        hp: { type: Number, default: 0 },
        attack: { type: Number, default: 0 },
        skill: { type: Number, default: 0 },
        defense: { type: Number, default: 0 },
        critRate: { type: Number, default: 0 },
        critDmg: { type: Number, default: 0 },
        dodge: { type: Number, default: 0 },
        speed: { type: Number, default: 0 },
        hit: { type: Number, default: 0 },
        fortune: { type: Number, default: 0 },
        lifeSteal: { type: Number, default: 0 },
        controlImmune: { type: Number, default: 0 },
        block: { type: Number, default: 0 },
        thorns: { type: Number, default: 0 },
        penetrate: { type: Number, default: 0 },
        healAmplify: { type: Number, default: 0 },
        all: { type: Number, default: 0 },
    },
    pillBuff: {
        expBoost: { type: Number, default: 0 },
        hpRegen: { type: Number, default: 0 },
        attackBoost: { type: Number, default: 0 },
        defenseBoost: { type: Number, default: 0 },
        skillBoost: { type: Number, default: 0 },
        allStatsBoostPct: { type: Number, default: 0 },
    },
}, {
    timestamps: true,
});
exports.Attribute = mongoose_1.default.model('Attribute', AttributeSchema);
//# sourceMappingURL=Attribute.js.map