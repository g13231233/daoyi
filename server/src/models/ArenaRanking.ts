import mongoose, { Schema, Document } from 'mongoose';

export interface IArenaRanking extends Document {
  rank: number;
  characterId: mongoose.Types.ObjectId;
  protectionUntil: Date | null;
  occupiedAt: Date;
  defenseSchemeIndex: number;
}

const ArenaRankingSchema = new Schema<IArenaRanking>(
  {
    rank: {
      type: Number,
      required: true,
      unique: true,
      min: 1,
      max: 30,
    },
    characterId: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      sparse: true,
      unique: true,
    },
    protectionUntil: {
      type: Date,
      default: null,
    },
    occupiedAt: {
      type: Date,
      default: Date.now,
    },
    defenseSchemeIndex: {
      type: Number,
      min: 1,
      max: 5,
      default: 1,
    },
  },
  {
    timestamps: true,
  }
);

export const ArenaRanking = mongoose.model<IArenaRanking>('ArenaRanking', ArenaRankingSchema);
