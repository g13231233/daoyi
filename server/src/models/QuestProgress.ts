import mongoose, { Schema, Document } from 'mongoose';

export interface IQuestProgress extends Document {
  characterId: mongoose.Types.ObjectId;
  // Main quest
  mainQuestIndex: number;
  claimedMainQuests: string[];
  // Daily quests
  dailyDate: string;
  dailyProgress: Record<string, number>;
  dailyClaimed: string[];
  // Weekly quests
  weeklyYear: number;
  weeklyWeek: number;
  weeklyProgress: Record<string, number>;
  weeklyClaimed: string[];
}

const QuestProgressSchema = new Schema<IQuestProgress>(
  {
    characterId: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      required: true,
      unique: true,
    },
    mainQuestIndex: { type: Number, default: 0 },
    claimedMainQuests: [{ type: String }],
    dailyDate: { type: String, default: '' },
    dailyProgress: { type: Schema.Types.Mixed, default: {} },
    dailyClaimed: [{ type: String }],
    weeklyYear: { type: Number, default: 0 },
    weeklyWeek: { type: Number, default: 0 },
    weeklyProgress: { type: Schema.Types.Mixed, default: {} },
    weeklyClaimed: [{ type: String }],
  },
  { timestamps: true }
);

QuestProgressSchema.index({ characterId: 1 });

export const QuestProgress = mongoose.model<IQuestProgress>('QuestProgress', QuestProgressSchema);
