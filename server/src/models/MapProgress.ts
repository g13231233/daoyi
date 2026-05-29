import mongoose, { Schema, Document } from 'mongoose';

export interface IMapProgress extends Document {
  characterId: mongoose.Types.ObjectId;
  mapId: number;
  isUnlocked: boolean;
  isCleared: boolean;
  clearedAt: Date | null;
}

const MapProgressSchema = new Schema<IMapProgress>(
  {
    characterId: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      required: true,
    },
    mapId: {
      type: Number,
      required: true,
    },
    isUnlocked: {
      type: Boolean,
      default: false,
    },
    isCleared: {
      type: Boolean,
      default: false,
    },
    clearedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

MapProgressSchema.index({ characterId: 1, mapId: 1 }, { unique: true });

export const MapProgress = mongoose.model<IMapProgress>('MapProgress', MapProgressSchema);
