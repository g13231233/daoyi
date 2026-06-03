import mongoose from 'mongoose';
import { type PlayerBattleState, type SkillState, type MonsterState } from './BattleShared';
interface TeamMemberBattleState {
    characterId: mongoose.Types.ObjectId;
    name: string;
    playerState: PlayerBattleState;
    skills: SkillState[];
    passiveSkills: {
        name: string;
        rarity: string;
    }[];
    isAlive: boolean;
    lastSkillUsed: string | null;
    totalDamage: number;
    totalHealing: number;
    totalShielded: number;
}
interface TeamBattleRoom {
    teamId: string;
    mapId: number;
    currentWave: number;
    attackTimers: Map<string, NodeJS.Timeout>;
    statusTimer: NodeJS.Timeout | null;
    cleanupTimer: NodeJS.Timeout | null;
    monsters: MonsterState[];
    members: TeamMemberBattleState[];
    targetMonsterId: number | null;
    finished: boolean;
    victory: boolean;
    battleStartTime?: number;
    battleEndData?: any;
}
export declare class TeamBattleService {
    private rooms;
    /**
     * Create a team battle room and start per-entity attack timers
     */
    createBattleRoom(teamId: string, leaderId: mongoose.Types.ObjectId): Promise<{
        roomId: string;
        mapId: number;
        monsters: {
            id: number;
            name: string;
            hp: number;
            maxHp: number;
            attack: number;
            defense: number;
            speed: number;
            critRate: number;
            shield: number;
            burnRemaining: number;
            healBlocked: boolean;
            debuffRemaining: number;
            hotRemaining: number;
        }[];
        members: {
            index: number;
            characterId: string;
            name: string;
            hp: number;
            maxHp: number;
            attack: number;
            defense: number;
            speed: number;
            critRate: number;
            shield: number;
            monsterBurnRemaining: number;
            monsterDebuffRemaining: number;
            healBlocked: boolean;
            hotRemaining: number;
            isAlive: boolean;
            lastSkillUsed: string | null;
            skills: {
                index: number;
                name: string;
                rarity: string;
                cooldown: number;
                remainingCooldown: number;
                type: "active" | "passive";
            }[];
            passiveSkills: {
                name: string;
                rarity: string;
            }[];
            buffs: {
                name: any;
                type: any;
                duration: any;
            }[];
        }[];
    }>;
    /**
     * Calculate attack interval based on speed
     * Faster speed = shorter interval = more frequent attacks
     */
    private getAttackInterval;
    /**
     * Single entity attacks — picks a random target, deals damage, broadcasts
     */
    private entityAttack;
    /**
     * Status tick — burn, regen, cooldowns (runs every 1000ms)
     */
    private processStatusTick;
    /**
     * Handle a team member using a skill
     */
    handleTeamSkill(teamId: string, characterId: string, skillIndex: number): boolean;
    /**
     * Try to spawn the next wave of monsters. Returns true if next wave was spawned.
     */
    private trySpawnNextWave;
    /**
     * End team battle and distribute rewards
     */
    endTeamBattle(teamId: string, victory: boolean): Promise<void>;
    /**
     * Stop all per-entity timers and the status timer
     */
    private stopAllTimers;
    /**
     * Distribute team rewards
     */
    private distributeTeamRewards;
    /**
     * Set team target monster (leader's focus target)
     */
    setTargetMonster(teamId: string, characterId: string, monsterId: number): boolean;
    /**
     * Get room state
     */
    getRoom(teamId: string): TeamBattleRoom | undefined;
    /**
     * Clean up a room
     */
    cleanupRoom(teamId: string): void;
    /**
     * Restart battle after victory — resets room with fresh monsters and member states.
     * Only the team leader can call this.
     */
    restartBattle(teamId: string, leaderId: mongoose.Types.ObjectId): Promise<void>;
    serializeMonsters(monsters: MonsterState[]): {
        id: number;
        name: string;
        hp: number;
        maxHp: number;
        attack: number;
        defense: number;
        speed: number;
        critRate: number;
        shield: number;
        burnRemaining: number;
        healBlocked: boolean;
        debuffRemaining: number;
        hotRemaining: number;
    }[];
    serializeMembers(members: TeamMemberBattleState[]): {
        index: number;
        characterId: string;
        name: string;
        hp: number;
        maxHp: number;
        attack: number;
        defense: number;
        speed: number;
        critRate: number;
        shield: number;
        monsterBurnRemaining: number;
        monsterDebuffRemaining: number;
        healBlocked: boolean;
        hotRemaining: number;
        isAlive: boolean;
        lastSkillUsed: string | null;
        skills: {
            index: number;
            name: string;
            rarity: string;
            cooldown: number;
            remainingCooldown: number;
            type: "active" | "passive";
        }[];
        passiveSkills: {
            name: string;
            rarity: string;
        }[];
        buffs: {
            name: any;
            type: any;
            duration: any;
        }[];
    }[];
}
export declare const teamBattleService: TeamBattleService;
export {};
//# sourceMappingURL=TeamBattleService.d.ts.map