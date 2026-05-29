export declare class LeaderboardService {
    /**
     * Get cultivation ranking: ordered by realm index then realmLevel descending
     */
    getCultivationRanking(limit?: number): Promise<{
        rank: number;
        characterId: string;
        name: string;
        realm: string;
        realmLevel: number;
        spiritStones: number;
        activeTitle: string | null;
        activeTitleName: string | null;
    }[]>;
    /**
     * Get wealth ranking: ordered by spiritStones descending
     */
    getWealthRanking(limit?: number): Promise<{
        rank: number;
        characterId: string;
        name: string;
        realm: string;
        realmLevel: number;
        spiritStones: number;
        activeTitle: string | null;
        activeTitleName: string | null;
    }[]>;
    /**
     * Get tower ranking: ordered by highestFloor descending
     */
    getTowerRanking(limit?: number): Promise<{
        rank: number;
        characterId: any;
        name: any;
        realm: any;
        realmLevel: any;
        activeTitle: any;
        activeTitleName: any;
        highestFloor: number;
    }[]>;
    /**
     * Get power ranking: ordered by totalPower descending
     */
    getPowerRanking(limit?: number): Promise<{
        rank: number;
        characterId: string;
        name: string;
        realm: string;
        realmLevel: number;
        activeTitle: string | null;
        activeTitleName: string | null;
        totalPower: number;
    }[]>;
}
export declare const leaderboardService: LeaderboardService;
//# sourceMappingURL=LeaderboardService.d.ts.map