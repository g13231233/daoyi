import mongoose, { Schema, Document } from 'mongoose';

export interface IAttribute extends Document {
  characterId: mongoose.Types.ObjectId;
  base: {
    hp: number;
    attack: number;
    skill: number;
    defense: number;
    critRate: number;
    critDmg: number;
    dodge: number;
    speed: number;
    hit: number;
    fortune: number;
    lifeSteal: number;
    controlImmune: number;
    block: number;
    thorns: number;
    penetrate: number;
    healAmplify: number;
  };
  equipment: {
    hp: number;
    attack: number;
    skill: number;
    defense: number;
    critRate: number;
    critDmg: number;
    dodge: number;
    speed: number;
    hit: number;
    fortune: number;
    lifeSteal: number;
    controlImmune: number;
    block: number;
    thorns: number;
    penetrate: number;
    healAmplify: number;
  };
  setBonus: {
    hp: number;
    attack: number;
    skill: number;
    defense: number;
    critRate: number;
    critDmg: number;
    dodge: number;
    speed: number;
    hit: number;
    fortune: number;
    lifeSteal: number;
    controlImmune: number;
    block: number;
    thorns: number;
    penetrate: number;
    healAmplify: number;
  };
  skillPercent: {
    hp: number;
    attack: number;
    skill: number;
    defense: number;
    critRate: number;
    critDmg: number;
    dodge: number;
    speed: number;
    hit: number;
    fortune: number;
    lifeSteal: number;
    controlImmune: number;
    block: number;
    thorns: number;
    penetrate: number;
    healAmplify: number;
    all: number;
  };
  pillBuff: {
    expBoost: number;
    hpRegen: number;
    attackBoost: number;
    defenseBoost: number;
    skillBoost: number;
    allStatsBoostPct: number;
  };
  updatedAt: Date;
}

const AttributeSchema = new Schema<IAttribute>(
  {
    characterId: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      required: true,
      unique: true,
    },
    base: {
      hp: { type: Number, default: 100 },
      attack: { type: Number, default: 20 },
      skill: { type: Number, default: 20 },
      defense: { type: Number, default: 10 },
      critRate: { type: Number, default: 5 },
      critDmg: { type: Number, default: 150 },
      dodge: { type: Number, default: 5 },
      speed: { type: Number, default: 1.0 },
      hit: { type: Number, default: 5 },
      fortune: { type: Number, default: 5 },
      lifeSteal: { type: Number, default: 0 },
      controlImmune: { type: Number, default: 0 },
      block: { type: Number, default: 0 },
      thorns: { type: Number, default: 0 },
      penetrate: { type: Number, default: 0 },
      healAmplify: { type: Number, default: 0 },
    },
    equipment: {
      hp: { type: Number, default: 0 },
      attack: { type: Number, default: 0 },
      skill: { type: Number, default: 0 },
      defense: { type: Number, default: 0 },
      critRate: { type: Number, default: 0 },
      critDmg: { type: Number, default: 0 },
      dodge: { type: Number, default: 0 },
      speed: { type: Number, default: 0 },
      hit: { type: Number, default: 0 },
      fortune: { type: Number, default: 0 },
      lifeSteal: { type: Number, default: 0 },
      controlImmune: { type: Number, default: 0 },
      block: { type: Number, default: 0 },
      thorns: { type: Number, default: 0 },
      penetrate: { type: Number, default: 0 },
      healAmplify: { type: Number, default: 0 },
    },
    setBonus: {
      hp: { type: Number, default: 0 },
      attack: { type: Number, default: 0 },
      skill: { type: Number, default: 0 },
      defense: { type: Number, default: 0 },
      critRate: { type: Number, default: 0 },
      critDmg: { type: Number, default: 0 },
      dodge: { type: Number, default: 0 },
      speed: { type: Number, default: 0 },
      hit: { type: Number, default: 0 },
      fortune: { type: Number, default: 0 },
      lifeSteal: { type: Number, default: 0 },
      controlImmune: { type: Number, default: 0 },
      block: { type: Number, default: 0 },
      thorns: { type: Number, default: 0 },
      penetrate: { type: Number, default: 0 },
      healAmplify: { type: Number, default: 0 },
    },
    skillPercent: {
      hp: { type: Number, default: 0 },
      attack: { type: Number, default: 0 },
      skill: { type: Number, default: 0 },
      defense: { type: Number, default: 0 },
      critRate: { type: Number, default: 0 },
      critDmg: { type: Number, default: 0 },
      dodge: { type: Number, default: 0 },
      speed: { type: Number, default: 0 },
      hit: { type: Number, default: 0 },
      fortune: { type: Number, default: 0 },
      lifeSteal: { type: Number, default: 0 },
      controlImmune: { type: Number, default: 0 },
      block: { type: Number, default: 0 },
      thorns: { type: Number, default: 0 },
      penetrate: { type: Number, default: 0 },
      healAmplify: { type: Number, default: 0 },
      all: { type: Number, default: 0 },
    },
    pillBuff: {
      expBoost: { type: Number, default: 0 },
      hpRegen: { type: Number, default: 0 },
      attackBoost: { type: Number, default: 0 },
      defenseBoost: { type: Number, default: 0 },
      skillBoost: { type: Number, default: 0 },
      allStatsBoostPct: { type: Number, default: 0 },
    },
  },
  {
    timestamps: true,
  }
);

export const Attribute = mongoose.model<IAttribute>('Attribute', AttributeSchema);
