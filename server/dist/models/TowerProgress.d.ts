import mongoose, { Document } from 'mongoose';
export interface ITowerProgress extends Document {
    characterId: mongoose.Types.ObjectId;
    highestFloor: number;
    currentFloor: number;
    totalFloorsCleared: number;
    floorCache: Array<{
        floor: number;
        monsterPassives: string[];
        monsterName: string;
        monsterRarity: string;
        monsterActiveSkill?: {
            name: string;
            rarity: string;
        };
    }>;
}
export declare const TowerProgress: mongoose.Model<ITowerProgress, {}, {}, {}, mongoose.Document<unknown, {}, ITowerProgress, {}, {}> & ITowerProgress & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=TowerProgress.d.ts.map