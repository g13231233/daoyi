import mongoose, { Document } from 'mongoose';
export interface ICharacterTitle extends Document {
    characterId: mongoose.Types.ObjectId;
    titleId: string;
    obtainedAt: Date;
    expiresAt?: Date;
    isActive: boolean;
}
export declare const CharacterTitle: mongoose.Model<ICharacterTitle, {}, {}, {}, mongoose.Document<unknown, {}, ICharacterTitle, {}, {}> & ICharacterTitle & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=CharacterTitle.d.ts.map