import mongoose, { Schema, Document } from 'mongoose';

export interface ISectMember extends Document {
  sectId: mongoose.Types.ObjectId;
  characterId: mongoose.Types.ObjectId;
  role: 'leader' | 'elder' | 'elite' | 'member';
  contribution: number;
  weekContribution: number;
  joinedAt: Date;
  lastActiveAt: Date;
  dailyCheckInDate: string | null;
  warReady: boolean;
  leftAt: Date | null;
}

const SectMemberSchema = new Schema<ISectMember>(
  {
    sectId: { type: Schema.Types.ObjectId, ref: 'Sect', required: true },
    characterId: { type: Schema.Types.ObjectId, ref: 'Character', required: true, unique: true },
    role: {
      type: String,
      enum: ['leader', 'elder', 'elite', 'member'],
      default: 'member',
    },
    contribution: { type: Number, default: 0 },
    weekContribution: { type: Number, default: 0 },
    joinedAt: { type: Date, default: Date.now },
    lastActiveAt: { type: Date, default: Date.now },
    dailyCheckInDate: { type: String, default: null },
    warReady: { type: Boolean, default: false },
    leftAt: { type: Date, default: null },
  },
  { timestamps: true }
);

SectMemberSchema.index({ sectId: 1, characterId: 1 }, { unique: true });
// characterId unique index is created by unique:true on the field

export const SectMember = mongoose.model<ISectMember>('SectMember', SectMemberSchema);
