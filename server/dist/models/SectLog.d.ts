import mongoose, { Document } from 'mongoose';
export interface ISectLog extends Document {
    sectId: mongoose.Types.ObjectId;
    type: string;
    operatorName: string;
    targetName: string;
    detail: string;
    createdAt: Date;
}
export declare const SectLog: mongoose.Model<ISectLog, {}, {}, {}, mongoose.Document<unknown, {}, ISectLog, {}, {}> & ISectLog & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=SectLog.d.ts.map