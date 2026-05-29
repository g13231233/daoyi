import mongoose, { Schema, Document } from 'mongoose';

export interface ISect extends Document {
  name: string;
  level: number;
  exp: number;
  spiritStones: number;
  prestige: number;
  joinMode: 'approval' | 'direct';
  leaderId: mongoose.Types.ObjectId;
  declaration: string;
  facilities: {
    spiritualVein: number;
    guardianArray: number;
    scripturePavilion: number;
  };
  maxMembers: number;
  pendingApplications: mongoose.Types.ObjectId[];
  impeachment?: {
    initiatorId: mongoose.Types.ObjectId;
    startedAt: Date;
    votesFor: mongoose.Types.ObjectId[];
    votesAgainst: mongoose.Types.ObjectId[];
  };
  createdAt: Date;
  updatedAt: Date;
}

const SectSchema = new Schema<ISect>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 8,
    },
    level: { type: Number, default: 1, min: 1, max: 10 },
    exp: { type: Number, default: 0 },
    spiritStones: { type: Number, default: 0 },
    prestige: { type: Number, default: 0 },
    joinMode: { type: String, enum: ['approval', 'direct'], default: 'approval' },
    leaderId: { type: Schema.Types.ObjectId, ref: 'Character', required: true },
    declaration: { type: String, default: '', maxlength: 100 },
    facilities: {
      spiritualVein: { type: Number, default: 1, min: 1, max: 10 },
      guardianArray: { type: Number, default: 1, min: 1, max: 10 },
      scripturePavilion: { type: Number, default: 1, min: 1, max: 10 },
    },
    maxMembers: { type: Number, default: 15 },
    pendingApplications: [{ type: Schema.Types.ObjectId, ref: 'Character' }],
    impeachment: {
      type: {
        initiatorId: { type: Schema.Types.ObjectId, ref: 'Character', required: true },
        startedAt: { type: Date, required: true },
        votesFor: [{ type: Schema.Types.ObjectId, ref: 'Character' }],
        votesAgainst: [{ type: Schema.Types.ObjectId, ref: 'Character' }],
      },
      required: false,
    },
  },
  { timestamps: true }
);

// Index is created by unique:true on the name field above

export const Sect = mongoose.model<ISect>('Sect', SectSchema);
