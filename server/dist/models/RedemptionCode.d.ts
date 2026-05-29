import mongoose, { Document } from 'mongoose';
interface IReward {
    type: 'material' | 'skill' | 'pill' | 'item';
    itemId?: string;
    name: string;
    quantity: number;
    quality?: string;
}
export interface IRedemptionCode extends Document {
    code: string;
    rewards: IReward[];
    maxUses: number;
    usedCount: number;
    usedBy: mongoose.Types.ObjectId[];
    expiresAt: Date;
    createdBy: mongoose.Types.ObjectId;
    createdAt: Date;
}
export declare const RedemptionCode: mongoose.Model<IRedemptionCode, {}, {}, {}, mongoose.Document<unknown, {}, IRedemptionCode, {}, {}> & IRedemptionCode & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
export {};
//# sourceMappingURL=RedemptionCode.d.ts.map