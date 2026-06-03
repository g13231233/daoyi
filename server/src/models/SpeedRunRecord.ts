import mongoose, { Schema, Document } from 'mongoose';

export interface ISpeedRunMember {
  characterId: mongoose.Types.ObjectId;
  name: string;
  realm: string;
  realmLevel: number;
}

export interface ISpeedRunRecord extends Document {
  teamId: mongoose.Types.ObjectId;
  mapId: number;
  clearTime: number;
  members: ISpeedRunMember[];
  clearedAt: Date;
  createdAt: Date;
}

const SpeedRunMemberSchema = new Schema<ISpeedRunMember>(
  {
    characterId: { type: Schema.Types.ObjectId, ref: 'Character', required: true },
    name: { type: String, required: true },
    realm: { type: String, required: true },
    realmLevel: { type: Number, required: true },
  },
  { _id: false }
);

const SpeedRunRecordSchema = new Schema<ISpeedRunRecord>(
  {
    teamId: {
      type: Schema.Types.ObjectId,
      ref: 'TeamRoom',
      required: true,
    },
    mapId: {
      type: Number,
      required: true,
    },
    clearTime: {
      type: Number,
      required: true,
    },
    members: [SpeedRunMemberSchema],
    clearedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

SpeedRunRecordSchema.index({ mapId: 1, clearTime: 1 });
SpeedRunRecordSchema.index({ mapId: 1, clearedAt: -1 });

export const SpeedRunRecord = mongoose.model<ISpeedRunRecord>('SpeedRunRecord', SpeedRunRecordSchema);
