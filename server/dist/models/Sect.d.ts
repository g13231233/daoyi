import mongoose, { Document } from 'mongoose';
export interface ISect extends Document {
    name: string;
    level: number;
    exp: number;
    spiritStones: number;
    prestige: number;
    joinMode: 'approval' | 'direct';
    leaderId: mongoose.Types.ObjectId;
    declaration: string;
    facilities: {
        spiritualVein: number;
    };
    workshop: {
        decomposition: {
            level: number;
            price: number;
        };
        synthesis: {
            level: number;
            price: number;
        };
        enhance: {
            level: number;
            price: number;
        };
        enchant: {
            level: number;
            price: number;
        };
    };
    maxMembers: number;
    pendingApplications: mongoose.Types.ObjectId[];
    impeachment?: {
        initiatorId: mongoose.Types.ObjectId;
        startedAt: Date;
        votesFor: mongoose.Types.ObjectId[];
        votesAgainst: mongoose.Types.ObjectId[];
    };
    createdAt: Date;
    updatedAt: Date;
}
export declare const Sect: mongoose.Model<ISect, {}, {}, {}, mongoose.Document<unknown, {}, ISect, {}, {}> & ISect & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=Sect.d.ts.map