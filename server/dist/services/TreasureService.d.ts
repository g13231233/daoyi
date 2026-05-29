import mongoose from 'mongoose';
interface TreasureItem {
    id: string;
    name: string;
    type: 'skill' | 'pill';
    quality?: string;
    participants: string[];
    displayName?: string;
}
export declare class TreasureService {
    private getRedisKey;
    /**
     * Get current treasure item
     */
    getCurrentItem(characterId?: mongoose.Types.ObjectId): Promise<{
        endTime: number;
        hasJoined: boolean;
        id: string;
        name: string;
        type: "skill" | "pill";
        quality?: string;
        participants: string[];
        displayName?: string;
    }>;
    /**
     * Join treasure contest
     */
    joinTreasure(characterId: mongoose.Types.ObjectId): Promise<{
        joined: boolean;
        totalParticipants: number;
        winChance: number;
    }>;
    /**
     * Auto draw winner - called by cron job every 5 minutes
     * Returns null if no participants, otherwise awards the item
     */
    autoDrawWinner(): Promise<{
        winnerId: string;
        winnerName: string;
        item: TreasureItem;
        totalParticipants: number;
    } | null>;
    /**
     * Generate a random treasure item
     */
    private generateTreasureItem;
    /**
     * Get treasure pool — all possible items that can appear
     */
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
    /**
     * Get snatch records (last 10)
     */
    getRecords(): Promise<any[]>;
}
export declare const treasureService: TreasureService;
export {};
//# sourceMappingURL=TreasureService.d.ts.map