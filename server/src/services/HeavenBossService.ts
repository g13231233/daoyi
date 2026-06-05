import { PASSIVE_SKILLS, ACTIVE_SKILLS } from '../types/game';
import { Equipment, Skill } from '../models';
import { AppError } from '../middleware';
import type {
  PlayerBattleState, MonsterState, MonsterPassiveState,
  SkillState, DamageNumber,
} from './BattleShared';
import { processTick, buildPlayerState } from './BattleShared';
import { achievementService } from './AchievementService';
import { getIO } from '../socket';

// ── World Boss Name Pool ──
const BOSS_NAMES = [
  '浑天魔龙', '九幽冥凤', '太初古麒麟', '鸿蒙饕餮', '混沌梼杌',
  '星辰穷奇', '太古应龙', '不灭玄龟', '焚天火凤', '天罡白虎',
  '地煞青龙', '玄冥螭吻', '紫霄雷兽', '无极鲲鹏', '太虚貔貅',
];

interface BossTier {
  name: string;
  minRealm: string;
  hpRange: [number, number];
  attackRange: [number, number];
  skillRange: [number, number];
  defenseRange: [number, number];
  speedRange: [number, number];
  critRateRange: [number, number];
  critDmgRange: [number, number];
  dodgeRange: [number, number];
  hitRange?: [number, number];
  blockRange?: [number, number];
  thornsRange?: [number, number];
  lifeStealRange?: [number, number];
  penetrateRange?: [number, number];
  expReward: number;
  stoneReward: number;
}

const BOSS_TIERS: BossTier[] = [
  { name: '灵阶', minRealm: '练气', hpRange: [15000, 25000], attackRange: [80, 150], skillRange: [60, 120], defenseRange: [40, 80], speedRange: [0.5, 1.0], critRateRange: [0.05, 0.12], critDmgRange: [1.5, 1.8], dodgeRange: [0.03, 0.08], hitRange: [0.02, 0.05], expReward: 2000, stoneReward: 500 },
  { name: '玄阶', minRealm: '筑基', hpRange: [30000, 50000], attackRange: [150, 280], skillRange: [120, 220], defenseRange: [80, 150], speedRange: [0.6, 1.1], critRateRange: [0.08, 0.15], critDmgRange: [1.6, 1.9], dodgeRange: [0.04, 0.10], hitRange: [0.03, 0.06], blockRange: [0.01, 0.03], thornsRange: [0, 0.02], lifeStealRange: [0.01, 0.02], penetrateRange: [0.01, 0.03], expReward: 5000, stoneReward: 1200 },
  { name: '地阶', minRealm: '金丹', hpRange: [60000, 100000], attackRange: [280, 500], skillRange: [220, 400], defenseRange: [150, 280], speedRange: [0.7, 1.2], critRateRange: [0.10, 0.18], critDmgRange: [1.7, 2.0], dodgeRange: [0.05, 0.12], hitRange: [0.04, 0.08], blockRange: [0.02, 0.04], thornsRange: [0.01, 0.03], lifeStealRange: [0.01, 0.03], penetrateRange: [0.02, 0.05], expReward: 12000, stoneReward: 3000 },
  { name: '天阶', minRealm: '元婴', hpRange: [120000, 200000], attackRange: [500, 900], skillRange: [400, 700], defenseRange: [280, 500], speedRange: [0.8, 1.4], critRateRange: [0.12, 0.22], critDmgRange: [1.8, 2.1], dodgeRange: [0.06, 0.14], hitRange: [0.05, 0.10], blockRange: [0.03, 0.06], thornsRange: [0.02, 0.04], lifeStealRange: [0.02, 0.04], penetrateRange: [0.03, 0.07], expReward: 25000, stoneReward: 6000 },
  { name: '仙阶', minRealm: '化神', hpRange: [250000, 400000], attackRange: [900, 1600], skillRange: [700, 1300], defenseRange: [500, 900], speedRange: [1.0, 1.6], critRateRange: [0.15, 0.28], critDmgRange: [1.9, 2.2], dodgeRange: [0.08, 0.16], hitRange: [0.06, 0.12], blockRange: [0.04, 0.08], thornsRange: [0.03, 0.05], lifeStealRange: [0.03, 0.05], penetrateRange: [0.05, 0.10], expReward: 50000, stoneReward: 12000 },
  { name: '圣阶', minRealm: '炼虚', hpRange: [500000, 800000], attackRange: [1600, 2800], skillRange: [1300, 2200], defenseRange: [900, 1600], speedRange: [1.1, 1.8], critRateRange: [0.18, 0.32], critDmgRange: [2.0, 2.3], dodgeRange: [0.10, 0.20], hitRange: [0.08, 0.15], blockRange: [0.05, 0.10], thornsRange: [0.04, 0.06], lifeStealRange: [0.04, 0.06], penetrateRange: [0.08, 0.14], expReward: 100000, stoneReward: 25000 },
  { name: '神阶', minRealm: '合体', hpRange: [1000000, 1500000], attackRange: [2800, 5000], skillRange: [2200, 4000], defenseRange: [1600, 2800], speedRange: [1.2, 2.0], critRateRange: [0.20, 0.35], critDmgRange: [2.1, 2.5], dodgeRange: [0.12, 0.22], hitRange: [0.10, 0.20], blockRange: [0.06, 0.12], thornsRange: [0.05, 0.08], lifeStealRange: [0.05, 0.08], penetrateRange: [0.10, 0.18], expReward: 200000, stoneReward: 50000 },
];

