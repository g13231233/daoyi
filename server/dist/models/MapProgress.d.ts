import mongoose, { Document } from 'mongoose';
export interface IMapProgress extends Document {
    characterId: mongoose.Types.ObjectId;
    mapId: number;
    isUnlocked: boolean;
    isCleared: boolean;
    clearedAt: Date | null;
}
export declare const MapProgress: mongoose.Model<IMapProgress, {}, {}, {}, mongoose.Document<unknown, {}, IMapProgress, {}, {}> & IMapProgress & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=MapProgress.d.ts.map