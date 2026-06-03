import mongoose from 'mongoose';
import { MonsterState, PlayerBattleState, SkillState } from './BattleShared';
export declare class BattleService {
    initBattle(characterId: mongoose.Types.ObjectId, mapId: number): Promise<{
        player: PlayerBattleState;
        monsters: MonsterState[];
        skills: SkillState[];
        passiveSkills: {
            name: any;
            rarity: any;
        }[];
        mapConfig: {
            id: number;
            name: string;
            type: string;
            unlockRealm: string;
            monsterCount: number;
            monsterIds: number[];
            waves: {
                1: number[];
                2: number[];
                3: number[];
            };
            equipDropRate: number;
            qualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色: number;
                红色: number;
                彩色: number;
            };
            skillDropRate: number;
            skillQualityRatio: {
                白色: number;
                绿色?: undefined;
                蓝色?: undefined;
                紫色?: undefined;
                金色?: undefined;
                红色?: undefined;
                彩色?: undefined;
            };
            herbDropRate?: undefined;
            herbQualityRatio?: undefined;
        } | {
            id: number;
            name: string;
            type: string;
            unlockRealm: string;
            monsterCount: number;
            monsterIds: number[];
            waves: {
                1: number[];
                2: number[];
                3: number[];
            };
            equipDropRate: number;
            herbDropRate: number;
            herbQualityRatio: {
                白色: number;
                绿色?: undefined;
                蓝色?: undefined;
                紫色?: undefined;
                金色?: undefined;
                红色?: undefined;
                彩色?: undefined;
            };
            skillDropRate: number;
            skillQualityRatio: {
                白色: number;
                绿色?: undefined;
                蓝色?: undefined;
                紫色?: undefined;
                金色?: undefined;
                红色?: undefined;
                彩色?: undefined;
            };
            qualityRatio?: undefined;
        } | {
            id: number;
            name: string;
            type: string;
            unlockRealm: string;
            monsterCount: number;
            monsterIds: number[];
            waves: {
                1: number[];
                2: number[];
                3: number[];
            };
            equipDropRate: number;
            qualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色: number;
                红色: number;
                彩色: number;
            };
            skillDropRate: number;
            skillQualityRatio: {
                白色: number;
                绿色: number;
                蓝色?: undefined;
                紫色?: undefined;
                金色?: undefined;
                红色?: undefined;
                彩色?: undefined;
            };
            herbDropRate?: undefined;
            herbQualityRatio?: undefined;
        } | {
            id: number;
            name: string;
            type: string;
            unlockRealm: string;
            monsterCount: number;
            monsterIds: number[];
            waves: {
                1: number[];
                2: number[];
                3: number[];
            };
            equipDropRate: number;
            herbDropRate: number;
            herbQualityRatio: {
                白色: number;
                绿色: number;
                蓝色?: undefined;
                紫色?: undefined;
                金色?: undefined;
                红色?: undefined;
                彩色?: undefined;
            };
            skillDropRate: number;
            skillQualityRatio: {
                白色: number;
                绿色: number;
                蓝色?: undefined;
                紫色?: undefined;
                金色?: undefined;
                红色?: undefined;
                彩色?: undefined;
            };
            qualityRatio?: undefined;
        } | {
            id: number;
            name: string;
            type: string;
            unlockRealm: string;
            monsterCount: number;
            monsterIds: number[];
            waves: {
                1: number[];
                2: number[];
                3: number[];
            };
            equipDropRate: number;
            qualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色: number;
                红色: number;
                彩色: number;
            };
            skillDropRate: number;
            skillQualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色?: undefined;
                金色?: undefined;
                红色?: undefined;
                彩色?: undefined;
            };
            herbDropRate?: undefined;
            herbQualityRatio?: undefined;
        } | {
            id: number;
            name: string;
            type: string;
            unlockRealm: string;
            monsterCount: number;
            monsterIds: number[];
            waves: {
                1: number[];
                2: number[];
                3: number[];
            };
            equipDropRate: number;
            herbDropRate: number;
            herbQualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色?: undefined;
                金色?: undefined;
                红色?: undefined;
                彩色?: undefined;
            };
            skillDropRate: number;
            skillQualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色?: undefined;
                金色?: undefined;
                红色?: undefined;
                彩色?: undefined;
            };
            qualityRatio?: undefined;
        } | {
            id: number;
            name: string;
            type: string;
            unlockRealm: string;
            monsterCount: number;
            monsterIds: number[];
            waves: {
                1: number[];
                2: number[];
                3: number[];
            };
            equipDropRate: number;
            qualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色: number;
                红色: number;
                彩色: number;
            };
            skillDropRate: number;
            skillQualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色?: undefined;
                红色?: undefined;
                彩色?: undefined;
            };
            herbDropRate?: undefined;
            herbQualityRatio?: undefined;
        } | {
            id: number;
            name: string;
            type: string;
            unlockRealm: string;
            monsterCount: number;
            monsterIds: number[];
            waves: {
                1: number[];
                2: number[];
                3: number[];
            };
            equipDropRate: number;
            herbDropRate: number;
            herbQualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色?: undefined;
                红色?: undefined;
                彩色?: undefined;
            };
            skillDropRate: number;
            skillQualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色?: undefined;
                红色?: undefined;
                彩色?: undefined;
            };
            qualityRatio?: undefined;
        } | {
            id: number;
            name: string;
            type: string;
            unlockRealm: string;
            monsterCount: number;
            monsterIds: number[];
            waves: {
                1: number[];
                2: number[];
                3: number[];
            };
            equipDropRate: number;
            qualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色: number;
                红色: number;
                彩色: number;
            };
            skillDropRate: number;
            skillQualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色: number;
                红色?: undefined;
                彩色?: undefined;
            };
            herbDropRate?: undefined;
            herbQualityRatio?: undefined;
        } | {
            id: number;
            name: string;
            type: string;
            unlockRealm: string;
            monsterCount: number;
            monsterIds: number[];
            waves: {
                1: number[];
                2: number[];
                3: number[];
            };
            equipDropRate: number;
            herbDropRate: number;
            herbQualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色: number;
                红色?: undefined;
                彩色?: undefined;
            };
            skillDropRate: number;
            skillQualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色: number;
                红色?: undefined;
                彩色?: undefined;
            };
            qualityRatio?: undefined;
        } | {
            id: number;
            name: string;
            type: string;
            unlockRealm: string;
            monsterCount: number;
            monsterIds: number[];
            waves: {
                1: number[];
                2: number[];
                3: number[];
            };
            equipDropRate: number;
            qualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色: number;
                红色: number;
                彩色: number;
            };
            skillDropRate: number;
            skillQualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色: number;
                红色: number;
                彩色?: undefined;
            };
            herbDropRate?: undefined;
            herbQualityRatio?: undefined;
        } | {
            id: number;
            name: string;
            type: string;
            unlockRealm: string;
            monsterCount: number;
            monsterIds: number[];
            waves: {
                1: number[];
                2: number[];
                3: number[];
            };
            equipDropRate: number;
            herbDropRate: number;
            herbQualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色: number;
                红色: number;
                彩色?: undefined;
            };
            skillDropRate: number;
            skillQualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色: number;
                红色: number;
                彩色?: undefined;
            };
            qualityRatio?: undefined;
        } | {
            id: number;
            name: string;
            type: string;
            unlockRealm: string;
            monsterCount: number;
            monsterIds: number[];
            waves: {
                1: number[];
                2: number[];
                3: number[];
            };
            equipDropRate: number;
            qualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色: number;
                红色: number;
                彩色: number;
            };
            herbDropRate: number;
            herbQualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色: number;
                红色: number;
                彩色: number;
            };
            skillDropRate: number;
            skillQualityRatio: {
                白色: number;
                绿色: number;
                蓝色: number;
                紫色: number;
                金色: number;
                红色: number;
                彩色: number;
            };
        };
    }>;
    finishBattle(characterId: mongoose.Types.ObjectId, mapId: number, victory: boolean, extraExpPct?: number, currentHp?: number): Promise<{
        victory: boolean;
        rewards: null;
    } | {
        victory: boolean;
        rewards: {
            bonusExp: number;
            totalExp: number;
            exp: number;
            spiritStones: number;
            items: any[];
        };
    }>;
}
export declare const battleService: BattleService;
//# sourceMappingURL=BattleService.d.ts.map