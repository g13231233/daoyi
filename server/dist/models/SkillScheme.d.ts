import mongoose, { Document } from 'mongoose';
export interface ISkillScheme extends Document {
    characterId: mongoose.Types.ObjectId;
    schemeIndex: number;
    name: string;
    skillIds: mongoose.Types.ObjectId[];
}
export declare const SkillScheme: mongoose.Model<ISkillScheme, {}, {}, {}, mongoose.Document<unknown, {}, ISkillScheme, {}, {}> & ISkillScheme & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=SkillScheme.d.ts.map