import mongoose, { Document } from 'mongoose';
export interface IUser extends Document {
    username: string;
    password: string;
    uid?: number;
    role: 'user' | 'admin';
    loginAttempts: number;
    lockedUntil: Date | null;
    contact: string;
    isBanned: boolean;
    bannedReason: string;
    bannedAt: Date | null;
    bannedBy: mongoose.Types.ObjectId | null;
    createdAt: Date;
    updatedAt: Date;
}
export declare const User: mongoose.Model<IUser, {}, {}, {}, mongoose.Document<unknown, {}, IUser, {}, {}> & IUser & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=User.d.ts.map