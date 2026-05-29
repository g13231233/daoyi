import mongoose, { Schema, Document } from 'mongoose';

export interface IBeastChallenge {
  characterId: mongoose.Types.ObjectId;
  damage: number;
  challengeDate: Date;
}

export interface ISectBeast extends Document {
  sectId: mongoose.Types.ObjectId;
  weekId: string;
  name: string;
  maxHp: number;
  currentHp: number;
  isDefeated: boolean;
  challenges: IBeastChallenge[];
  generatedAt: Date;
}

const BeastChallengeSchema = new Schema<IBeastChallenge>(
  {
    characterId: { type: Schema.Types.ObjectId, ref: 'Character', required: true },
    damage: { type: Number, default: 0 },
    challengeDate: { type: Date, default: Date.now },
  },
  { _id: false }
);

const SectBeastSchema = new Schema<ISectBeast>(
  {
    sectId: { type: Schema.Types.ObjectId, ref: 'Sect', required: true },
    weekId: { type: String, required: true },
    name: { type: String, required: true },
    maxHp: { type: Number, required: true },
    currentHp: { type: Number, required: true },
    isDefeated: { type: Boolean, default: false },
    challenges: [BeastChallengeSchema],
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

SectBeastSchema.index({ sectId: 1, weekId: 1 }, { unique: true });

export const SectBeast = mongoose.model<ISectBeast>('SectBeast', SectBeastSchema);
