import mongoose, { Schema, Document } from 'mongoose';

export interface IGmOrderItem {
  type: string;
  name: string;
  quantity: number;
  quality?: string;
  price: number;
}

export interface IGmOrder extends Document {
  characterId: mongoose.Types.ObjectId;
  characterName: string;
  playerName: string;
  playerId: mongoose.Types.ObjectId;
  items: IGmOrderItem[];
  totalPrice: number;
  currency: 'jade' | 'cny';
  status: 'completed' | 'failed';
  failReason?: string;
  operator: mongoose.Types.ObjectId;
  operatorName: string;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
}

const GmOrderSchema = new Schema<IGmOrder>(
  {
    characterId: { type: Schema.Types.ObjectId, ref: 'Character', required: true },
    characterName: { type: String, required: true },
    playerName: { type: String, required: true },
    playerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    items: [{
      type: { type: String, required: true },
      name: { type: String, required: true },
      quantity: { type: Number, default: 1 },
      quality: String,
      price: { type: Number, default: 0 },
    }],
    totalPrice: { type: Number, default: 0 },
    currency: { type: String, enum: ['jade', 'cny'], default: 'cny' },
    status: { type: String, enum: ['completed', 'failed'], default: 'completed' },
    failReason: String,
    operator: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    operatorName: { type: String, required: true },
    note: String,
  },
  { timestamps: true }
);

GmOrderSchema.index({ characterId: 1 });
GmOrderSchema.index({ createdAt: -1 });
GmOrderSchema.index({ operator: 1 });

export const GmOrder = mongoose.model<IGmOrder>('GmOrder', GmOrderSchema);
