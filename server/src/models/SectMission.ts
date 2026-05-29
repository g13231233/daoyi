import mongoose, { Schema, Document } from 'mongoose';

export interface ISectMission extends Document {
  sectId: mongoose.Types.ObjectId;
  characterId: mongoose.Types.ObjectId;
  type: 'daily' | 'weekly';
  missionId: number;
  refreshDate: string;
  progress: number;
  target: number;
  claimed: boolean;
}

const SectMissionSchema = new Schema<ISectMission>(
  {
    sectId: { type: Schema.Types.ObjectId, ref: 'Sect', required: true },
    characterId: { type: Schema.Types.ObjectId, ref: 'Character', required: true },
    type: { type: String, enum: ['daily', 'weekly'], required: true },
    missionId: { type: Number, required: true },
    refreshDate: { type: String, required: true },
    progress: { type: Number, default: 0 },
    target: { type: Number, required: true },
    claimed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

SectMissionSchema.index({ sectId: 1, characterId: 1, type: 1, missionId: 1, refreshDate: 1 }, { unique: true });

export const SectMission = mongoose.model<ISectMission>('SectMission', SectMissionSchema);
