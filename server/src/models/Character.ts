import mongoose, { Schema, Document } from 'mongoose';

export interface AdventureItem {
  type: 'equipment' | 'pill' | 'skill' | 'material' | 'item';
  itemId: string;
  name: string;
  quantity: number;
  quality?: string;
  data?: any;
}

export interface AdventureLogEntry {
  timestamp: Date;
  timeLabel: string;
  location: string;
  title: string;
  description: string;
  rewards: {
    exp?: number;
    spiritStones?: number;
    items?: string[];
  };
  eventType: string;
}

export interface ICharacter extends Document {
  userId: mongoose.Types.ObjectId;
  name: string;
  gender: 'male' | 'female';
  realm: string;
  realmLevel: number; // 1-9
  exp: number;
  stamina: number;
  maxStamina: number;
  staminaPillUsed: number;
  spiritStones: number;
  bagCapacity: number;
  bagExpandCount: number;
  currentHp: number;
  maxHp: number;
  totalPower: number;
  skillSchemeIndex: number;
  equippedSkills: mongoose.Types.ObjectId[];
  isCultivating: boolean;
  cultivationStartedAt: Date | null;
  lastOnlineAt: Date;
  offlineExp: number;
  pillBuffs: Array<{
    pillId: string;
    name: string;
    type: string;
    effect: Record<string, number>;
    expiresAt: Date;
  }>;
  pillInventory: Map<string, number>;
  materialInventory: Map<string, number>;
  jade: number;
  heavenTokens: number;
  arenaPoints: number;
  daoYiOccupyCount: number;
  consecutiveFailures: number;
  carbon: number;
  breakthroughCooldownUntil: Date | null;
  isInBattle: boolean;
  shield: number;
  avatar: string | null;
  activeTitle: string | null;
  nameEffect: string;
  cardType: string;
  monthlyCardExpiresAt: Date | null;
  marketSlots: number;
  marketExpandCount: number;
  dailyMarketSpent: number;
  dailyMarketDate: Date | null;
  sectId: mongoose.Types.ObjectId | null;
  sectLeaveAt: Date | null;
  skillPoints: number;
  skillTree: Map<string, number>;
  isAdventuring: boolean;
  adventureStartedAt: Date | null;
  adventureItems: AdventureItem[];
  adventureLog: AdventureLogEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const CharacterSchema = new Schema<ICharacter>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    gender: {
      type: String,
      enum: ['male', 'female'],
      required: true,
    },
    realm: {
      type: String,
      default: '练气',
    },
    realmLevel: {
      type: Number,
      default: 1,
      min: 1,
      max: 9,
    },
    exp: {
      type: Number,
      default: 0,
    },
    stamina: {
      type: Number,
      default: 200,
      min: 0,
    },
    maxStamina: {
      type: Number,
      default: 200,
    },
    staminaPillUsed: {
      type: Number,
      default: 0,
    },
    spiritStones: {
      type: Number,
      default: 0,
    },
    bagCapacity: {
      type: Number,
      default: 100,
    },
    bagExpandCount: {
      type: Number,
      default: 0,
    },
    currentHp: {
      type: Number,
      default: 100,
    },
    maxHp: {
      type: Number,
      default: 100,
    },
    totalPower: {
      type: Number,
      default: 0,
    },
    skillSchemeIndex: {
      type: Number,
      default: 1,
    },
    equippedSkills: [{
      type: Schema.Types.ObjectId,
      ref: 'Skill',
    }],
    isCultivating: {
      type: Boolean,
      default: false,
    },
    cultivationStartedAt: {
      type: Date,
      default: null,
    },
    lastOnlineAt: {
      type: Date,
      default: Date.now,
    },
    offlineExp: {
      type: Number,
      default: 0,
    },
    pillBuffs: [{
      pillId: { type: String, required: true },
      name: { type: String, required: true },
      type: { type: String, enum: ['持续', '即时', '特殊', 'sect_meditate'], required: true },
      effect: { type: Schema.Types.Mixed, default: {} },
      expiresAt: { type: Date, required: true },
    }],
    pillInventory: { type: Map, of: Number, default: {} },
    materialInventory: { type: Map, of: Number, default: {} },
    heavenTokens: { type: Number, default: 0 },
    arenaPoints: { type: Number, default: 0 },
    daoYiOccupyCount: { type: Number, default: 0 },
    jade: { type: Number, default: 0 },
    consecutiveFailures: { type: Number, default: 0 },
    carbon: { type: Number, default: 0 },
    breakthroughCooldownUntil: { type: Date, default: null },
    isInBattle: { type: Boolean, default: false },
    shield: { type: Number, default: 0 },
    avatar: { type: String, default: null },
    activeTitle: { type: String, default: null },
    nameEffect: { type: String, default: '' },
    cardType: { type: String, enum: ['none', 'monthly', 'quarterly', 'yearly'], default: 'none' },
    monthlyCardExpiresAt: { type: Date, default: null },
    marketSlots: { type: Number, default: 1, min: 1, max: 20 },
    marketExpandCount: { type: Number, default: 0 },
    dailyMarketSpent: { type: Number, default: 0 },
    dailyMarketDate: { type: Date, default: null },
    sectId: { type: Schema.Types.ObjectId, ref: 'Sect', default: null },
    sectLeaveAt: { type: Date, default: null },
    skillPoints: { type: Number, default: 0 },
    skillTree: { type: Map, of: Number, default: {} },
    isAdventuring: { type: Boolean, default: false },
    adventureStartedAt: { type: Date, default: null },
    adventureItems: [{
      type: { type: String, enum: ['equipment', 'pill', 'skill', 'material', 'item'], required: true },
      itemId: { type: String, default: '' },
      name: { type: String, required: true },
      quantity: { type: Number, default: 1 },
      quality: String,
      data: Schema.Types.Mixed,
    }],
    adventureLog: [{
      timestamp: { type: Date, required: true },
      timeLabel: { type: String, required: true },
      location: { type: String, required: true },
      title: { type: String, required: true },
      description: { type: String, required: true },
      rewards: {
        exp: Number,
        spiritStones: Number,
        items: [String],
      },
      eventType: { type: String, required: true },
    }],
  },
  {
    timestamps: true,
  }
);

export const Character = mongoose.model<ICharacter>('Character', CharacterSchema);
