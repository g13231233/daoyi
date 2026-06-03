import mongoose, { Schema, Document } from 'mongoose';

export interface ITowerProgress extends Document {
  characterId: mongoose.Types.ObjectId;
  highestFloor: number;
  currentFloor: number;
  totalFloorsCleared: number;
  floorCache: Array<{
    floor: number;
    monsterPassives: string[];
    monsterName: string;
    monsterRarity: string;
    monsterActiveSkill?: { name: string; rarity: string };
  }>;
}

const TowerProgressSchema = new Schema<ITowerProgress>(
  {
    characterId: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      required: true,
      unique: true,
    },
    highestFloor: {
      type: Number,
      default: 0,
    },
    currentFloor: {
      type: Number,
      default: 1,
    },
    totalFloorsCleared: {
      type: Number,
      default: 0,
    },
    floorCache: {
      type: [{ floor: Number, monsterPassives: [String], monsterName: String, monsterRarity: String, monsterActiveSkill: Schema.Types.Mixed }],
      default: [],
    },
  },
  { timestamps: true }
);

export const TowerProgress = mongoose.model<ITowerProgress>('TowerProgress', TowerProgressSchema);
