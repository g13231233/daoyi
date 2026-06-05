import mongoose, { Schema, Document } from 'mongoose';

export interface IChallengeLogEntry {
  challengerName: string;
  challengerId: mongoose.Types.ObjectId;
  holderName: string;
  result: 'win' | 'lose';
  timestamp: Date;
}

export interface IDaoYiArena extends Document {
  currentHolder: mongoose.Types.ObjectId | null;
  holdStartTime: Date | null;
  cooldownUntil: Date | null;
  cooldownNotified: boolean;
  challengeLog: IChallengeLogEntry[];
  challengeCounts: Map<string, number>;
  battleInProgress: boolean;
  battleStartTime: Date | null;
}

const ChallengeLogEntrySchema = new Schema<IChallengeLogEntry>(
  {
    challengerName: { type: String, required: true },
    challengerId: { type: Schema.Types.ObjectId, ref: 'Character', required: true },
    holderName: { type: String, required: true },
    result: { type: String, enum: ['win', 'lose'], required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const DaoYiArenaSchema = new Schema<IDaoYiArena>(
  {
    currentHolder: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      default: null,
    },
    holdStartTime: { type: Date, default: null },
    cooldownUntil: { type: Date, default: null },
    cooldownNotified: { type: Boolean, default: false },
    challengeLog: { type: [ChallengeLogEntrySchema], default: [] },
    challengeCounts: { type: Map, of: Number, default: {} },
    battleInProgress: { type: Boolean, default: false },
    battleStartTime: { type: Date, default: null },
  },
  { timestamps: true }
);

export const DaoYiArena = mongoose.model<IDaoYiArena>('DaoYiArena', DaoYiArenaSchema);
