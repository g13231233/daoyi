import mongoose, { Document } from 'mongoose';
export interface IMarketListing extends Document {
    sellerId: mongoose.Types.ObjectId;
    sellerName: string;
    buyerId?: mongoose.Types.ObjectId;
    buyerName?: string;
    itemType: 'equipment' | 'skill' | 'pill' | 'material' | 'item';
    itemId: string;
    itemData: Record<string, any>;
    quantity: number;
    price: number;
    status: 'active' | 'sold' | 'cancelled';
    createdAt: Date;
    updatedAt: Date;
}
export declare const MarketListing: mongoose.Model<IMarketListing, {}, {}, {}, mongoose.Document<unknown, {}, IMarketListing, {}, {}> & IMarketListing & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=MarketListing.d.ts.map