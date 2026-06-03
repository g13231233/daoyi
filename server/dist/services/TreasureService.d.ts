import mongoose from 'mongoose';
interface TreasureItem {
    id: string;
    name: string;
    type: 'skill' | 'pill';
    quality?: string;
    participants: string[];
    displayName?: string;
    endTime: number;
}
export declare class TreasureService {
    private redisKey;
    getCurrentItem(characterId?: mongoose.Types.ObjectId): Promise<TreasureItem & {
        hasJoined: boolean;
    } | {
        closed: true;
        endTime: number;
    }>;
    joinTreasure(characterId: mongoose.Types.ObjectId): Promise<{
        joined: boolean;
        totalParticipants: number;
        winChance: number;
    }>;
    /** 尝试开奖（并发安全：SET NX 锁） */
    private tryDrawAndReplace;
    /** 抽奖 + 发奖邮件 + 世界公告 + 记录 */
    private awardWinner;
    /** 生成一轮新宝物 */
    private createRound;
    getPool(): {
        skills: {
            name: string;
            type: string;
        }[];
        pills: {
            name: string;
            description: string;
            type: "持续" | "即时" | "特殊";
            quality: string;
        }[];
        qualityRange: {
            min: string;
            max: string;
        };
    };
    getRecords(): Promise<{
        winnerName: string;
        winnerAvatar: string | null;
        itemName: string;
        itemType: "pill" | "skill";
        quality: string | null;
        time: string;
        totalParticipants: number;
    }[]>;
}
export declare const treasureService: TreasureService;
export {};
//# sourceMappingURL=TreasureService.d.ts.map