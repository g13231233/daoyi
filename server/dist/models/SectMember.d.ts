import mongoose, { Document } from 'mongoose';
export interface ISectMember extends Document {
    sectId: mongoose.Types.ObjectId;
    characterId: mongoose.Types.ObjectId;
    role: 'leader' | 'elder' | 'elite' | 'member';
    contribution: number;
    weekContribution: number;
    joinedAt: Date;
    lastActiveAt: Date;
    dailyCheckInDate: string | null;
    warReady: boolean;
    leftAt: Date | null;
}
export declare const SectMember: mongoose.Model<ISectMember, {}, {}, {}, mongoose.Document<unknown, {}, ISectMember, {}, {}> & ISectMember & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=SectMember.d.ts.map