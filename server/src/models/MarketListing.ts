import mongoose, { Schema, Document } from 'mongoose';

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

const MarketListingSchema = new Schema<IMarketListing>(
  {
    sellerId: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      required: true,
    },
    sellerName: {
      type: String,
      required: true,
    },
    buyerId: {
      type: Schema.Types.ObjectId,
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
      type: Schema.Types.Mixed,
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
  },
  {
    timestamps: true,
  }
);

MarketListingSchema.index({ status: 1, createdAt: -1 });
MarketListingSchema.index({ sellerId: 1, status: 1 });
MarketListingSchema.index({ itemType: 1, status: 1 });

export const MarketListing = mongoose.model<IMarketListing>('MarketListing', MarketListingSchema);
