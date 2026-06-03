export declare class LeaderboardService {
    /** Get color key (e.g. 'colorful', 'gold') from title config */
    private getTitleColor;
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
        activeTitleColor: string | null;
        nameEffect: any;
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
        activeTitleColor: string | null;
        nameEffect: any;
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
        activeTitleColor: string | null;
        nameEffect: any;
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
        activeTitleColor: string | null;
        nameEffect: any;
        totalPower: number;
    }[]>;
    /**
     * Get sect ranking: ordered by level desc, then exp desc
     */
    getSectRanking(limit?: number): Promise<{
        rank: number;
        sectId: string;
        name: string;
        level: number;
        exp: number;
        spiritStones: number;
        leaderName: string;
        leaderRealm: string;
        memberCount: any;
        maxMembers: number;
    }[]>;
    /**
     * Get arena (道奕擂台) ranking: ordered by daoYiOccupyCount descending
     */
    getArenaRanking(limit?: number): Promise<{
        rank: number;
        characterId: string;
        name: string;
        realm: string;
        realmLevel: number;
        activeTitle: string | null;
        activeTitleName: string | null;
        activeTitleColor: string | null;
        nameEffect: any;
        occupyCount: number;
    }[]>;
}
export declare const leaderboardService: LeaderboardService;
//# sourceMappingURL=LeaderboardService.d.ts.map