interface ActiveBossSkill {
  name: string;
  rarity: string;
  cooldown: number;
  remainingCooldown: number;
}

// ── Shared boss (global HP, same for all) ──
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
  defeatedAt: number | null;     // timestamp when killed (for cooldown)
  killedBy: string | null;
  killedByName: string | null;
  totalAttempts: number;
  // Persistent burn / debuff state (survives tick rebuilds)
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

// ── Per-player battle session (player state only) ──
interface BattleSession {
  playerState: PlayerBattleState;
  skillStates: SkillState[];
}

// In-memory state
let currentBoss: HeavenBossState | null = null;
let bossIdCounter = 0;
let notifiedBossId = -1;
const battleSessions = new Map<string, BattleSession>();

// Per-player damage tracking for rankings
const playerDamages = new Map<string, { characterId: string; name: string; nameEffect: string; totalDamage: number }>();

// Track which players have already entered the current boss (first entry free)
const playerAttempted = new Set<string>();

export function hasPlayerAttempted(characterId: string): boolean {
  return playerAttempted.has(characterId);
}

export function markPlayerAttempted(characterId: string): void {
  playerAttempted.add(characterId);
}

// ── Battle Record & Reward System ──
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

let lastBattleRecord: HeavenBossBattleRecord | null = null;

// Pending rewards keyed by characterId, set when boss is killed
interface PendingReward {
  expReward: number;
  spiritStoneReward: number;
  items: BattleRewardItem[];
  rank: number;
  isLastHit: boolean;
}
const pendingRewards = new Map<string, PendingReward>();

const REWARD_POOL_LAST_HIT = ['功法残卷', '天机密令', '挑战书'];
const REWARD_POOL_TOP3 = ['功法残卷', '天机密令', '挑战书', '仙界令牌'];
const REWARD_POOL_RANK4_10 = ['功法残卷', '天机密令', '挑战书'];

