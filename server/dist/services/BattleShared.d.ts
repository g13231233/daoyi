import { MONSTER_CONFIG } from '../types/game';
export interface WaveConfig {
    currentWave: number;
    totalWaves: number;
}
export interface MonsterState {
    id: number;
    name: string;
    hp: number;
    maxHp: number;
    attack: number;
    skill: number;
    defense: number;
    speed: number;
    critRate: number;
    critDmg: number;
    dodge: number;
    burnDps: number;
    burnDuration: number;
    burnRemaining: number;
    burnAccum: number;
    activeSkills: {
        name: string;
        rarity: string;
        cooldown: number;
        remainingCooldown: number;
    }[];
    passives: MonsterPassiveState[];
    shield: number;
    attackBoost: number;
    dmgReduction: number;
    stealRate: number;
    regenPct: number;
    shieldPct: number;
    swordTrigger: number;
    swordDmgPct: number;
    penetratePct: number;
    hpPctBonus: number;
    heartDemonTrigger: number;
    heartDemonDmg: number;
    healSelfPct: number;
    healBlocked: boolean;
    tickCounter: number;
    hpCostPct: number;
    atkSpeedPct: number;
    block: number;
    thorns: number;
    hit: number;
    lifeSteal: number;
    fortune: number;
    controlImmune: number;
    penetrate: number;
    healAmplify: number;
    slowPct: number;
    vulnerabilityPct: number;
    debuffRemaining: number;
    hotHealPct: number;
    hotRemaining: number;
    hotAccum: number;
    regenAccum: number;
    hpCostAccum: number;
}
export interface MonsterPassiveState {
    name: string;
    rarity: string;
}
export interface PlayerBattleState {
    hp: number;
    maxHp: number;
    attack: number;
    baseAttack: number;
    skill: number;
    defense: number;
    critRate: number;
    critDmg: number;
    dodge: number;
    speed: number;
    hit: number;
    shield: number;
    buffs: any[];
    dmgReduction: number;
    stealRate: number;
    lifeSteal: number;
    controlImmune: number;
    block: number;
    thorns: number;
    penetrate: number;
    healAmplify: number;
    regenPct: number;
    extraExpPct: number;
    shieldPct: number;
    attackBoost: number;
    swordTrigger: number;
    swordDmgPct: number;
    penetratePct: number;
    hpPctBonus: number;
    burnReduction: number;
    burnDodgePct: number;
    healBlocked: boolean;
    isPvpBattle: boolean;
    autoRescuePct: number;
    autoRescueUsed: boolean;
    autoRescueFullPct: number;
    autoRescueFullUsed: boolean;
    hpCostPct: number;
    atkSpeedPct: number;
    extraExpBonus: number;
    onlineBonusPct: number;
    stealReductionPct: number;
    teamHealPct: number;
    heartDemonTrigger: number;
    heartDemonDmg: number;
    monsterSlowPct?: number;
    monsterVulnPct?: number;
    monsterDebuffRemaining?: number;
    hotHealPct?: number;
    hotRemaining?: number;
    hotAccum?: number;
    monsterBurnDps?: number;
    monsterBurnRemaining?: number;
    monsterBurnAccum?: number;
    lastTickAt?: number;
    _cdAccum?: number;
    regenAccum?: number;
    hpCostAccum?: number;
}
export interface SkillState {
    index: number;
    name: string;
    rarity: string;
    cooldown: number;
    remainingCooldown: number;
    type: 'active' | 'passive';
}
export interface DamageNumber {
    type: 'player_attack' | 'monster_attack' | 'skill' | 'burn' | 'passive' | 'regen' | 'shield';
    target: number;
    value: number;
    isCrit: boolean;
    isDodge: boolean;
    label?: string;
}
/**
 * Build MonsterState[] from MONSTER_CONFIG entries by monster IDs.
 * Supports spawning specific monsters (e.g. for wave transitions).
 */
export declare function buildMonsterStates(monsterConfigs: typeof MONSTER_CONFIG): MonsterState[];
export declare function buildPlayerState(attrs: any, character: any, passiveEffects: any[], isPvp?: boolean): PlayerBattleState;
export declare function useSkill(skillIndex: number, player: PlayerBattleState, monsters: MonsterState[], skills: SkillState[]): {
    player: PlayerBattleState;
    monsters: MonsterState[];
    damageNumbers: DamageNumber[];
    skillCooldowns: {
        index: number;
        remaining: number;
    }[];
} | null;
export interface BattleTickResult {
    player: PlayerBattleState;
    monsters: MonsterState[];
    damageNumbers: DamageNumber[];
    finished: boolean;
    victory: boolean;
    skillCooldowns: {
        index: number;
        remaining: number;
    }[];
}
export declare function processTick(player: PlayerBattleState, monsters: MonsterState[], skills: SkillState[], skillIndex?: number): BattleTickResult;
//# sourceMappingURL=BattleShared.d.ts.map