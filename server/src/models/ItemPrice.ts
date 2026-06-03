import mongoose, { Schema, Document } from 'mongoose';

export interface IItemPrice extends Document {
  itemType: string;
  itemName: string;
  quality?: string;
  price: number;
  currency: 'jade' | 'cny';
  isActive: boolean;
  updatedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ItemPriceSchema = new Schema<IItemPrice>(
  {
    itemType: { type: String, required: true },
    itemName: { type: String, required: true },
    quality: { type: String, default: '' },
    price: { type: Number, required: true, default: 0 },
    currency: { type: String, enum: ['jade', 'cny'], default: 'cny' },
    isActive: { type: Boolean, default: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

ItemPriceSchema.index({ itemType: 1, itemName: 1, quality: 1 }, { unique: true });

export const ItemPrice = mongoose.model<IItemPrice>('ItemPrice', ItemPriceSchema);
