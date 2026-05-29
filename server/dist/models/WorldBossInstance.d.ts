import mongoose, { Document } from 'mongoose';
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
export declare const WorldBossInstance: mongoose.Model<IWorldBossInstance, {}, {}, {}, mongoose.Document<unknown, {}, IWorldBossInstance, {}, {}> & IWorldBossInstance & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=WorldBossInstance.d.ts.map