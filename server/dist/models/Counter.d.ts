import mongoose from 'mongoose';
export interface ICounter {
    _id: string;
    seq: number;
}
export declare const Counter: mongoose.Model<ICounter, {}, {}, {}, mongoose.Document<unknown, {}, ICounter, {}, {}> & ICounter & Required<{
    _id: string;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=Counter.d.ts.map