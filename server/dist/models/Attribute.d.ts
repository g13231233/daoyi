import mongoose, { Document } from 'mongoose';
export interface IAttribute extends Document {
    characterId: mongoose.Types.ObjectId;
    base: {
        hp: number;
        attack: number;
        skill: number;
        defense: number;
        critRate: number;
        critDmg: number;
        dodge: number;
        speed: number;
    };
    equipment: {
        hp: number;
        attack: number;
        skill: number;
        defense: number;
        critRate: number;
        critDmg: number;
        dodge: number;
        speed: number;
    };
    setBonus: {
        hp: number;
        attack: number;
        skill: number;
        defense: number;
        critRate: number;
        critDmg: number;
        dodge: number;
        speed: number;
    };
    skillPercent: {
        hp: number;
        attack: number;
        skill: number;
        defense: number;
        critRate: number;
        critDmg: number;
        dodge: number;
        speed: number;
        all: number;
    };
    pillBuff: {
        expBoost: number;
        hpRegen: number;
        attackBoost: number;
        defenseBoost: number;
    };
    updatedAt: Date;
}
export declare const Attribute: mongoose.Model<IAttribute, {}, {}, {}, mongoose.Document<unknown, {}, IAttribute, {}, {}> & IAttribute & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=Attribute.d.ts.map