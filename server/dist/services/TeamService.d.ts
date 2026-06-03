import mongoose from 'mongoose';
export declare class TeamService {
    /**
     * Create a team for a map
     */
    createTeam(characterId: mongoose.Types.ObjectId, mapId: number): Promise<{
        teamId: string;
        mapId: number;
        mapName: string;
        leaderId: string;
        memberCount: number;
        status: "recruiting" | "fighting" | "finished";
    }>;
    /**
     * Get team info
     */
    getTeamInfo(teamId: string): Promise<{
        teamId: string;
        mapId: number;
        mapName: string;
        leaderId: any;
        leaderName: any;
        memberCount: number;
        members: {
            id: any;
            name: any;
            realm: any;
            realmLevel: any;
            currentHp: any;
            maxHp: any;
            isLeader: boolean;
        }[];
        status: "recruiting" | "fighting" | "finished";
    }>;
    /**
     * Join a team
     */
    joinTeam(characterId: mongoose.Types.ObjectId, teamId: string): Promise<{
        teamId: string;
        memberCount: number;
    }>;
    /**
     * Leave a team
     */
    leaveTeam(characterId: mongoose.Types.ObjectId, teamId: string): Promise<{
        disbanded: boolean;
        message: string;
        left?: undefined;
    } | {
        left: boolean;
        disbanded?: undefined;
        message?: undefined;
    }>;
    /**
     * Start team battle
     */
    startBattle(characterId: mongoose.Types.ObjectId, teamId: string): Promise<{
        victory: boolean;
        rewards: any;
    }>;
    /**
     * Calculate combined team stats (sum of all member attributes)
     */
    private calculateTeamStats;
    /**
     * Simulate team vs monsters battle
     */
    private simulateTeamBattle;
    /**
     * Distribute team rewards (random allocation per design doc)
     */
    private distributeTeamRewards;
    /**
     * Get character's current team
     */
    getCurrentTeam(characterId: mongoose.Types.ObjectId): Promise<{
        teamId: string;
        mapId: number;
        mapName: string;
        leaderId: any;
        leaderName: any;
        memberCount: number;
        members: {
            id: any;
            name: any;
            realm: any;
            realmLevel: any;
            currentHp: any;
            maxHp: any;
            isLeader: boolean;
        }[];
        status: "recruiting" | "fighting" | "finished";
    } | null>;
    /**
     * List all recruiting teams for a map
     */
    listTeams(mapId?: number): Promise<{
        teamId: string;
        mapId: number;
        leaderName: any;
        memberCount: number;
    }[]>;
}
export declare const teamService: TeamService;
//# sourceMappingURL=TeamService.d.ts.map