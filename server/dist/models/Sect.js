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
exports.Sect = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const SectSchema = new mongoose_1.Schema({
    name: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        minlength: 2,
        maxlength: 8,
    },
    level: { type: Number, default: 1, min: 1, max: 10 },
    exp: { type: Number, default: 0 },
    spiritStones: { type: Number, default: 0 },
    prestige: { type: Number, default: 0 },
    joinMode: { type: String, enum: ['approval', 'direct'], default: 'approval' },
    leaderId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Character', required: true },
    declaration: { type: String, default: '', maxlength: 100 },
    facilities: {
        spiritualVein: { type: Number, default: 1, min: 1, max: 10 },
    },
    workshop: {
        decomposition: { level: { type: Number, default: 1, min: 1, max: 10 }, price: { type: Number, default: 100 } },
        synthesis: { level: { type: Number, default: 1, min: 1, max: 10 }, price: { type: Number, default: 200 } },
        enhance: { level: { type: Number, default: 1, min: 1, max: 10 }, price: { type: Number, default: 300 } },
        enchant: { level: { type: Number, default: 1, min: 1, max: 10 }, price: { type: Number, default: 500 } },
    },
    maxMembers: { type: Number, default: 15 },
    pendingApplications: [{ type: mongoose_1.Schema.Types.ObjectId, ref: 'Character' }],
    impeachment: {
        type: {
            initiatorId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Character', required: true },
            startedAt: { type: Date, required: true },
            votesFor: [{ type: mongoose_1.Schema.Types.ObjectId, ref: 'Character' }],
            votesAgainst: [{ type: mongoose_1.Schema.Types.ObjectId, ref: 'Character' }],
        },
        required: false,
    },
}, { timestamps: true });
// Index is created by unique:true on the name field above
exports.Sect = mongoose_1.default.model('Sect', SectSchema);
//# sourceMappingURL=Sect.js.map