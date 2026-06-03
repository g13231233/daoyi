import mongoose from 'mongoose';
import { MonsterState, PlayerBattleState, SkillState } from './BattleShared';
interface TowerMonsterConfig {
    name: string;
    hp: number;
    attack: number;
    skill: number;
    defense: number;
    speed: number;
    critRate: number;
    critDmg: number;
    dodge: number;
    hit?: number;
    block?: number;
    thorns?: number;
    lifeSteal?: number;
    penetrate?: number;
    minRarity: string;
    maxRarity: string;
    passives: string[];
    activeSkills: {
        name: string;
        rarity: string;
    }[];
    expReward: number;
    stoneReward: number;
    isBoss: boolean;
}
export declare class TowerService {
    /**
     * Build monster state from config
     */
    buildMonsterState(config: TowerMonsterConfig): MonsterState;
    getProgress(characterId: mongoose.Types.ObjectId): Promise<mongoose.Document<unknown, {}, import("../models").ITowerProgress, {}, {}> & import("../models").ITowerProgress & Required<{
        _id: mongoose.Types.ObjectId;
    }> & {
        __v: number;
    }>;
    private getOrCreateFloorCache;
    getFloorInfo(characterId: mongoose.Types.ObjectId, floor: number): Promise<{
        floor: number;
        isBoss: boolean;
        monsters: {
            name: string;
            hp: number;
            attack: number;
            skill: number;
            defense: number;
            speed: number;
            critRate: number;
            dodge: number;
            passives: string[];
            activeSkill: {
                name: string;
                rarity: string;
            };
            rarity: string;
            critDmg: number;
            hit: number;
            block: number;
            thorns: number;
            lifeSteal: number;
            fortune: number;
            controlImmune: number;
            penetrate: number;
            healAmplify: number;
            expReward: number;
            stoneReward: number;
        }[];
        rewards: {
            exp: number;
            spiritStones: number;
            bonusExp: number;
        };
    }>;
    private pickPassives;
    private getFloorRewards;
    /**
     * Apply floor-dependent stat scaling and advanced stat injection
     * Called after buildMonsterState to add progressive difficulty
     */
    private applyFloorScaling;
    startFloor(characterId: mongoose.Types.ObjectId, floor: number): Promise<{
        player: PlayerBattleState;
        monsters: MonsterState[];
        skills: SkillState[];
        passiveSkills: {
            name: any;
            rarity: any;
        }[];
        floor: number;
        isBoss: boolean;
    }>;
    finishFloor(characterId: mongoose.Types.ObjectId, floor: number, victory: boolean): Promise<{
        victory: true;
        floor: number;
        nextFloor: number;
        rewards: {
            jade: number;
            exp: number;
            spiritStones: number;
            bonusExp: number;
        };
        isNewFloor: boolean;
    } | {
        victory: false;
        floor: number;
        nextFloor: number;
        rewards: null;
        isNewFloor?: undefined;
    }>;
}
export declare const towerService: TowerService;
export {};
//# sourceMappingURL=TowerService.d.ts.map