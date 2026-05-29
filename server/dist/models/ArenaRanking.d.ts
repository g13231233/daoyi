import mongoose, { Document } from 'mongoose';
export interface IArenaRanking extends Document {
    rank: number;
    characterId: mongoose.Types.ObjectId;
    protectionUntil: Date | null;
    occupiedAt: Date;
    defenseSchemeIndex: number;
}
export declare const ArenaRanking: mongoose.Model<IArenaRanking, {}, {}, {}, mongoose.Document<unknown, {}, IArenaRanking, {}, {}> & IArenaRanking & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=ArenaRanking.d.ts.map