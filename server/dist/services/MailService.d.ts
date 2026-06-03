import mongoose from 'mongoose';
export declare class MailService {
    /**
     * List mail for a character
     */
    listMails(characterId: mongoose.Types.ObjectId): Promise<{
        mails: (mongoose.Document<unknown, {}, import("../models").IMail, {}, {}> & import("../models").IMail & Required<{
            _id: mongoose.Types.ObjectId;
        }> & {
            __v: number;
        })[];
        unreadCount: number;
        bagCapacity: number;
        bagUsed: number;
    }>;
    /**
     * Send a mail to a character
     */
    sendMail(characterId: mongoose.Types.ObjectId, title: string, content: string, attachments?: any[], sender?: string): Promise<mongoose.Document<unknown, {}, import("../models").IMail, {}, {}> & import("../models").IMail & Required<{
        _id: mongoose.Types.ObjectId;
    }> & {
        __v: number;
    }>;
    /**
     * Claim attachments from a mail
     */
    claimMail(characterId: mongoose.Types.ObjectId, mailId: string): Promise<{
        claimed: boolean;
        attachments: import("../models").IMailAttachment[];
    }>;
    /**
     * Claim all mail attachments at once
     */
    claimAllMail(characterId: mongoose.Types.ObjectId): Promise<{
        claimedCount: number;
        obtainedStones: number;
    }>;
    /**
     * Delete a mail
     */
    deleteMail(characterId: mongoose.Types.ObjectId, mailId: string): Promise<{
        deleted: boolean;
    }>;
    /**
     * Batch delete all read and claimed mails
     */
    deleteReadMails(characterId: mongoose.Types.ObjectId): Promise<{
        deletedCount: number;
    }>;
    /**
     * Mark a single mail as read
     */
    markMailRead(characterId: mongoose.Types.ObjectId, mailId: string): Promise<{
        success: boolean;
    }>;
    /**
     * Mark all unread mails as read
     */
    markAllMailRead(characterId: mongoose.Types.ObjectId): Promise<{
        modifiedCount: number;
    }>;
}
export declare const mailService: MailService;
//# sourceMappingURL=MailService.d.ts.map