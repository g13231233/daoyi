import mongoose, { Document } from 'mongoose';
export interface IBeastChallenge {
    characterId: mongoose.Types.ObjectId;
    damage: number;
    challengeDate: Date;
}
export interface ISectBeast extends Document {
    sectId: mongoose.Types.ObjectId;
    weekId: string;
    name: string;
    maxHp: number;
    currentHp: number;
    isDefeated: boolean;
    challenges: IBeastChallenge[];
    generatedAt: Date;
}
export declare const SectBeast: mongoose.Model<ISectBeast, {}, {}, {}, mongoose.Document<unknown, {}, ISectBeast, {}, {}> & ISectBeast & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=SectBeast.d.ts.map