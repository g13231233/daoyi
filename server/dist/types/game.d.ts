export declare const EQUIPMENT_QUALITIES: readonly ["白色", "绿色", "蓝色", "紫色", "金色", "红色", "彩色"];
export type EquipmentQuality = typeof EQUIPMENT_QUALITIES[number];
export declare const EQUIPMENT_SLOTS: readonly ["武器", "头部", "胸部", "手部", "腿部", "脚部", "法器", "披风"];
export type EquipmentSlot = typeof EQUIPMENT_SLOTS[number];
export declare const BAG_TABS: readonly ["全部", "装备", "丹药", "材料", "道具"];
export declare const REALMS: readonly ["练气", "筑基", "金丹", "元婴", "化神", "炼虚", "合体", "大乘", "渡劫", "仙尊", "圣尊", "道尊"];
export type Realm = typeof REALMS[number];
export declare const SKILL_RARITIES: readonly ["白色", "绿色", "蓝色", "紫色", "金色", "红色", "彩色"];
export type SkillRarity = typeof SKILL_RARITIES[number];
export declare const PILL_TYPES: readonly ["突破丹", "疏经丹", "活血丹", "攻法丹", "防法丹", "龙涎丹", "浩元丹", "云虚丹", "玄清丹", "金鼎丹", "辟邪丹", "体力丹", "混元丹"];
export declare const ITEM_TYPES: readonly ["功法残卷", "天机密令", "仙界令牌", "挑战书", "万神帖", "灵石"];
export type PillType = typeof PILL_TYPES[number];
export interface WorldBossSkill {
    name: string;
    type: 'passive' | 'active';
    description: string;
}
export interface IWorldBossConfig {
    id: string;
    name: string;
    type: 'shenshou' | 'shengshou' | 'moshou';
    combatType: 'defense' | 'balance' | 'aggressive';
    baseHp: number;
    baseAttack: number;
    baseDefense: number;
    critRate: number;
    critDmg: number;
    skills: WorldBossSkill[];
    timeLimit: number;
    minRealm: string;
}
export interface ParticipantData {
    characterId: string;
    name: string;
    realm: string;
    totalDamage: number;
    reviveCount: number;
    enterCount: number;
    isInBattle: boolean;
    isHunting: boolean;
    joinedAt: Date;
    lastEnterAt: Date;
}
export interface DamageRankEntry {
    rank: number;
    characterId: string;
    name: string;
    totalDamage: number;
}
export interface RewardItem {
    itemId: string;
    itemName: string;
    quantity: number;
}
export interface IBattleReward {
    sessionId: string;
    characterId: string;
    rank: number;
    totalDamage: number;
    isKilled: boolean;
    items: RewardItem[];
    exp: number;
    spiritStone?: number;
    createdAt: Date;
}
export type BossInstanceStatus = 'prepare' | 'fighting' | 'reward' | 'cooldown';
export declare const WORLD_BOSS_CONFIGS: IWorldBossConfig[];
export declare const BOSS_COMBAT_MULTIPLIERS: Record<string, {
    hp: number;
    attack: number;
    defense: number;
}>;
export interface Attributes {
    hp: number;
    attack: number;
    skill: number;
    defense: number;
    critRate: number;
    critDmg: number;
    dodge: number;
    speed: number;
}
export interface AttributeParts {
    base: Attributes;
    equipment: Attributes;
    setBonus: Attributes;
    skillPercent: {
        hp: number;
        attack: number;
        skill: number;
        defense: number;
        critRate: number;
        critDmg: number;
        dodge: number;
        speed: number;
        all: number;
    };
    pillBuff: {
        expBoost: number;
        hpRegen: number;
        attackBoost: number;
        defenseBoost: number;
    };
}
export interface AffixEntry {
    type: string;
    value: number;
}
export interface ApiResponse<T = any> {
    code: number;
    message: string;
    data: T;
}
export interface BattleTick {
    timestamp: number;
    player: {
        hp: number;
        maxHp: number;
        shield: number;
        buffs: any[];
    };
    monsters: {
        id: number;
        hp: number;
        maxHp: number;
        target: number | null;
    }[];
    skillCooldowns: {
        index: number;
        remaining: number;
    }[];
    damageNumbers: {
        type: 'player' | 'monster' | 'skill';
        target: number;
        value: number;
        isCrit: boolean;
        isDodge: boolean;
    }[];
}
export interface BattleReward {
    exp: number;
    spiritStones: number;
    items: RewardItem[];
}
export interface RewardItem {
    type: 'equipment' | 'skill' | 'pill' | 'material';
    id?: string;
    name: string;
    quantity: number;
    quality?: string;
}
export declare const REALM_CONFIG: {
    name: string;
    baseExp: number;
    breakthroughRate: number;
    cultivationRate: number;
    index: number;
}[];
/**
 * Calculate the exp required to break through from the current sub-level.
 * Each sub-level within a realm costs progressively more.
 * Formula: baseExp × (0.4 + 0.2 × realmLevel)
 *   Level 1: 0.6x, Level 2: 0.8x, ..., Level 9: 2.2x
 */
