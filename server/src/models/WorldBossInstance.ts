import mongoose, { Schema, Document } from 'mongoose';

export interface IParticipant {
  characterId: string;
  name: string;
  realm: string;
  totalDamage: number;
  reviveCount: number;
  enterCount: number;
  isInBattle: boolean;
  isHunting: boolean;
  joinedAt: Date;
  lastEnterAt: Date;
  isLastHit?: boolean;
}

export interface IDamageRank {
  rank: number;
  characterId: string;
  name: string;
  totalDamage: number;
}

export interface IWorldBossInstance extends Document {
  bossId: string;
  sessionId: string;
  serverId: string;
  currentHp: number;
  maxHp: number;
  bossAttack: number;
  bossDefense: number;
  status: 'prepare' | 'fighting' | 'reward' | 'cooldown';
  prepareStartTime: Date;
  startTime: Date;
  endTime?: Date;
  killStatus: boolean;
  participants: IParticipant[];
  damageRanking: IDamageRank[];
  createdAt: Date;
}

const ParticipantSchema = new Schema<IParticipant>(
  {
    characterId: { type: String, required: true },
    name: { type: String, required: true },
    realm: { type: String, required: true },
    totalDamage: { type: Number, default: 0 },
    reviveCount: { type: Number, default: 3 },
    enterCount: { type: Number, default: 0 },
    isInBattle: { type: Boolean, default: false },
    isHunting: { type: Boolean, default: false },
    isLastHit: { type: Boolean, default: false },
    joinedAt: { type: Date, default: Date.now },
    lastEnterAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const DamageRankSchema = new Schema<IDamageRank>(
  {
    rank: { type: Number, required: true },
    characterId: { type: String, required: true },
    name: { type: String, required: true },
    totalDamage: { type: Number, default: 0 },
  },
  { _id: false }
);

const WorldBossInstanceSchema = new Schema<IWorldBossInstance>(
  {
    bossId: {
      type: String,
      required: true,
    },
    sessionId: {
      type: String,
      required: true,
      unique: true,
    },
    serverId: {
      type: String,
      required: true,
    },
    currentHp: { type: Number, required: true },
    maxHp: { type: Number, required: true },
    bossAttack: { type: Number, default: 0 },
    bossDefense: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['prepare', 'fighting', 'reward', 'cooldown'],
      default: 'prepare',
    },
    prepareStartTime: { type: Date, required: true },
    startTime: { type: Date, required: true },
    endTime: { type: Date },
    killStatus: { type: Boolean, default: false },
    participants: [ParticipantSchema],
    damageRanking: [DamageRankSchema],
  },
  { timestamps: true }
);

WorldBossInstanceSchema.index({ status: 1 });

export const WorldBossInstance = mongoose.model<IWorldBossInstance>('WorldBossInstance', WorldBossInstanceSchema);
