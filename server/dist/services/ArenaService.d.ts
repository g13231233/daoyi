import mongoose from 'mongoose';
import { MonsterState, PlayerBattleState, SkillState } from './BattleShared';
export declare class ArenaService {
    /**
     * Initialize 30 arena ranking slots if they don't exist
     */
    initSlots(): Promise<void>;
    /**
     * Get arena ranking list
     */
    getRanking(): Promise<{
        rank: number;
        characterId: string;
        name: any;
        realm: any;
        realmLevel: any;
        nameEffect: any;
        bonus: number;
        defenseSchemeIndex: number;
    }[]>;
    /**
     * Calculate cultivation speed bonus based on rank
     */
    calculateBonus(rank: number): number;
    /**
     * Occupy an empty position
     */
    occupyPosition(characterId: mongoose.Types.ObjectId, rank: number): Promise<{
        rank: number;
        bonus: number;
    }>;
    /**
     * Start an arena challenge battle — build both sides' states
     */
    startBattle(characterId: mongoose.Types.ObjectId, targetRank: number): Promise<{
        player: PlayerBattleState;
        monsters: MonsterState[];
        skills: SkillState[];
        passiveSkills: {
            name: any;
            rarity: any;
        }[];
        targetRank: number;
        defenderName: string;
    }>;
    /**
     * Convert a defender's player state and skills into a MonsterState for use with processTick
     */
    private buildDefenderMonsterState;
    /**
     * Finish an arena challenge battle — apply results
     */
    finishBattle(characterId: mongoose.Types.ObjectId, targetRank: number, victory: boolean): Promise<{
        victory: true;
        newRank: number;
        bonus: number;
        expLoss?: undefined;
    } | {
        victory: boolean;
        expLoss: number;
        newRank?: undefined;
        bonus?: undefined;
    }>;
    setDefenseScheme(characterId: mongoose.Types.ObjectId, schemeIndex: number): Promise<{
        defenseSchemeIndex: number;
    }>;
}
export declare const arenaService: ArenaService;
//# sourceMappingURL=ArenaService.d.ts.map