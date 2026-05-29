import mongoose, { Schema, Document } from 'mongoose';

export interface ITeamRoom extends Document {
  mapId: number;
  leaderId: mongoose.Types.ObjectId;
  members: mongoose.Types.ObjectId[];
  status: 'recruiting' | 'fighting' | 'finished';
  createdAt: Date;
}

const TeamRoomSchema = new Schema<ITeamRoom>(
  {
    mapId: {
      type: Number,
      required: true,
    },
    leaderId: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      required: true,
    },
    members: [{
      type: Schema.Types.ObjectId,
      ref: 'Character',
    }],
    status: {
      type: String,
      enum: ['recruiting', 'fighting', 'finished'],
      default: 'recruiting',
    },
  },
  {
    timestamps: true,
  }
);

TeamRoomSchema.index({ status: 1 });

export const TeamRoom = mongoose.model<ITeamRoom>('TeamRoom', TeamRoomSchema);
