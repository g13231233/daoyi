import mongoose from 'mongoose';
/**
 * Look up a character by userId (from JWT token).
 * Throws AppError(2004, '角色不存在') if not found.
 * Returns the character document with the actual character._id.
 */
export declare function requireCharacter(userId: string): Promise<mongoose.Document<unknown, {}, import("../models").ICharacter, {}, {}> & import("../models").ICharacter & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}>;
//# sourceMappingURL=character.d.ts.map