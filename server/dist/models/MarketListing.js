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
exports.MarketListing = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const MarketListingSchema = new mongoose_1.Schema({
    sellerId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'Character',
        required: true,
    },
    sellerName: {
        type: String,
        required: true,
    },
    buyerId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'Character',
    },
    buyerName: {
        type: String,
    },
    itemType: {
        type: String,
        enum: ['equipment', 'skill', 'pill', 'material', 'item'],
        required: true,
    },
    itemId: {
        type: String,
        required: true,
    },
    itemData: {
        type: mongoose_1.Schema.Types.Mixed,
        default: {},
    },
    quantity: {
        type: Number,
        default: 1,
        min: 1,
    },
    price: {
        type: Number,
        required: true,
        min: 1,
    },
    status: {
        type: String,
        enum: ['active', 'sold', 'cancelled'],
        default: 'active',
        index: true,
    },
}, {
    timestamps: true,
});
MarketListingSchema.index({ status: 1, createdAt: -1 });
MarketListingSchema.index({ sellerId: 1, status: 1 });
MarketListingSchema.index({ itemType: 1, status: 1 });
exports.MarketListing = mongoose_1.default.model('MarketListing', MarketListingSchema);
//# sourceMappingURL=MarketListing.js.map