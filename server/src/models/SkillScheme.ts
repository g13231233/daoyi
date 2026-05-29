import mongoose, { Schema, Document } from 'mongoose';

export interface ISkillScheme extends Document {
  characterId: mongoose.Types.ObjectId;
  schemeIndex: number;
  name: string;
  skillIds: mongoose.Types.ObjectId[];
}

const SkillSchemeSchema = new Schema<ISkillScheme>(
  {
    characterId: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      required: true,
    },
    schemeIndex: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    name: {
      type: String,
      default: '方案',
    },
    skillIds: [{
      type: Schema.Types.ObjectId,
      ref: 'Skill',
    }],
  },
  {
    timestamps: true,
  }
);

SkillSchemeSchema.index({ characterId: 1, schemeIndex: 1 }, { unique: true });

export const SkillScheme = mongoose.model<ISkillScheme>('SkillScheme', SkillSchemeSchema);
