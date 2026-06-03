import mongoose, { Schema, Document } from 'mongoose';
import { EQUIPMENT_PIECE_NAMES, stripSetQuality } from '../types/game';

export interface IAffix {
  type: string;
  value: number;
}

export interface IEquipment extends Document {
  characterId: mongoose.Types.ObjectId;
  equipSlot: number; // 0-6 mapping to slots
  slotName: string;
  quality: string;
  setName: string;
  baseAttr: {
    hp?: number;
    attack?: number;
    skill?: number;
    defense?: number;
    dodge?: number;
  };
  affixes: IAffix[];
  enchant?: {
    type: string;
    value: number;
    label: string;
  };
  isEquipped: boolean;
  enhanceLevel: number;
  locked: boolean;
  createdAt: Date;
}

const EquipmentSchema = new Schema<IEquipment>(
  {
    characterId: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      required: true,
    },
    equipSlot: {
      type: Number,
      required: true,
      min: 0,
      max: 7,
    },
    slotName: {
      type: String,
      required: true,
    },
    quality: {
      type: String,
      required: true,
      enum: ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色'],
    },
    setName: {
      type: String,
      required: true,
    },
    baseAttr: {
      hp: { type: Number, default: 0 },
      attack: { type: Number, default: 0 },
      skill: { type: Number, default: 0 },
      defense: { type: Number, default: 0 },
      dodge: { type: Number, default: 0 },
    },
    affixes: [{
      type: { type: String, required: true },
      value: { type: Number, required: true },
    }],
    enchant: {
      type: { type: String },
      value: { type: Number },
      label: { type: String },
    },
    isEquipped: {
      type: Boolean,
      default: false,
    },
    enhanceLevel: {
      type: Number,
      default: 0,
      min: 0,
      max: 20,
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

EquipmentSchema.index({ characterId: 1 });
EquipmentSchema.index({ characterId: 1, isEquipped: 1 });

// Virtual: real equipment piece name
EquipmentSchema.virtual('itemName').get(function () {
  const baseName = stripSetQuality(this.setName);
  const names = EQUIPMENT_PIECE_NAMES[baseName];
  if (!names) return `${baseName.replace('套装', '')}${this.slotName}`;

  // If slotName is already a known piece name (e.g. "混沌剑"), return directly
  const knownPieceNames = new Set(Object.values(names));
  if (knownPieceNames.has(this.slotName)) return this.slotName;

  // Try direct lookup (for records stored with internal slot names)
  if (names[this.slotName]) return names[this.slotName];

  // Map display slot names (e.g. '头冠') to internal keys (e.g. '头部')
  const SLOT_DISPLAY_TO_INTERNAL: Record<string, string> = {
    '武器': '武器', '头冠': '头部', '胸甲': '胸部',
    '手套': '手部', '护腿': '腿部', '战靴': '脚部',
      '法器': '法器', '披风': '披风',
  };
  const internalKey = SLOT_DISPLAY_TO_INTERNAL[this.slotName];
  if (internalKey && names[internalKey]) return names[internalKey];

  // Fallback for unknown combinations
  return `${baseName.replace('套装', '')}${this.slotName}`;
});

// Include virtuals in JSON output
EquipmentSchema.set('toJSON', { virtuals: true });
EquipmentSchema.set('toObject', { virtuals: true });

export const Equipment = mongoose.model<IEquipment>('Equipment', EquipmentSchema);
