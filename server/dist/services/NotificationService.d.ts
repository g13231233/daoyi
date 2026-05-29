import mongoose from 'mongoose';
export declare class NotificationService {
    /**
     * Send a real-time notification to a character via Socket.IO
     */
    sendNotification(characterId: string, data: {
        type: string;
        title: string;
        message: string;
        data?: any;
    }): Promise<void>;
    pushMailNotification(characterId: mongoose.Types.ObjectId): Promise<void>;
}
export declare const notificationService: NotificationService;
//# sourceMappingURL=NotificationService.d.ts.map