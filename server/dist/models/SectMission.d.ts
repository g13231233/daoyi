import mongoose, { Document } from 'mongoose';
export interface ISectMission extends Document {
    sectId: mongoose.Types.ObjectId;
    characterId: mongoose.Types.ObjectId;
    type: 'daily' | 'weekly';
    missionId: number;
    refreshDate: string;
    progress: number;
    target: number;
    claimed: boolean;
}
export declare const SectMission: mongoose.Model<ISectMission, {}, {}, {}, mongoose.Document<unknown, {}, ISectMission, {}, {}> & ISectMission & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=SectMission.d.ts.map