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
exports.SectMember = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const SectMemberSchema = new mongoose_1.Schema({
    sectId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Sect', required: true },
    characterId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Character', required: true, unique: true },
    role: {
        type: String,
        enum: ['leader', 'elder', 'elite', 'member'],
        default: 'member',
    },
    contribution: { type: Number, default: 0 },
    weekContribution: { type: Number, default: 0 },
    joinedAt: { type: Date, default: Date.now },
    lastActiveAt: { type: Date, default: Date.now },
    dailyCheckInDate: { type: String, default: null },
    warReady: { type: Boolean, default: false },
    leftAt: { type: Date, default: null },
}, { timestamps: true });
SectMemberSchema.index({ sectId: 1, characterId: 1 }, { unique: true });
// characterId unique index is created by unique:true on the field
exports.SectMember = mongoose_1.default.model('SectMember', SectMemberSchema);
//# sourceMappingURL=SectMember.js.map