function pickRandomItem(pool: string[]): string {
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateRankRewards(rank: number, isLastHit: boolean): { items: BattleRewardItem[]; spiritStone: number } {
  const items: BattleRewardItem[] = [];

  // 最后一击：额外给1个道具（叠加在排名奖励之上）
  if (isLastHit) {
    items.push({ type: 'material', name: pickRandomItem(REWARD_POOL_LAST_HIT), quantity: 1 });
  }

  if (rank <= 3) {
    // Rank 1-3: 3 random items (含仙界令牌)
    for (let i = 0; i < 3; i++) {
      items.push({ type: 'material', name: pickRandomItem(REWARD_POOL_TOP3), quantity: 1 });
    }
    return { items, spiritStone: 0 };
  }

  if (rank <= 10) {
    // Rank 4-10: 1 random item
    items.push({ type: 'material', name: pickRandomItem(REWARD_POOL_RANK4_10), quantity: 1 });
    return { items, spiritStone: 0 };
  }

  // Others: 100-1000 灵石
  const stones = 100 + Math.floor(Math.random() * 901);
  return { items, spiritStone: stones };
}

function calculateAndStoreRewards(killedBy: string, killedByName: string) {
  const boss = currentBoss;
  if (!boss) return;

  // Snapshot and sort damages
  const sorted = Array.from(playerDamages.values()).sort((a, b) => b.totalDamage - a.totalDamage);

  // Pre-calculate rewards for all participants
  const entries: BattleRecordEntry[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    const rank = i + 1;
    const isLastHit = p.characterId === killedBy;

    const { items, spiritStone } = generateRankRewards(rank, isLastHit);

    // Base exp based on boss tier
    const expBase = boss.expReward;
    const expPct = sorted.length > 1
      ? Math.max(0.1, (1 - (rank - 1) / (sorted.length - 1)) * 0.8 + 0.1)
      : 1.0;
    const expReward = rank <= 3
      ? Math.floor(expBase * (0.8 + Math.random() * 0.4))
      : Math.floor(expBase * expPct * (0.6 + Math.random() * 0.4));

    entries.push({
      rank,
      characterId: p.characterId,
      characterName: p.name,
      totalDamage: p.totalDamage,
      isLastHit,
      rewards: items,
      spiritStoneReward: spiritStone,
    });

    // Store pending rewards for this player
    pendingRewards.set(p.characterId, {
      expReward,
      spiritStoneReward: spiritStone,
      items,
      rank,
      isLastHit,
    });
  }

  lastBattleRecord = {
    bossName: boss.name,
    bossTier: boss.tier,
    killedAt: Date.now(),
    killedByName,
    totalParticipants: sorted.length,
    entries,
  };
}

export async function claimPendingRewards(characterId: string, character: any): Promise<{ exp: number; spiritStones: number; items: BattleRewardItem[]; rank: number; isLastHit: boolean } | null> {
  const reward = pendingRewards.get(characterId);
  if (!reward) return null;

  // Bag capacity check
  const newTypes = reward.items.filter(i => !character.pillInventory?.has(i.name)).length;
  if (newTypes > 0) {
    const [equipCount, skillCount] = await Promise.all([
      Equipment.countDocuments({ characterId, isEquipped: false }),
      Skill.countDocuments({ characterId }),
    ]);
    const usedSlots = equipCount + skillCount
      + (character.pillInventory?.size || 0)
      + (character.materialInventory?.size || 0);
    if (usedSlots + newTypes > (character.bagCapacity || 100)) {
      throw new AppError(9001, '背包空间不足，请先整理包裹');
    }
  }

  // Apply items to character pill inventory
  if (!character.pillInventory) character.pillInventory = new Map();
  for (const item of reward.items) {
    if (item.name === '仙界令牌' || item.name === '天界令牌') {
      character.heavenTokens = (character.heavenTokens || 0) + item.quantity;
    } else {
      const current = character.pillInventory.get(item.name) || 0;
      character.pillInventory.set(item.name, current + item.quantity);
    }
  }
  character.markModified('pillInventory');

  // Apply exp and spirit stones
  character.exp = (character.exp || 0) + reward.expReward;
  character.spiritStones = (character.spiritStones || 0) + reward.spiritStoneReward;

  pendingRewards.delete(characterId);

  // 成就追踪：参与击败仙界首领
  try {
    await achievementService.updateProgress(characterId, 'boss_kill', 1);
  } catch (e) {
    console.error('[Achievement] Failed to update boss kill:', e);
  }

  return {
    exp: reward.expReward,
    spiritStones: reward.spiritStoneReward,
    items: reward.items,
    rank: reward.rank,
    isLastHit: reward.isLastHit,
  };
}

export function getLastBattleRecord(): HeavenBossBattleRecord | null {
  return lastBattleRecord;
}

function randInt(min: number, max: number): number {
  return Math.floor(min + Math.random() * (max - min + 1));
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

const BOSS_ACTIVE_SKILL_POOL = ['玄雷天诀', '焚焱天诀', '玄冰天诀', '厚土天诀', '金刚天诀', '青木天诀'];
const PASSIVE_SKILL_NAMES = Object.keys(PASSIVE_SKILLS);
const RARITIES = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色'];

function randomRarity(): string {
  const weights = [0.25, 0.25, 0.20, 0.15, 0.08, 0.05, 0.02];
  let r = Math.random();
  for (let i = 0; i < weights.length; i++) {
    if (r <= weights[i]) return RARITIES[i];
    r -= weights[i];
  }
  return '白色';
}

export function getRealmIndex(realm: string): number {
  return ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '仙尊', '圣尊', '道尊'].indexOf(realm);
}

function generateBossTier(characterRealm: string): BossTier {
  return generateBossTierByIndex(getRealmIndex(characterRealm));
}

function generateBossTierByIndex(realmIdx: number): BossTier {
  let candidates: BossTier[];
  if (realmIdx <= 1) candidates = [BOSS_TIERS[0], BOSS_TIERS[1]];
  else if (realmIdx <= 3) candidates = [BOSS_TIERS[1], BOSS_TIERS[2], BOSS_TIERS[3]];
  else if (realmIdx <= 5) candidates = [BOSS_TIERS[3], BOSS_TIERS[4], BOSS_TIERS[5]];
  else candidates = [BOSS_TIERS[5], BOSS_TIERS[6]];
  const targetIdx = Math.min(candidates.length - 1, Math.floor(Math.random() < 0.7 ? 0 : 1));
  return candidates[targetIdx];
}

export function generateBoss(averageRealmIndex: number, playerCount: number): HeavenBossState {
  playerAttempted.clear();
  const tier = generateBossTierByIndex(averageRealmIndex);
  bossIdCounter++;
  const baseHp = randInt(tier.hpRange[0], tier.hpRange[1]);
  // HP 按人数等比放大，使全服玩家合力约 5 分钟打完
  const hp = Math.floor(baseHp * (1 + Math.max(0, playerCount - 1) * 0.5));
  const boss: HeavenBossState = {
    id: bossIdCounter,
    name: pickRandom(BOSS_NAMES),
    tier: tier.name,
    minRealm: tier.minRealm,
    hp, maxHp: hp,
    attack: randInt(tier.attackRange[0], tier.attackRange[1]),
    skill: randInt(tier.skillRange[0], tier.skillRange[1]),
    defense: randInt(tier.defenseRange[0], tier.defenseRange[1]),
    speed: parseFloat((tier.speedRange[0] + Math.random() * (tier.speedRange[1] - tier.speedRange[0])).toFixed(2)),
    critRate: parseFloat((tier.critRateRange[0] + Math.random() * (tier.critRateRange[1] - tier.critRateRange[0])).toFixed(3)),
    critDmg: parseFloat((tier.critDmgRange[0] + Math.random() * (tier.critDmgRange[1] - tier.critDmgRange[0])).toFixed(2)),
    dodge: parseFloat((tier.dodgeRange[0] + Math.random() * (tier.dodgeRange[1] - tier.dodgeRange[0])).toFixed(3)),
    hit: tier.hitRange ? parseFloat((tier.hitRange[0] + Math.random() * (tier.hitRange[1] - tier.hitRange[0])).toFixed(3)) : 0,
    block: tier.blockRange ? parseFloat((tier.blockRange[0] + Math.random() * (tier.blockRange[1] - tier.blockRange[0])).toFixed(3)) : 0,
    thorns: tier.thornsRange ? parseFloat((tier.thornsRange[0] + Math.random() * (tier.thornsRange[1] - tier.thornsRange[0])).toFixed(3)) : 0,
    lifeSteal: tier.lifeStealRange ? parseFloat((tier.lifeStealRange[0] + Math.random() * (tier.lifeStealRange[1] - tier.lifeStealRange[0])).toFixed(3)) : 0,
    penetrate: tier.penetrateRange ? parseFloat((tier.penetrateRange[0] + Math.random() * (tier.penetrateRange[1] - tier.penetrateRange[0])).toFixed(3)) : 0,
    passives: [],
    activeSkills: [],
    expReward: tier.expReward,
    stoneReward: tier.stoneReward,
    spawnTime: Date.now(),
    defeated: false,
    defeatedAt: null,
    killedBy: null,
    killedByName: null,
    totalAttempts: 0,
    monsterBurnDps: 0,
    monsterBurnDuration: 0,
    monsterBurnRemaining: 0,
    monsterBurnAccum: 0,
    monsterHealBlocked: false,
    monsterShield: 0,
    monsterTickCounter: 0,
    monsterRegenAccum: 0,
    monsterHpCostAccum: 0,
  };

  const passiveCount = randInt(2, 4);
  const chosenPassives = new Set<string>();
  while (chosenPassives.size < passiveCount) {
    chosenPassives.add(pickRandom(PASSIVE_SKILL_NAMES));
  }
  boss.passives = Array.from(chosenPassives).map(name => ({ name, rarity: randomRarity() }));

  const activeName = pickRandom(BOSS_ACTIVE_SKILL_POOL);
  const rarity = randomRarity();
  const cfg = ACTIVE_SKILLS[activeName as keyof typeof ACTIVE_SKILLS];
  const rd = cfg?.damageByRarity[rarity as keyof typeof cfg.damageByRarity] as any;
  boss.activeSkills.push({ name: activeName, rarity, cooldown: rd?.cooldown || 7, remainingCooldown: 0 });

  return boss;
}

/**
 * Build a fresh MonsterState from the current global boss HP.
 */
function buildMonsterFromBoss(boss: HeavenBossState): MonsterState {
  const monster: MonsterState = {
    id: boss.id,
    name: boss.name,
    hp: boss.hp,
    maxHp: boss.maxHp,
    attack: boss.attack,
    skill: boss.skill || 0,
    defense: boss.defense,
    speed: boss.speed || 1.0,
    critRate: boss.critRate || 0.05,
    critDmg: boss.critDmg || 1.5,
    dodge: boss.dodge || 0.05,
    activeSkills: boss.activeSkills.map(as => ({ name: as.name, rarity: as.rarity, cooldown: as.cooldown, remainingCooldown: as.remainingCooldown })),
    passives: [...boss.passives],
    shield: boss.monsterShield, attackBoost: 0, dmgReduction: 0, stealRate: 0,
    regenPct: 0, shieldPct: 0, swordTrigger: 0, swordDmgPct: 0,
    penetratePct: 0, hpPctBonus: 0, heartDemonTrigger: 0, heartDemonDmg: 0,
    healSelfPct: 0, healBlocked: boss.monsterHealBlocked, tickCounter: boss.monsterTickCounter,
    hpCostPct: 0, atkSpeedPct: 0,
    block: boss.block || 0, thorns: boss.thorns || 0, hit: boss.hit || 0,
    lifeSteal: boss.lifeSteal || 0, fortune: 0, controlImmune: 0, penetrate: boss.penetrate || 0, healAmplify: 0,
    burnDps: boss.monsterBurnDps, burnDuration: boss.monsterBurnDuration,
    burnRemaining: boss.monsterBurnRemaining, burnAccum: boss.monsterBurnAccum,
    slowPct: 0, vulnerabilityPct: 0, debuffRemaining: 0,
    hotHealPct: 0, hotRemaining: 0, hotAccum: 0,
    regenAccum: boss.monsterRegenAccum, hpCostAccum: boss.monsterHpCostAccum,
  };

  for (const p of boss.passives) {
    const cfg = PASSIVE_SKILLS[p.name as keyof typeof PASSIVE_SKILLS];
    if (!cfg || cfg.type !== 'passive') continue;
    const effect = cfg.effectByRarity[p.rarity as keyof typeof cfg.effectByRarity];
    if (!effect) continue;
    if ('attackPct' in effect) monster.attackBoost += effect.attackPct!;
    if ('dmgReduction' in effect) monster.dmgReduction = Math.max(monster.dmgReduction, effect.dmgReduction!);
    if ('stealRate' in effect) monster.stealRate = Math.max(monster.stealRate, effect.stealRate!);
    if ('regenPct' in effect) monster.regenPct = Math.max(monster.regenPct, effect.regenPct!);
    if ('shieldPct' in effect) monster.shieldPct = Math.max(monster.shieldPct, effect.shieldPct!);
    if ('triggerRate' in effect && 'swordDmgPct' in effect) {
      monster.swordTrigger = Math.max(monster.swordTrigger, effect.triggerRate!);
      monster.swordDmgPct = Math.max(monster.swordDmgPct, effect.swordDmgPct!);
    }
    if ('triggerRate' in effect && 'damagePct' in effect) {
      monster.heartDemonTrigger = Math.max(monster.heartDemonTrigger, effect.triggerRate!);
      monster.heartDemonDmg = Math.max(monster.heartDemonDmg, effect.damagePct!);
    }
    if ('penetratePct' in effect) monster.penetratePct = Math.max(monster.penetratePct, effect.penetratePct!);
    if ('hpPct' in effect) monster.hpPctBonus = Math.max(monster.hpPctBonus, effect.hpPct!);
    if ('teamHealPct' in effect) monster.healSelfPct = Math.max(monster.healSelfPct, effect.teamHealPct!);
    if ('hpCostPct' in effect) monster.hpCostPct = Math.max(monster.hpCostPct, effect.hpCostPct!);
    if ('atkSpeedPct' in effect) monster.atkSpeedPct = Math.max(monster.atkSpeedPct, effect.atkSpeedPct!);
  }

  // 吸血属性叠加到总吸血率
  if (monster.lifeSteal > 0) {
    monster.stealRate = Math.min((monster.stealRate || 0) + monster.lifeSteal, 0.80);
  }

  if (monster.atkSpeedPct > 0) {
    monster.speed = Math.min(monster.speed * (1 + monster.atkSpeedPct), monster.speed * 5);
  }

  if (monster.attackBoost > 0) monster.attack = Math.floor(monster.attack * (1 + monster.attackBoost));
  if (monster.hpPctBonus > 0) {
    const bonusHp = Math.floor(monster.maxHp * monster.hpPctBonus);
    monster.maxHp += bonusHp;
    monster.hp += bonusHp;
  }

  return monster;
}

// ── Shared boss config API ──

export function getCurrentBoss(): HeavenBossState | null {
  return currentBoss;
}

const BOSS_RESPAWN_COOLDOWN = 3600000; // 1 hour

export function getOrCreateBoss(averageRealmIndex: number, playerCount: number): HeavenBossState {
  let isNewBoss = false;
  if (!currentBoss) {
    playerDamages.clear();
    currentBoss = generateBoss(averageRealmIndex, playerCount);
    isNewBoss = true;
  } else if (currentBoss.defeated) {
    const elapsed = Date.now() - (currentBoss.defeatedAt || 0);
    if (elapsed >= BOSS_RESPAWN_COOLDOWN) {
      playerDamages.clear();
      currentBoss = generateBoss(averageRealmIndex, playerCount);
      isNewBoss = true;
    }
  }

  // 首领刷新时全服通知
  if (isNewBoss && currentBoss.id !== notifiedBossId) {
    notifiedBossId = currentBoss.id;
    try {
      const io = getIO();
      io.emit('chat:message', {
        channel: 'world',
        from: '系统',
        content: `仙界首领「${currentBoss.name}」已现世，各位道友速去讨伐！`,
        time: new Date().toISOString(),
        segments: [
          { text: `仙界首领「${currentBoss.name}」已现世，各位道友速去讨伐！`, color: '#d4a574' },
        ],
      });
    } catch { /* ignore */ }
  }

  return currentBoss;
}

export function refreshBoss(averageRealmIndex: number, playerCount: number): HeavenBossState {
  playerDamages.clear();
  currentBoss = generateBoss(averageRealmIndex, playerCount);
  return currentBoss;
}

export function getParticipantCount(): number {
  return playerDamages.size;
}

export function getBossProgress(): number {
  if (!currentBoss || currentBoss.maxHp <= 0) return 0;
  return Math.max(0, Math.min(100, ((currentBoss.maxHp - currentBoss.hp) / currentBoss.maxHp) * 100));
}

// ── Per-player battle session API ──

export interface HeavenBossBattleStartResult {
  player: PlayerBattleState;
  boss: any;
  skills: SkillState[];
  passiveSkills: MonsterPassiveState[];
}

export function startBattle(
  characterId: string,
  character: any,
  attrs: any,
  passiveEffects: Array<{ name: string; rarity: string; effect: Record<string, number> }>,
  activeSkillList: Array<{ name: string; rarity: string }>,
  boss: HeavenBossState,
): HeavenBossBattleStartResult {
  const playerAttrs = attrs || character.attributes || {
    maxHp: 100, attack: 0, skill: 0, defense: 0,
    critRate: 0, critDmg: 1.5, dodge: 0, speed: 1,
  };
  const player = buildPlayerState(playerAttrs, character, passiveEffects);

  const skillStates: SkillState[] = [];
  for (let i = 0; i < activeSkillList.length; i++) {
    const sk = activeSkillList[i];
    const cfg = ACTIVE_SKILLS[sk.name as keyof typeof ACTIVE_SKILLS];
    if (cfg) {
      const rd = cfg.damageByRarity[sk.rarity as keyof typeof cfg.damageByRarity];
      skillStates.push({ index: i, name: sk.name, rarity: sk.rarity, cooldown: rd?.cooldown || 7, remainingCooldown: 0, type: 'active' });
    }
  }

  // Store per-player session (player state only — boss state is shared globally)
  battleSessions.set(characterId, { playerState: player, skillStates });

  // Build initial monster display using current boss HP
  const monster = buildMonsterFromBoss(boss);

  return {
    player,
    boss: {
      id: boss.id,
      name: boss.name,
      hp: monster.hp,
      maxHp: monster.maxHp,
      attack: monster.attack,
      defense: monster.defense,
      speed: monster.speed,
      critRate: monster.critRate,
      critDmg: monster.critDmg,
      dodge: monster.dodge,
      passives: boss.passives,
      activeSkills: boss.activeSkills,
      shield: monster.shield,
      healBlocked: monster.healBlocked,
      burnRemaining: monster.burnRemaining,
    },
    skills: skillStates,
    passiveSkills: passiveEffects.map(pe => ({ name: pe.name, rarity: pe.rarity })),
  };
}

export interface HeavenBossTickResult {
  player: PlayerBattleState;
  boss: any;
  damageNumbers: DamageNumber[];
  finished: boolean;
  victory: boolean;
  killStolen: boolean;
  skillCooldowns: { index: number; remaining: number }[];
}

export function processBattleTick(characterId: string, characterName: string, nameEffect: string = '', skillIndex?: number): HeavenBossTickResult | null {
  const session = battleSessions.get(characterId);
  if (!session) return null;

  const boss = currentBoss;
  if (!boss) return null;

  // Capture HP before tick for damage calculation
  const hpBefore = boss.hp;

  // Boss already killed by someone else
  if (boss.defeated) {
    // Return finished but not victorious for the player
    return {
      player: session.playerState,
      boss: {
        id: boss.id, name: boss.name,
        hp: 0, maxHp: boss.maxHp,
        attack: boss.attack, defense: boss.defense,
        speed: boss.speed, critRate: boss.critRate, critDmg: boss.critDmg, dodge: boss.dodge,
        shield: 0, healBlocked: false, burnRemaining: 0,
        passives: boss.passives, activeSkills: boss.activeSkills,
      },
      damageNumbers: [],
      finished: true,
      victory: false,
      killStolen: true,
      skillCooldowns: [],
    };
  }

  // Build fresh monster state from current global boss HP
  const monster = buildMonsterFromBoss(boss);
  const monsters = [monster];

  // 法天象地 fix: calculate temporary HP bonus added by passives (e.g. 法天象地's hpPct)
  // This bonus is meant for single-battle simulation only and should NOT persist
  // to the globally shared boss HP — otherwise it compounds every tick.
  const tempHpBonus = Math.max(0, monster.hp - boss.hp);

  // Run the tick
  const result = processTick(session.playerState, monsters, session.skillStates, skillIndex);

  // Write the REAL boss HP back (excluding temporary bonuses like 法天象地)
  const monsterHpAfter = Math.max(0, monsters[0].hp);
  const globalHpAfter = Math.max(0, monsterHpAfter - tempHpBonus);
  boss.hp = globalHpAfter;

  // Persist burn/debuff state across ticks (monster is rebuilt fresh each tick)
  boss.monsterHealBlocked = monsters[0].healBlocked;
  boss.monsterBurnDps = monsters[0].burnDps;
  boss.monsterBurnDuration = monsters[0].burnDuration;
  boss.monsterBurnRemaining = monsters[0].burnRemaining;
  boss.monsterBurnAccum = monsters[0].burnAccum;
  boss.monsterShield = monsters[0].shield;
  boss.monsterTickCounter = monsters[0].tickCounter;
  boss.monsterRegenAccum = monsters[0].regenAccum;
  boss.monsterHpCostAccum = monsters[0].hpCostAccum;

  // Persist monster skill cooldowns across ticks
  for (let si = 0; si < boss.activeSkills.length; si++) {
    if (monsters[0].activeSkills[si]) {
      boss.activeSkills[si].remainingCooldown = monsters[0].activeSkills[si].remainingCooldown;
    }
  }

  // Track damage dealt by this player
  const damageDone = Math.max(0, hpBefore - boss.hp);
  if (damageDone > 0) {
    const existing = playerDamages.get(characterId);
    if (existing) {
      existing.totalDamage += damageDone;
    } else {
      playerDamages.set(characterId, { characterId, name: characterName, nameEffect, totalDamage: damageDone });
    }
  }

  // Check if this tick killed the boss
  const killed = result.victory || globalHpAfter <= 0;
  if (killed) {
    boss.defeated = true;
    boss.defeatedAt = Date.now();
    boss.killedBy = characterId;
    boss.killedByName = characterName;

    // Calculate and store rewards, and save battle record
    calculateAndStoreRewards(characterId, characterName);
  }

  return {
    player: result.player,
    boss: {
      id: monster.id, name: monster.name,
      hp: Math.max(0, boss.hp), maxHp: boss.maxHp,
      attack: monster.attack, defense: monster.defense,
      speed: monster.speed, critRate: monster.critRate, critDmg: monster.critDmg, dodge: monster.dodge,
      shield: monsters[0].shield, healBlocked: monsters[0].healBlocked, burnRemaining: monsters[0].burnRemaining,
      passives: boss.passives, activeSkills: boss.activeSkills,
    },
    damageNumbers: result.damageNumbers,
    finished: killed || result.finished,
    victory: killed,
    killStolen: false,
    skillCooldowns: result.skillCooldowns,
  };
}

export function clearBattleSession(characterId: string) {
  battleSessions.delete(characterId);
}

export interface HeavenBossRankingEntry {
  rank: number;
  characterId: string;
  name: string;
  totalDamage: number;
}

export function getRankings(): { rankings: HeavenBossRankingEntry[]; totalPlayers: number } {
  const sorted = Array.from(playerDamages.values()).sort((a, b) => b.totalDamage - a.totalDamage);
  const top10 = sorted.slice(0, 10).map((p, i) => ({
    rank: i + 1,
    characterId: p.characterId,
    name: p.name,
    nameEffect: p.nameEffect || '',
    totalDamage: p.totalDamage,
  }));
  return { rankings: top10, totalPlayers: playerDamages.size };
}
