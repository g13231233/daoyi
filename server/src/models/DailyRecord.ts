import mongoose, { Schema, Document } from 'mongoose';

export interface IDailyRecord extends Document {
  characterId: mongoose.Types.ObjectId;
  date: string; // "YYYY-MM-DD"
  arenaChallenges: number;
  treasureChallenges: number;
  staminaPillUsed: number;
  freeDrawSkill: boolean;
  freeDrawPill: boolean;
}

const DailyRecordSchema = new Schema<IDailyRecord>(
  {
    characterId: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      required: true,
    },
    date: {
      type: String,
      required: true,
    },
    arenaChallenges: {
      type: Number,
      default: 0,
    },
    treasureChallenges: {
      type: Number,
      default: 0,
    },
    staminaPillUsed: {
      type: Number,
      default: 0,
    },
    freeDrawSkill: {
      type: Boolean,
      default: false,
    },
    freeDrawPill: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

DailyRecordSchema.index({ characterId: 1, date: 1 }, { unique: true });
DailyRecordSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7 * 86400 });

export const DailyRecord = mongoose.model<IDailyRecord>('DailyRecord', DailyRecordSchema);
