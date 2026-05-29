import mongoose, { Document } from 'mongoose';
export interface ITeamRoom extends Document {
    mapId: number;
    leaderId: mongoose.Types.ObjectId;
    members: mongoose.Types.ObjectId[];
    status: 'recruiting' | 'fighting' | 'finished';
    createdAt: Date;
}
export declare const TeamRoom: mongoose.Model<ITeamRoom, {}, {}, {}, mongoose.Document<unknown, {}, ITeamRoom, {}, {}> & ITeamRoom & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=TeamRoom.d.ts.map