export declare function getExpRequired(baseExp: number, realmLevel: number): number;
export declare const MAP_CONFIG: ({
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
        绿色?: undefined;
        蓝色?: undefined;
        紫色?: undefined;
        金色?: undefined;
        红色?: undefined;
    };
    skillDropRate: number;
    skillQualityRatio: {
        白色: number;
        绿色?: undefined;
        蓝色?: undefined;
        紫色?: undefined;
        金色?: undefined;
        红色?: undefined;
    };
    pillDropRate?: undefined;
    pillQualityRatio?: undefined;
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
    pillDropRate: number;
    pillQualityRatio: {
        白色: number;
        绿色?: undefined;
        蓝色?: undefined;
        紫色?: undefined;
        金色?: undefined;
        红色?: undefined;
    };
    skillDropRate: number;
    skillQualityRatio: {
        白色: number;
        绿色?: undefined;
        蓝色?: undefined;
        紫色?: undefined;
        金色?: undefined;
        红色?: undefined;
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
        蓝色?: undefined;
        紫色?: undefined;
        金色?: undefined;
        红色?: undefined;
    };
    skillDropRate: number;
    skillQualityRatio: {
        白色: number;
        绿色: number;
        蓝色?: undefined;
        紫色?: undefined;
        金色?: undefined;
        红色?: undefined;
    };
    pillDropRate?: undefined;
    pillQualityRatio?: undefined;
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
    pillDropRate: number;
    pillQualityRatio: {
        白色: number;
        绿色: number;
        蓝色?: undefined;
        紫色?: undefined;
        金色?: undefined;
        红色?: undefined;
    };
    skillDropRate: number;
    skillQualityRatio: {
        白色: number;
        绿色: number;
        蓝色?: undefined;
        紫色?: undefined;
        金色?: undefined;
        红色?: undefined;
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
        紫色?: undefined;
        金色?: undefined;
        红色?: undefined;
    };
    skillDropRate: number;
    skillQualityRatio: {
        白色: number;
        绿色: number;
        蓝色: number;
        紫色?: undefined;
        金色?: undefined;
        红色?: undefined;
    };
    pillDropRate?: undefined;
    pillQualityRatio?: undefined;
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
    pillDropRate: number;
    pillQualityRatio: {
        白色: number;
        绿色: number;
        蓝色: number;
        紫色?: undefined;
        金色?: undefined;
        红色?: undefined;
    };
    skillDropRate: number;
    skillQualityRatio: {
        白色: number;
        绿色: number;
        蓝色: number;
        紫色?: undefined;
        金色?: undefined;
        红色?: undefined;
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
        金色?: undefined;
        红色?: undefined;
    };
    skillDropRate: number;
    skillQualityRatio: {
        白色: number;
        绿色: number;
        蓝色: number;
        紫色: number;
        金色?: undefined;
        红色?: undefined;
    };
    pillDropRate?: undefined;
    pillQualityRatio?: undefined;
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
    pillDropRate: number;
    pillQualityRatio: {
        白色: number;
        绿色: number;
        蓝色: number;
        紫色: number;
        金色?: undefined;
        红色?: undefined;
    };
    skillDropRate: number;
    skillQualityRatio: {
        白色: number;
        绿色: number;
        蓝色: number;
        紫色: number;
        金色?: undefined;
        红色?: undefined;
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
        红色?: undefined;
    };
    skillDropRate: number;
    skillQualityRatio: {
        白色: number;
        绿色: number;
        蓝色: number;
        紫色: number;
        金色: number;
        红色?: undefined;
    };
    pillDropRate?: undefined;
    pillQualityRatio?: undefined;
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
    pillDropRate: number;
    pillQualityRatio: {
        白色: number;
        绿色: number;
        蓝色: number;
        紫色: number;
        金色: number;
        红色?: undefined;
    };
    skillDropRate: number;
    skillQualityRatio: {
        白色: number;
        绿色: number;
        蓝色: number;
        紫色: number;
        金色: number;
        红色?: undefined;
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
        紫色: number;
        金色: number;
        红色: number;
        白色?: undefined;
        绿色?: undefined;
        蓝色?: undefined;
    };
    skillDropRate: number;
    skillQualityRatio: {
        白色: number;
        绿色: number;
        蓝色: number;
        紫色: number;
        金色: number;
        红色: number;
    };
    pillDropRate?: undefined;
    pillQualityRatio?: undefined;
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
    pillDropRate: number;
    pillQualityRatio: {
        白色: number;
        绿色: number;
        蓝色: number;
        紫色: number;
        金色: number;
        红色: number;
    };
    skillDropRate: number;
    skillQualityRatio: {
        白色: number;
        绿色: number;
        蓝色: number;
        紫色: number;
        金色: number;
        红色: number;
    };
    qualityRatio?: undefined;
})[];
export declare const MONSTER_CONFIG: {
    id: number;
    name: string;
    mapId: number;
    hp: number;
    attack: number;
    skill: number;
    defense: number;
    speed: number;
    critRate: number;
    critDmg: number;
    dodge: number;
    expReward: number;
    stoneReward: number;
    passives: {
        name: string;
        rarity: string;
    }[];
    activeSkills: {
        name: string;
        rarity: string;
    }[];
}[];
export declare const EQUIPMENT_ATTR_VARIANCE: Record<string, number>;
export declare const EQUIPMENT_SETS: Record<string, {
    name: string;
    quality: string;
    slots: Record<string, {
        attack?: number;
        skill?: number;
        defense?: number;
        hp?: number;
        dodge?: number;
    }>;
    setBonus: {
        2: Record<string, number>;
        4: Record<string, number>;
        6: Record<string, number>;
        8: Record<string, number>;
    };
    affixCount: number;
    affixRange: [number, number];
}>;
export declare const EQUIPMENT_PIECE_NAMES: Record<string, Record<string, string>>;
export declare const ACTIVE_SKILLS: {
    玄雷天诀: {
        name: string;
        type: "active";
        description: string;
        damageByRarity: {
            白色: {
                multiplier: number;
                hits: number;
                cooldown: number;
            };
            绿色: {
                multiplier: number;
                hits: number;
                cooldown: number;
            };
            蓝色: {
                multiplier: number;
                hits: number;
                cooldown: number;
            };
            紫色: {
                multiplier: number;
                hits: number;
                cooldown: number;
            };
            金色: {
                multiplier: number;
                hits: number;
                cooldown: number;
            };
            红色: {
                multiplier: number;
                hits: number;
                cooldown: number;
            };
            彩色: {
                multiplier: number;
                hits: number;
                cooldown: number;
            };
        };
    };
    焚焱天诀: {
        name: string;
        type: "active";
        description: string;
        damageByRarity: {
            白色: {
                multiplier: number;
                burnDps: number;
                burnDuration: number;
                cooldown: number;
            };
            绿色: {
                multiplier: number;
                burnDps: number;
                burnDuration: number;
                cooldown: number;
            };
            蓝色: {
                multiplier: number;
                burnDps: number;
                burnDuration: number;
                cooldown: number;
            };
            紫色: {
                multiplier: number;
                burnDps: number;
                burnDuration: number;
                cooldown: number;
            };
            金色: {
                multiplier: number;
                burnDps: number;
                burnDuration: number;
                cooldown: number;
            };
            红色: {
                multiplier: number;
                burnDps: number;
                burnDuration: number;
                cooldown: number;
            };
            彩色: {
                multiplier: number;
                burnDps: number;
                burnDuration: number;
                cooldown: number;
            };
        };
    };
};
export declare const PASSIVE_SKILLS: {
    太阴冥咒: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                triggerRate: number;
                damagePct: number;
            };
            绿色: {
                triggerRate: number;
                damagePct: number;
            };
            蓝色: {
                triggerRate: number;
                damagePct: number;
            };
            紫色: {
                triggerRate: number;
                damagePct: number;
            };
            金色: {
                triggerRate: number;
                damagePct: number;
            };
            红色: {
                triggerRate: number;
                damagePct: number;
            };
            彩色: {
                triggerRate: number;
                damagePct: number;
            };
        };
    };
    玄甲真经: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                dmgReduction: number;
            };
            绿色: {
                dmgReduction: number;
            };
            蓝色: {
                dmgReduction: number;
            };
            紫色: {
                dmgReduction: number;
            };
            金色: {
                dmgReduction: number;
            };
            红色: {
                dmgReduction: number;
            };
            彩色: {
                dmgReduction: number;
            };
        };
    };
    五气朝元: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                stealRate: number;
            };
            绿色: {
                stealRate: number;
            };
            蓝色: {
                stealRate: number;
            };
            紫色: {
                stealRate: number;
            };
            金色: {
                stealRate: number;
            };
            红色: {
                stealRate: number;
            };
            彩色: {
                stealRate: number;
            };
        };
    };
    吸星大法: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                expBonus: number;
            };
            绿色: {
                expBonus: number;
            };
            蓝色: {
                expBonus: number;
            };
            紫色: {
                expBonus: number;
            };
            金色: {
                expBonus: number;
            };
            红色: {
                expBonus: number;
            };
            彩色: {
                expBonus: number;
            };
        };
    };
    金钟神笈: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                shieldPct: number;
            };
            绿色: {
                shieldPct: number;
            };
            蓝色: {
                shieldPct: number;
            };
            紫色: {
                shieldPct: number;
            };
            金色: {
                shieldPct: number;
            };
            红色: {
                shieldPct: number;
            };
            彩色: {
                shieldPct: number;
            };
        };
    };
    回春要术: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                regenPct: number;
            };
            绿色: {
                regenPct: number;
            };
            蓝色: {
                regenPct: number;
            };
            紫色: {
                regenPct: number;
            };
            金色: {
                regenPct: number;
            };
            红色: {
                regenPct: number;
            };
            彩色: {
                regenPct: number;
            };
        };
    };
    化血魔功: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                hpCostPct: number;
                atkSpeedPct: number;
            };
            绿色: {
                hpCostPct: number;
                atkSpeedPct: number;
            };
            蓝色: {
                hpCostPct: number;
                atkSpeedPct: number;
            };
            紫色: {
                hpCostPct: number;
                atkSpeedPct: number;
            };
            金色: {
                hpCostPct: number;
                atkSpeedPct: number;
            };
            红色: {
                hpCostPct: number;
                atkSpeedPct: number;
            };
            彩色: {
                hpCostPct: number;
                atkSpeedPct: number;
            };
        };
    };
    崔金断玉: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                attackPct: number;
                skillPct: number;
            };
            绿色: {
                attackPct: number;
                skillPct: number;
            };
            蓝色: {
                attackPct: number;
                skillPct: number;
            };
            紫色: {
                attackPct: number;
                skillPct: number;
            };
            金色: {
                attackPct: number;
                skillPct: number;
            };
            红色: {
                attackPct: number;
                skillPct: number;
            };
            彩色: {
                attackPct: number;
                skillPct: number;
            };
        };
    };
    万剑朝宗: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                triggerRate: number;
                swordDmgPct: number;
            };
            绿色: {
                triggerRate: number;
                swordDmgPct: number;
            };
            蓝色: {
                triggerRate: number;
                swordDmgPct: number;
            };
            紫色: {
                triggerRate: number;
                swordDmgPct: number;
            };
            金色: {
                triggerRate: number;
                swordDmgPct: number;
            };
            红色: {
                triggerRate: number;
                swordDmgPct: number;
            };
            彩色: {
                triggerRate: number;
                swordDmgPct: number;
            };
        };
    };
    法天象地: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                hpPct: number;
            };
            绿色: {
                hpPct: number;
            };
            蓝色: {
                hpPct: number;
            };
            紫色: {
                hpPct: number;
            };
            金色: {
                hpPct: number;
            };
            红色: {
                hpPct: number;
            };
            彩色: {
                hpPct: number;
            };
        };
    };
    破甲秘术: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                penetratePct: number;
            };
            绿色: {
                penetratePct: number;
            };
            蓝色: {
                penetratePct: number;
            };
            紫色: {
                penetratePct: number;
            };
            金色: {
                penetratePct: number;
            };
            红色: {
                penetratePct: number;
            };
            彩色: {
                penetratePct: number;
            };
        };
    };
    普渡众仙: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                perPlayerPct: number;
                maxPct: number;
            };
            绿色: {
                perPlayerPct: number;
                maxPct: number;
            };
            蓝色: {
                perPlayerPct: number;
                maxPct: number;
            };
            紫色: {
                perPlayerPct: number;
                maxPct: number;
            };
            金色: {
                perPlayerPct: number;
                maxPct: number;
            };
            红色: {
                perPlayerPct: number;
                maxPct: number;
            };
            彩色: {
                perPlayerPct: number;
                maxPct: number;
            };
        };
    };
    仁心真经: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                teamHealPct: number;
            };
            绿色: {
                teamHealPct: number;
            };
            蓝色: {
                teamHealPct: number;
            };
            紫色: {
                teamHealPct: number;
            };
            金色: {
                teamHealPct: number;
            };
            红色: {
                teamHealPct: number;
            };
            彩色: {
                teamHealPct: number;
            };
        };
    };
    五色神诀: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                reductionPct: number;
            };
            绿色: {
                reductionPct: number;
            };
            蓝色: {
                reductionPct: number;
            };
            紫色: {
                reductionPct: number;
            };
            金色: {
                reductionPct: number;
            };
            红色: {
                reductionPct: number;
            };
            彩色: {
                reductionPct: number;
            };
        };
    };
    御火秘典: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                burnReduction: number;
                burnDodgePct: number;
            };
            绿色: {
                burnReduction: number;
                burnDodgePct: number;
            };
            蓝色: {
                burnReduction: number;
                burnDodgePct: number;
            };
            紫色: {
                burnReduction: number;
                burnDodgePct: number;
            };
            金色: {
                burnReduction: number;
                burnDodgePct: number;
            };
            红色: {
                burnReduction: number;
                burnDodgePct: number;
            };
            彩色: {
                burnReduction: number;
                burnDodgePct: number;
            };
        };
    };
};
export declare const ALL_SKILLS: {
    太阴冥咒: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                triggerRate: number;
                damagePct: number;
            };
            绿色: {
                triggerRate: number;
                damagePct: number;
            };
            蓝色: {
                triggerRate: number;
                damagePct: number;
            };
            紫色: {
                triggerRate: number;
                damagePct: number;
            };
            金色: {
                triggerRate: number;
                damagePct: number;
            };
            红色: {
                triggerRate: number;
                damagePct: number;
            };
            彩色: {
                triggerRate: number;
                damagePct: number;
            };
        };
    };
    玄甲真经: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                dmgReduction: number;
            };
            绿色: {
                dmgReduction: number;
            };
            蓝色: {
                dmgReduction: number;
            };
            紫色: {
                dmgReduction: number;
            };
            金色: {
                dmgReduction: number;
            };
            红色: {
                dmgReduction: number;
            };
            彩色: {
                dmgReduction: number;
            };
        };
    };
    五气朝元: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                stealRate: number;
            };
            绿色: {
                stealRate: number;
            };
            蓝色: {
                stealRate: number;
            };
            紫色: {
                stealRate: number;
            };
            金色: {
                stealRate: number;
            };
            红色: {
                stealRate: number;
            };
            彩色: {
                stealRate: number;
            };
        };
    };
    吸星大法: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                expBonus: number;
            };
            绿色: {
                expBonus: number;
            };
            蓝色: {
                expBonus: number;
            };
            紫色: {
                expBonus: number;
            };
            金色: {
                expBonus: number;
            };
            红色: {
                expBonus: number;
            };
            彩色: {
                expBonus: number;
            };
        };
    };
    金钟神笈: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                shieldPct: number;
            };
            绿色: {
                shieldPct: number;
            };
            蓝色: {
                shieldPct: number;
            };
            紫色: {
                shieldPct: number;
            };
            金色: {
                shieldPct: number;
            };
            红色: {
                shieldPct: number;
            };
            彩色: {
                shieldPct: number;
            };
        };
    };
    回春要术: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                regenPct: number;
            };
            绿色: {
                regenPct: number;
            };
            蓝色: {
                regenPct: number;
            };
            紫色: {
                regenPct: number;
            };
            金色: {
                regenPct: number;
            };
            红色: {
                regenPct: number;
            };
            彩色: {
                regenPct: number;
            };
        };
    };
    化血魔功: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                hpCostPct: number;
                atkSpeedPct: number;
            };
            绿色: {
                hpCostPct: number;
                atkSpeedPct: number;
            };
            蓝色: {
                hpCostPct: number;
                atkSpeedPct: number;
            };
            紫色: {
                hpCostPct: number;
                atkSpeedPct: number;
            };
            金色: {
                hpCostPct: number;
                atkSpeedPct: number;
            };
            红色: {
                hpCostPct: number;
                atkSpeedPct: number;
            };
            彩色: {
                hpCostPct: number;
                atkSpeedPct: number;
            };
        };
    };
    崔金断玉: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                attackPct: number;
                skillPct: number;
            };
            绿色: {
                attackPct: number;
                skillPct: number;
            };
            蓝色: {
                attackPct: number;
                skillPct: number;
            };
            紫色: {
                attackPct: number;
                skillPct: number;
            };
            金色: {
                attackPct: number;
                skillPct: number;
            };
            红色: {
                attackPct: number;
                skillPct: number;
            };
            彩色: {
                attackPct: number;
                skillPct: number;
            };
        };
    };
    万剑朝宗: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                triggerRate: number;
                swordDmgPct: number;
            };
            绿色: {
                triggerRate: number;
                swordDmgPct: number;
            };
            蓝色: {
                triggerRate: number;
                swordDmgPct: number;
            };
            紫色: {
                triggerRate: number;
                swordDmgPct: number;
            };
            金色: {
                triggerRate: number;
                swordDmgPct: number;
            };
            红色: {
                triggerRate: number;
                swordDmgPct: number;
            };
            彩色: {
                triggerRate: number;
                swordDmgPct: number;
            };
        };
    };
    法天象地: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                hpPct: number;
            };
            绿色: {
                hpPct: number;
            };
            蓝色: {
                hpPct: number;
            };
            紫色: {
                hpPct: number;
            };
            金色: {
                hpPct: number;
            };
            红色: {
                hpPct: number;
            };
            彩色: {
                hpPct: number;
            };
        };
    };
    破甲秘术: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                penetratePct: number;
            };
            绿色: {
                penetratePct: number;
            };
            蓝色: {
                penetratePct: number;
            };
            紫色: {
                penetratePct: number;
            };
            金色: {
                penetratePct: number;
            };
            红色: {
                penetratePct: number;
            };
            彩色: {
                penetratePct: number;
            };
        };
    };
    普渡众仙: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                perPlayerPct: number;
                maxPct: number;
            };
            绿色: {
                perPlayerPct: number;
                maxPct: number;
            };
            蓝色: {
                perPlayerPct: number;
                maxPct: number;
            };
            紫色: {
                perPlayerPct: number;
                maxPct: number;
            };
            金色: {
                perPlayerPct: number;
                maxPct: number;
            };
            红色: {
                perPlayerPct: number;
                maxPct: number;
            };
            彩色: {
                perPlayerPct: number;
                maxPct: number;
            };
        };
    };
    仁心真经: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                teamHealPct: number;
            };
            绿色: {
                teamHealPct: number;
            };
            蓝色: {
                teamHealPct: number;
            };
            紫色: {
                teamHealPct: number;
            };
            金色: {
                teamHealPct: number;
            };
            红色: {
                teamHealPct: number;
            };
            彩色: {
                teamHealPct: number;
            };
        };
    };
    五色神诀: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                reductionPct: number;
            };
            绿色: {
                reductionPct: number;
            };
            蓝色: {
                reductionPct: number;
            };
            紫色: {
                reductionPct: number;
            };
            金色: {
                reductionPct: number;
            };
            红色: {
                reductionPct: number;
            };
            彩色: {
                reductionPct: number;
            };
        };
    };
    御火秘典: {
        name: string;
        type: "passive";
        description: string;
        effectByRarity: {
            白色: {
                burnReduction: number;
                burnDodgePct: number;
            };
            绿色: {
                burnReduction: number;
                burnDodgePct: number;
            };
            蓝色: {
                burnReduction: number;
                burnDodgePct: number;
            };
            紫色: {
                burnReduction: number;
                burnDodgePct: number;
            };
            金色: {
                burnReduction: number;
                burnDodgePct: number;
            };
            红色: {
                burnReduction: number;
                burnDodgePct: number;
            };
            彩色: {
                burnReduction: number;
                burnDodgePct: number;
            };
        };
    };
    玄雷天诀: {
        name: string;
        type: "active";
        description: string;
        damageByRarity: {
            白色: {
                multiplier: number;
                hits: number;
                cooldown: number;
            };
            绿色: {
                multiplier: number;
                hits: number;
                cooldown: number;
            };
            蓝色: {
                multiplier: number;
                hits: number;
                cooldown: number;
            };
            紫色: {
                multiplier: number;
                hits: number;
                cooldown: number;
            };
            金色: {
                multiplier: number;
                hits: number;
                cooldown: number;
            };
            红色: {
                multiplier: number;
                hits: number;
                cooldown: number;
            };
            彩色: {
                multiplier: number;
                hits: number;
                cooldown: number;
            };
        };
    };
    焚焱天诀: {
        name: string;
        type: "active";
        description: string;
        damageByRarity: {
            白色: {
                multiplier: number;
                burnDps: number;
                burnDuration: number;
                cooldown: number;
            };
            绿色: {
                multiplier: number;
                burnDps: number;
                burnDuration: number;
                cooldown: number;
            };
            蓝色: {
                multiplier: number;
                burnDps: number;
                burnDuration: number;
                cooldown: number;
            };
            紫色: {
                multiplier: number;
                burnDps: number;
                burnDuration: number;
                cooldown: number;
            };
            金色: {
                multiplier: number;
                burnDps: number;
                burnDuration: number;
                cooldown: number;
            };
            红色: {
                multiplier: number;
                burnDps: number;
                burnDuration: number;
                cooldown: number;
            };
            彩色: {
                multiplier: number;
                burnDps: number;
                burnDuration: number;
                cooldown: number;
            };
        };
    };
};
export interface TowerMonsterConfig {
    name: string;
    hp: number;
    attack: number;
    skill: number;
    defense: number;
    speed: number;
    critRate: number;
    critDmg: number;
    dodge: number;
    expReward: number;
    stoneReward: number;
    passives: {
        name: string;
        rarity: string;
    }[];
    activeSkills: {
        name: string;
        rarity: string;
    }[];
    isBoss: boolean;
}
export declare const TOWER_BASE_MONSTER: {
    hp: number;
    attack: number;
    skill: number;
    defense: number;
    speed: number;
    critRate: number;
    critDmg: number;
    dodge: number;
    expReward: number;
    stoneReward: number;
};
export declare const TOWER_MONSTER_PASSIVE_POOL: string[];
export declare const PILL_CONFIG: Record<string, {
    name: string;
    type: '持续' | '即时' | '特殊';
    description: string;
    effect: Record<string, number>;
    duration?: number;
}>;
//# sourceMappingURL=game.d.ts.map