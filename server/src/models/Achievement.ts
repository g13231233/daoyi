import mongoose, { Schema, Document } from 'mongoose';

export interface IAchievementEntry {
  achievementId: string;
  progress: number;
  completed: boolean;
  claimed: boolean;
  completedAt: Date | null;
  claimedAt: Date | null;
}

export interface IAchievement extends Document {
  characterId: mongoose.Types.ObjectId;
  entries: IAchievementEntry[];
  totalCompleted: number;
}

const AchievementEntrySchema = new Schema<IAchievementEntry>(
  {
    achievementId: { type: String, required: true },
    progress: { type: Number, default: 0 },
    completed: { type: Boolean, default: false },
    claimed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
    claimedAt: { type: Date, default: null },
  },
  { _id: false }
);

const AchievementSchema = new Schema<IAchievement>(
  {
    characterId: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      required: true,
      unique: true,
    },
    entries: {
      type: [AchievementEntrySchema],
      default: [],
    },
    totalCompleted: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

export const Achievement = mongoose.model<IAchievement>('Achievement', AchievementSchema);
