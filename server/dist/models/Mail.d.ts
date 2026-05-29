import mongoose, { Document } from 'mongoose';
export interface IMailAttachment {
    type: 'equipment' | 'skill' | 'pill' | 'material' | 'item';
    itemId?: string;
    name: string;
    quantity: number;
    quality?: string;
    itemData?: Record<string, any>;
}
export interface IMail extends Document {
    characterId: mongoose.Types.ObjectId;
    sender: string;
    title: string;
    content: string;
    attachments: IMailAttachment[];
    isRead: boolean;
    isClaimed: boolean;
    expiredAt: Date;
    createdAt: Date;
}
export declare const Mail: mongoose.Model<IMail, {}, {}, {}, mongoose.Document<unknown, {}, IMail, {}, {}> & IMail & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=Mail.d.ts.map