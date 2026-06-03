import type { PlayerBattleState, MonsterPassiveState, SkillState, DamageNumber } from './BattleShared';
interface ActiveBossSkill {
    name: string;
    rarity: string;
    cooldown: number;
    remainingCooldown: number;
}
export interface HeavenBossState {
    id: number;
    name: string;
    tier: string;
    minRealm: string;
    hp: number;
    maxHp: number;
    attack: number;
    skill: number;
    defense: number;
    speed: number;
    critRate: number;
    critDmg: number;
    dodge: number;
    hit: number;
    block: number;
    thorns: number;
    lifeSteal: number;
    penetrate: number;
    passives: MonsterPassiveState[];
    activeSkills: ActiveBossSkill[];
    expReward: number;
    stoneReward: number;
    spawnTime: number;
    defeated: boolean;
    defeatedAt: number | null;
    killedBy: string | null;
    killedByName: string | null;
    totalAttempts: number;
    monsterBurnDps: number;
    monsterBurnDuration: number;
    monsterBurnRemaining: number;
    monsterBurnAccum: number;
    monsterHealBlocked: boolean;
    monsterShield: number;
    monsterTickCounter: number;
    monsterRegenAccum: number;
    monsterHpCostAccum: number;
}
export declare function hasPlayerAttempted(characterId: string): boolean;
export declare function markPlayerAttempted(characterId: string): void;
interface BattleRewardItem {
    type: string;
    name: string;
    quantity: number;
}
export interface BattleRecordEntry {
    rank: number;
    characterId: string;
    characterName: string;
    totalDamage: number;
    isLastHit: boolean;
    rewards: BattleRewardItem[];
    spiritStoneReward: number;
}
export interface HeavenBossBattleRecord {
    bossName: string;
    bossTier: string;
    killedAt: number;
    killedByName: string;
    totalParticipants: number;
    entries: BattleRecordEntry[];
}
export declare function claimPendingRewards(characterId: string, character: any): Promise<{
    exp: number;
    spiritStones: number;
    items: BattleRewardItem[];
    rank: number;
    isLastHit: boolean;
} | null>;
export declare function getLastBattleRecord(): HeavenBossBattleRecord | null;
export declare function getRealmIndex(realm: string): number;
export declare function generateBoss(averageRealmIndex: number, playerCount: number): HeavenBossState;
export declare function getCurrentBoss(): HeavenBossState | null;
export declare function getOrCreateBoss(averageRealmIndex: number, playerCount: number): HeavenBossState;
export declare function refreshBoss(averageRealmIndex: number, playerCount: number): HeavenBossState;
export declare function getParticipantCount(): number;
export declare function getBossProgress(): number;
export interface HeavenBossBattleStartResult {
    player: PlayerBattleState;
    boss: any;
    skills: SkillState[];
    passiveSkills: MonsterPassiveState[];
}
export declare function startBattle(characterId: string, character: any, attrs: any, passiveEffects: Array<{
    name: string;
    rarity: string;
    effect: Record<string, number>;
}>, activeSkillList: Array<{
    name: string;
    rarity: string;
}>, boss: HeavenBossState): HeavenBossBattleStartResult;
export interface HeavenBossTickResult {
    player: PlayerBattleState;
    boss: any;
    damageNumbers: DamageNumber[];
    finished: boolean;
    victory: boolean;
    killStolen: boolean;
    skillCooldowns: {
        index: number;
        remaining: number;
    }[];
}
export declare function processBattleTick(characterId: string, characterName: string, nameEffect?: string, skillIndex?: number): HeavenBossTickResult | null;
export declare function clearBattleSession(characterId: string): void;
export interface HeavenBossRankingEntry {
    rank: number;
    characterId: string;
    name: string;
    totalDamage: number;
}
export declare function getRankings(): {
    rankings: HeavenBossRankingEntry[];
    totalPlayers: number;
};
export {};
//# sourceMappingURL=HeavenBossService.d.ts.map