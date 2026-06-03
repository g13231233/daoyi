import mongoose, { Schema, Document } from 'mongoose';

export interface ITreasureRecord extends Document {
  winnerName: string;
  winnerAvatar: string | null;
  winnerId: mongoose.Types.ObjectId;
  itemName: string;
  itemType: 'skill' | 'pill';
  quality: string | null;
  totalParticipants: number;
  drawnAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const TreasureRecordSchema = new Schema<ITreasureRecord>(
  {
    winnerName: {
      type: String,
      required: true,
    },
    winnerAvatar: {
      type: String,
      default: null,
    },
    winnerId: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      required: true,
    },
    itemName: {
      type: String,
      required: true,
    },
    itemType: {
      type: String,
      enum: ['skill', 'pill'],
      required: true,
    },
    quality: {
      type: String,
      default: null,
    },
    totalParticipants: {
      type: Number,
      required: true,
    },
    drawnAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

TreasureRecordSchema.index({ drawnAt: -1 });

export const TreasureRecord = mongoose.model<ITreasureRecord>('TreasureRecord', TreasureRecordSchema);
