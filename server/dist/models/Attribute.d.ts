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
        hit: number;
        fortune: number;
        lifeSteal: number;
        controlImmune: number;
        block: number;
        thorns: number;
        penetrate: number;
        healAmplify: number;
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
        hit: number;
        fortune: number;
        lifeSteal: number;
        controlImmune: number;
        block: number;
        thorns: number;
        penetrate: number;
        healAmplify: number;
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
        hit: number;
        fortune: number;
        lifeSteal: number;
        controlImmune: number;
        block: number;
        thorns: number;
        penetrate: number;
        healAmplify: number;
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
        hit: number;
        fortune: number;
        lifeSteal: number;
        controlImmune: number;
        block: number;
        thorns: number;
        penetrate: number;
        healAmplify: number;
        all: number;
    };
    pillBuff: {
        expBoost: number;
        hpRegen: number;
        attackBoost: number;
        defenseBoost: number;
        skillBoost: number;
        allStatsBoostPct: number;
    };
    updatedAt: Date;
}
export declare const Attribute: mongoose.Model<IAttribute, {}, {}, {}, mongoose.Document<unknown, {}, IAttribute, {}, {}> & IAttribute & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=Attribute.d.ts.map