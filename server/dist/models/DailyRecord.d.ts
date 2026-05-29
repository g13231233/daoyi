import mongoose, { Document } from 'mongoose';
export interface IDailyRecord extends Document {
    characterId: mongoose.Types.ObjectId;
    date: string;
    arenaChallenges: number;
    treasureChallenges: number;
    staminaPillUsed: number;
    freeDrawSkill: boolean;
    freeDrawPill: boolean;
}
export declare const DailyRecord: mongoose.Model<IDailyRecord, {}, {}, {}, mongoose.Document<unknown, {}, IDailyRecord, {}, {}> & IDailyRecord & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=DailyRecord.d.ts.map