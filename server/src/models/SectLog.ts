import mongoose, { Schema, Document } from 'mongoose';

export interface ISectLog extends Document {
  sectId: mongoose.Types.ObjectId;
  type: string;
  operatorName: string;
  targetName: string;
  detail: string;
  createdAt: Date;
}

const SectLogSchema = new Schema<ISectLog>(
  {
    sectId: { type: Schema.Types.ObjectId, ref: 'Sect', required: true },
    type: { type: String, required: true },
    operatorName: { type: String, default: '' },
    targetName: { type: String, default: '' },
    detail: { type: String, default: '' },
  },
  { timestamps: true }
);

SectLogSchema.index({ sectId: 1, createdAt: -1 });

export const SectLog = mongoose.model<ISectLog>('SectLog', SectLogSchema);
