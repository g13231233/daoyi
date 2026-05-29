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
    healEnemyPct: number;
    healSelfPct: number;
    healBlocked: boolean;
    tickCounter: number;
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
    shield: number;
    buffs: any[];
    dmgReduction: number;
    stealRate: number;
    regenPct: number;
    extraExpPct: number;
    shieldPct: number;
    attackBoost: number;
    skillBoost: number;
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
    hpCostPct: number;
    atkSpeedPct: number;
    extraExpBonus: number;
    onlineBonusPct: number;
    stealReductionPct: number;
    teamHealPct: number;
    monsterBurnDps?: number;
    monsterBurnRemaining?: number;
    monsterBurnAccum?: number;
    lastTickAt?: number;
    _cdAccum?: number;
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