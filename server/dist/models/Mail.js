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
exports.Mail = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const MailSchema = new mongoose_1.Schema({
    characterId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'Character',
        required: true,
    },
    sender: {
        type: String,
        default: '系统',
    },
    title: {
        type: String,
        required: true,
    },
    content: {
        type: String,
        default: '',
    },
    attachments: [{
            type: { type: String, required: true },
            itemId: String,
            name: String,
            quantity: { type: Number, default: 1 },
            quality: String,
            itemData: mongoose_1.Schema.Types.Mixed,
        }],
    isRead: {
        type: Boolean,
        default: false,
    },
    isClaimed: {
        type: Boolean,
        default: false,
    },
    expiredAt: {
        type: Date,
        default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    },
}, {
    timestamps: true,
});
MailSchema.index({ characterId: 1 });
MailSchema.index({ characterId: 1, expiredAt: 1 });
// TTL index: MongoDB auto-deletes expired mails
MailSchema.index({ expiredAt: 1 }, { expireAfterSeconds: 0 });
exports.Mail = mongoose_1.default.model('Mail', MailSchema);
//# sourceMappingURL=Mail.js.map