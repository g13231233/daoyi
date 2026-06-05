import mongoose, { Schema, Document } from 'mongoose';

export interface IFurnaceSlot {
  index: number;
  pillName: string | null;
  herbName: string | null;
  startedAt: Date | null;
}

export interface IAlchemy extends Document {
  characterId: mongoose.Types.ObjectId;
  level: number;
  exp: number;
  furnaceCount: number;
  furnaces: IFurnaceSlot[];
  totalRefined: number;
}

const FurnaceSlotSchema = new Schema<IFurnaceSlot>(
  {
    index: { type: Number, required: true },
    pillName: { type: String, default: null },
    herbName: { type: String, default: null },
    startedAt: { type: Date, default: null },
  },
  { _id: false }
);

const AlchemySchema = new Schema<IAlchemy>(
  {
    characterId: { type: Schema.Types.ObjectId, ref: 'Character', required: true, unique: true },
    level: { type: Number, default: 1 },
    exp: { type: Number, default: 0 },
    furnaceCount: { type: Number, default: 1 },
    furnaces: { type: [FurnaceSlotSchema], default: [{ index: 0, pillName: null, herbName: null, startedAt: null }] },
    totalRefined: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Alchemy = mongoose.model<IAlchemy>('Alchemy', AlchemySchema);
