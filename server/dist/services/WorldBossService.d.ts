import mongoose from 'mongoose';
export declare class WorldBossService {
    /**
     * Initialize the scheduler. Called on server start.
     * Calculates time until next BOSS session and starts it.
     */
    initScheduler(): void;
    private scheduleNextSession;
    /**
     * Start the prepare phase (-5 min before BOSS)
     */
    private startPreparePhase;
    /**
     * Start the fighting phase (BOSS appears)
     */
    private startFightPhase;
    /**
     * End the fight (BOSS killed or timeout)
     */
    private endFight;
    private startBossTick;
    private stopBossTick;
    private processBossTick;
    private startBroadcastInterval;
    private stopBroadcastInterval;
    private broadcastRankings;
    private broadcast;
    /**
     * Player enters the BOSS battlefield
     * Checks: realm >= 元婴, has 万神帖, session is prepare/fighting
     */
    enter(characterId: string, userId: string): Promise<{
        bossId: string;
        bossName: string;
        bossType: "shenshou" | "shengshou" | "moshou";
        combatType: "defense" | "balance" | "aggressive";
        currentHp: number;
        maxHp: number;
        bossAttack: number;
        bossDefense: number;
        status: any;
        participant: any;
    }>;
    /**
     * Player starts hunting (click 开始围猎)
     * Creates a battle state for the player
     */
    startHunt(characterId: string): Promise<{
        player: {
            hp: number;
            maxHp: number;
            attack: number;
            defense: number;
            speed: number;
            critRate: number;
            critDmg: number;
            dodge: number;
            shield: number;
        };
        skills: mongoose.Types.ObjectId[];
    }>;
    /**
     * Process a hunting tick - player deals damage to BOSS, BOSS counter-attacks
     */
    huntTick(characterId: string, playerState: any): Promise<{
        damageToBoss: number;
        isCritToBoss: boolean;
        bossCurrentHp: number;
        bossMaxHp: number;
        damageToPlayer: number;
        isCritToPlayer: boolean;
        playerHp: number;
        playerShield: any;
        playerDead: boolean;
        battleOver: boolean;
    }>;
    /**
     * Player died, handle revive
     */
    playerRevive(characterId: string): Promise<{
        reviveCount: any;
        message: string;
    }>;
    /**
     * Player leaves battlefield
     */
    leave(characterId: string): Promise<{
        success: boolean;
    }>;
    /**
     * Get player's current session information
     */
    getPlayerInfo(characterId: string): Promise<{
        active: boolean;
        status: string;
        bossId?: undefined;
        bossName?: undefined;
        bossType?: undefined;
        combatType?: undefined;
        currentHp?: undefined;
        maxHp?: undefined;
        bossAttack?: undefined;
        bossDefense?: undefined;
        prepareStartTime?: undefined;
        startTime?: undefined;
        participant?: undefined;
        myRank?: undefined;
        topRankings?: undefined;
        totalParticipants?: undefined;
        sessionId?: undefined;
        nextSessionTime?: undefined;
    } | {
        active: boolean;
        status: any;
        bossId: string;
        bossName: string;
        bossType: "shenshou" | "shengshou" | "moshou";
        combatType: "defense" | "balance" | "aggressive";
        currentHp: number;
        maxHp: number;
        bossAttack: number;
        bossDefense: number;
        prepareStartTime: any;
        startTime: any;
        participant: any;
        myRank: number;
        topRankings: {
            rank: number;
            characterId: any;
            name: any;
            totalDamage: any;
        }[];
        totalParticipants: any;
        sessionId: any;
        nextSessionTime: string;
    }>;
    /**
     * Get current session status for entrance display
     */
    getSessionStatus(): Promise<{
        status: string;
        nextSessionTime: string;
        bossId?: undefined;
        bossName?: undefined;
        bossType?: undefined;
        currentHp?: undefined;
        maxHp?: undefined;
        prepareStartTime?: undefined;
        startTime?: undefined;
        totalParticipants?: undefined;
        sessionId?: undefined;
    } | {
        status: any;
        bossId: string;
        bossName: string;
        bossType: "shenshou" | "shengshou" | "moshou";
        currentHp: number;
        maxHp: number;
        prepareStartTime: any;
        startTime: any;
        totalParticipants: any;
        sessionId: any;
        nextSessionTime: string;
    }>;
    private distributeRewards;
    private generateRandomRewards;
    private countOnlinePlayers;
    private calculateDynamicHp;
    private getCurrentBossAttack;
    private getCurrentBossDefense;
    private findLastHitCharacter;
    private getParticipantName;
    private getPlayerAttributes;
    private rebuildRankings;
    private getNextSessionTime;
}
export declare const worldBossService: WorldBossService;
//# sourceMappingURL=WorldBossService.d.ts.map