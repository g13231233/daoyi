import mongoose, { Document } from 'mongoose';
export interface IAffix {
    type: string;
    value: number;
}
export interface IEquipment extends Document {
    characterId: mongoose.Types.ObjectId;
    equipSlot: number;
    slotName: string;
    quality: string;
    setName: string;
    baseAttr: {
        hp?: number;
        attack?: number;
        skill?: number;
        defense?: number;
        dodge?: number;
    };
    affixes: IAffix[];
    enchant?: {
        type: string;
        value: number;
        label: string;
    };
    isEquipped: boolean;
    enhanceLevel: number;
    locked: boolean;
    createdAt: Date;
}
export declare const Equipment: mongoose.Model<IEquipment, {}, {}, {}, mongoose.Document<unknown, {}, IEquipment, {}, {}> & IEquipment & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=Equipment.d.ts.map