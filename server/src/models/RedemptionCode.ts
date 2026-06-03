import mongoose, { Schema, Document } from 'mongoose';

export interface IReward {
  type: 'material' | 'skill' | 'pill' | 'item';
  itemId?: string;
  name: string;
  quantity: number;
  quality?: string;
}

export interface IRedemptionCode extends Document {
  code: string;
  rewards: IReward[];
  maxUses: number;
  usedCount: number;
  usedBy: mongoose.Types.ObjectId[];
  expiresAt: Date;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
}

const RedemptionCodeSchema = new Schema<IRedemptionCode>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    rewards: [{
      type: {
        type: String,
        required: true,
        enum: ['material', 'skill', 'pill', 'item'],
      },
      itemId: String,
      name: String,
      quantity: { type: Number, default: 1 },
      quality: String,
    }],
    maxUses: {
      type: Number,
      default: 1,
      min: 1,
    },
    usedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    usedBy: [{
      type: Schema.Types.ObjectId,
      ref: 'Character',
    }],
    expiresAt: {
      type: Date,
      required: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// code 唯一索引已由字段定义的 unique:true 自动创建
RedemptionCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RedemptionCode = mongoose.model<IRedemptionCode>('RedemptionCode', RedemptionCodeSchema);
