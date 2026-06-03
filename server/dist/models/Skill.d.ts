import mongoose, { Document } from 'mongoose';
export interface ISkill extends Document {
    characterId: mongoose.Types.ObjectId;
    skillId: number;
    skillName: string;
    rarity: string;
    quantity: number;
    locked: boolean;
}
export declare const Skill: mongoose.Model<ISkill, {}, {}, {}, mongoose.Document<unknown, {}, ISkill, {}, {}> & ISkill & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=Skill.d.ts.map