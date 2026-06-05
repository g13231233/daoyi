import mongoose, { Schema, Document } from 'mongoose';

export interface ICharacterTitle extends Document {
  characterId: mongoose.Types.ObjectId;
  titleId: string;
  obtainedAt: Date;
  expiresAt?: Date;
  isActive: boolean;
  viewedAt?: Date;
}

const CharacterTitleSchema = new Schema<ICharacterTitle>(
  {
    characterId: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      required: true,
      index: true,
    },
    titleId: {
      type: String,
      required: true,
    },
    obtainedAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: false,
    },
    viewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// 每个角色+称号组合唯一（防重复发放）
CharacterTitleSchema.index({ characterId: 1, titleId: 1 }, { unique: true });
// 查询活跃称号用
CharacterTitleSchema.index({ characterId: 1, isActive: 1 });

export const CharacterTitle = mongoose.model<ICharacterTitle>('CharacterTitle', CharacterTitleSchema);
