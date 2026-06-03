import mongoose, { Schema, Document } from 'mongoose';

export interface ISkill extends Document {
  characterId: mongoose.Types.ObjectId;
  skillId: number; // unique identifier for skill type
  skillName: string;
  rarity: string;
  quantity: number;
  locked: boolean;
}

const SkillSchema = new Schema<ISkill>(
  {
    characterId: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      required: true,
    },
    skillId: {
      type: Number,
      required: true,
    },
    skillName: {
      type: String,
      required: true,
    },
    rarity: {
      type: String,
      required: true,
      enum: ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色'],
    },
    quantity: {
      type: Number,
      default: 1,
      min: 1,
    },
    locked: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

SkillSchema.index({ characterId: 1 });
SkillSchema.index({ characterId: 1, skillId: 1, rarity: 1 }, { unique: true });

export const Skill = mongoose.model<ISkill>('Skill', SkillSchema);
