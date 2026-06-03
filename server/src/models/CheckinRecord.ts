import mongoose, { Schema, Document } from 'mongoose';

export interface ICheckinDay {
  day: number;
  rewarded: boolean;
  makeup: boolean;
}

export interface ICheckinRecord extends Document {
  characterId: mongoose.Types.ObjectId;
  month: string; // "2026-06"
  records: ICheckinDay[];
  currentStreak: number;
  totalDays: number;
  lastSignInDate: string; // "2026-06-03"
  makeupCount: number;
}

const CheckinDaySchema = new Schema<ICheckinDay>(
  {
    day: { type: Number, required: true },
    rewarded: { type: Boolean, default: false },
    makeup: { type: Boolean, default: false },
  },
  { _id: false }
);

const CheckinRecordSchema = new Schema<ICheckinRecord>(
  {
    characterId: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      required: true,
    },
    month: {
      type: String,
      required: true,
    },
    records: [CheckinDaySchema],
    currentStreak: {
      type: Number,
      default: 0,
    },
    totalDays: {
      type: Number,
      default: 0,
    },
    lastSignInDate: {
      type: String,
      default: '',
    },
    makeupCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

CheckinRecordSchema.index({ characterId: 1, month: 1 }, { unique: true });

export const CheckinRecord = mongoose.model<ICheckinRecord>('CheckinRecord', CheckinRecordSchema);
