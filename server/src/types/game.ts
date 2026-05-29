// 游戏常量定义

export const EQUIPMENT_QUALITIES = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色'] as const;
export type EquipmentQuality = typeof EQUIPMENT_QUALITIES[number];

export const EQUIPMENT_SLOTS = ['武器', '头部', '胸部', '手部', '腿部', '脚部', '法器', '披风'] as const;
export type EquipmentSlot = typeof EQUIPMENT_SLOTS[number];

export const BAG_TABS = ['全部', '装备', '丹药', '材料', '道具'] as const;

export const REALMS = [
  '练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '仙尊', '圣尊', '道尊'
] as const;
export type Realm = typeof REALMS[number];

export const SKILL_RARITIES = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色'] as const;
export type SkillRarity = typeof SKILL_RARITIES[number];

export const PILL_TYPES = [
  '突破丹', '疏经丹', '活血丹', '攻法丹', '防法丹', '龙涎丹',
  '浩元丹', '云虚丹', '玄清丹', '金鼎丹', '辟邪丹', '体力丹', '混元丹'
] as const;

export const ITEM_TYPES = ['功法残卷', '天机密令', '仙界令牌', '挑战书', '万神帖', '灵石'] as const;
export type PillType = typeof PILL_TYPES[number];

// ══════════════════════════════════════════════
// World BOSS Types
// ══════════════════════════════════════════════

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
  critRate: number;    // % (e.g. 5 = 5%)
  critDmg: number;     // % (e.g. 120 = 120%)
  skills: WorldBossSkill[];
  timeLimit: number;   // seconds, 1800
  minRealm: string;
}

export interface ParticipantData {
  characterId: string;
  name: string;
  realm: string;
  totalDamage: number;
  reviveCount: number;   // remaining revives (initial 3)
  enterCount: number;    // times entered the map
  isInBattle: boolean;   // currently in map
  isHunting: boolean;    // currently attacking BOSS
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

// World BOSS instance status
export type BossInstanceStatus = 'prepare' | 'fighting' | 'reward' | 'cooldown';

// World BOSS config data
export const WORLD_BOSS_CONFIGS: IWorldBossConfig[] = [
  {
    id: 'shenshou',
    name: '混沌神兽',
    type: 'shenshou',
    combatType: 'defense',
    baseHp: 1000000,
    baseAttack: 500,
    baseDefense: 300,
    critRate: 5,
    critDmg: 120,
    skills: [
      { name: '不灭神盾', type: 'passive', description: '每损失20%血量，获得一个持续15秒的护盾' },
      { name: '践踏', type: 'active', description: '对全体玩家造成基于防御力的范围伤害' },
    ],
    timeLimit: 1800,
    minRealm: '元婴',
  },
  {
    id: 'shengshou',
    name: '混沌圣兽',
    type: 'shengshou',
    combatType: 'balance',
    baseHp: 1000000,
    baseAttack: 700,
    baseDefense: 200,
    critRate: 15,
    critDmg: 150,
    skills: [
      { name: '混沌领域', type: 'passive', description: '每隔30秒切换属性形态' },
      { name: '混沌冲击', type: 'active', description: '对单体玩家造成高额伤害并击退' },
    ],
    timeLimit: 1800,
    minRealm: '元婴',
  },
  {
    id: 'moshou',
    name: '混沌魔兽',
    type: 'moshou',
    combatType: 'aggressive',
    baseHp: 1000000,
    baseAttack: 1050,
    baseDefense: 100,
    critRate: 30,
    critDmg: 200,
    skills: [
      { name: '灭世怒火', type: 'passive', description: '血量每降低10%，攻击力提升5%，暴击率提升2%' },
      { name: '狂暴撕裂', type: 'active', description: '对当前目标造成连续3次攻击，每次递增20%伤害' },
    ],
    timeLimit: 1800,
    minRealm: '元婴',
  },
];

// Combat-type multipliers applied to base stats
export const BOSS_COMBAT_MULTIPLIERS: Record<string, { hp: number; attack: number; defense: number }> = {
  defense:    { hp: 1.4, attack: 0.6, defense: 1.5 },
  balance:    { hp: 1.0, attack: 1.0, defense: 1.0 },
  aggressive: { hp: 0.7, attack: 1.5, defense: 0.5 },
};

// Attribute types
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

// API response format
export interface ApiResponse<T = any> {
  code: number;
  message: string;
  data: T;
}

// Socket battle tick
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
  skillCooldowns: { index: number; remaining: number }[];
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

// Mapping of realm index to realm config
export const REALM_CONFIG = [
  { name: '练气', baseExp: 2000, breakthroughRate: 1.00, cultivationRate: 20, index: 0 },
  { name: '筑基', baseExp: 5000, breakthroughRate: 0.90, cultivationRate: 22, index: 1 },
  { name: '金丹', baseExp: 20000, breakthroughRate: 0.80, cultivationRate: 25, index: 2 },
  { name: '元婴', baseExp: 60000, breakthroughRate: 0.70, cultivationRate: 27, index: 3 },
  { name: '化神', baseExp: 200000, breakthroughRate: 0.60, cultivationRate: 30, index: 4 },
  { name: '炼虚', baseExp: 600000, breakthroughRate: 0.50, cultivationRate: 33, index: 5 },
  { name: '合体', baseExp: 1500000, breakthroughRate: 0.40, cultivationRate: 36, index: 6 },
  { name: '大乘', baseExp: 3000000, breakthroughRate: 0.30, cultivationRate: 39, index: 7 },
  { name: '渡劫', baseExp: 6000000, breakthroughRate: 0.20, cultivationRate: 42, index: 8 },
  { name: '仙尊', baseExp: 10000000, breakthroughRate: 0.15, cultivationRate: 45, index: 9 },
  { name: '圣尊', baseExp: 15000000, breakthroughRate: 0.10, cultivationRate: 48, index: 10 },
  { name: '道尊', baseExp: 20000000, breakthroughRate: 0.05, cultivationRate: 50, index: 11 },
];

/**
 * Calculate the exp required to break through from the current sub-level.
 * Each sub-level within a realm costs progressively more.
 * Formula: baseExp × (0.4 + 0.2 × realmLevel)
 *   Level 1: 0.6x, Level 2: 0.8x, ..., Level 9: 2.2x
 */
export function getExpRequired(baseExp: number, realmLevel: number): number {
  const multiplier = 0.4 + 0.2 * realmLevel;
  return Math.floor(baseExp * multiplier);
}

// Map data — 12 realm-progression maps, each with 3 waves (normal×3, elite×2, boss×1)
export const MAP_CONFIG = [
  // ── 装备图（奇数）：产出装备 + 功法，无丹药 ──
  // ── 丹药图（偶数）：产出丹药 + 功法，无装备 ──
  // waves: { 1: 普通×3, 2: 精英×2, 3: BOSS×1 }
  {
    id: 1, name: '灵雾林', type: '凡间', unlockRealm: '练气',
    monsterCount: 6, monsterIds: [1, 2, 3, 4, 5, 6],
    waves: { 1: [1, 2, 3], 2: [4, 5], 3: [6] },
    equipDropRate: 0.25, qualityRatio: { '白色': 1.00 },
    skillDropRate: 0.08, skillQualityRatio: { '白色': 1.00 },
  },
  {
    id: 2, name: '聚灵药谷', type: '凡间', unlockRealm: '筑基',
    monsterCount: 6, monsterIds: [7, 8, 9, 10, 11, 12],
    waves: { 1: [7, 8, 9], 2: [10, 11], 3: [12] },
    equipDropRate: 0, pillDropRate: 0.15, pillQualityRatio: { '白色': 1.00 },
    skillDropRate: 0.08, skillQualityRatio: { '白色': 1.00 },
  },
  {
    id: 3, name: '玄铁矿洞', type: '凡间', unlockRealm: '金丹',
    monsterCount: 6, monsterIds: [13, 14, 15, 16, 17, 18],
    waves: { 1: [13, 14, 15], 2: [16, 17], 3: [18] },
    equipDropRate: 0.30, qualityRatio: { '白色': 0.20, '绿色': 0.80 },
    skillDropRate: 0.10, skillQualityRatio: { '白色': 0.30, '绿色': 0.70 },
  },
  {
    id: 4, name: '百草仙园', type: '凡间', unlockRealm: '元婴',
    monsterCount: 6, monsterIds: [19, 20, 21, 22, 23, 24],
    waves: { 1: [19, 20, 21], 2: [22, 23], 3: [24] },
    equipDropRate: 0, pillDropRate: 0.15, pillQualityRatio: { '白色': 0.30, '绿色': 0.70 },
    skillDropRate: 0.10, skillQualityRatio: { '白色': 0.30, '绿色': 0.70 },
  },
  {
    id: 5, name: '碧波涧', type: '凡间', unlockRealm: '化神',
    monsterCount: 6, monsterIds: [25, 26, 27, 28, 29, 30],
    waves: { 1: [25, 26, 27], 2: [28, 29], 3: [30] },
    equipDropRate: 0.35, qualityRatio: { '白色': 0.10, '绿色': 0.20, '蓝色': 0.70 },
    skillDropRate: 0.12, skillQualityRatio: { '白色': 0.15, '绿色': 0.25, '蓝色': 0.60 },
  },
  {
    id: 6, name: '丹霞峰', type: '凡间', unlockRealm: '炼虚',
    monsterCount: 6, monsterIds: [31, 32, 33, 34, 35, 36],
    waves: { 1: [31, 32, 33], 2: [34, 35], 3: [36] },
    equipDropRate: 0, pillDropRate: 0.15, pillQualityRatio: { '白色': 0.15, '绿色': 0.25, '蓝色': 0.60 },
    skillDropRate: 0.12, skillQualityRatio: { '白色': 0.15, '绿色': 0.25, '蓝色': 0.60 },
  },
  {
    id: 7, name: '玄冥谷', type: '凡间', unlockRealm: '合体',
    monsterCount: 6, monsterIds: [37, 38, 39, 40, 41, 42],
    waves: { 1: [37, 38, 39], 2: [40, 41], 3: [42] },
    equipDropRate: 0.40, qualityRatio: { '白色': 0.05, '绿色': 0.10, '蓝色': 0.20, '紫色': 0.65 },
    skillDropRate: 0.12, skillQualityRatio: { '白色': 0.10, '绿色': 0.15, '蓝色': 0.20, '紫色': 0.55 },
  },
  {
    id: 8, name: '药神秘境', type: '凡间', unlockRealm: '大乘',
    monsterCount: 6, monsterIds: [43, 44, 45, 46, 47, 48],
    waves: { 1: [43, 44, 45], 2: [46, 47], 3: [48] },
    equipDropRate: 0, pillDropRate: 0.15, pillQualityRatio: { '白色': 0.10, '绿色': 0.15, '蓝色': 0.20, '紫色': 0.55 },
    skillDropRate: 0.12, skillQualityRatio: { '白色': 0.10, '绿色': 0.15, '蓝色': 0.20, '紫色': 0.55 },
  },
  {
    id: 9, name: '天雷台', type: '凡间', unlockRealm: '渡劫',
    monsterCount: 6, monsterIds: [49, 50, 51, 52, 53, 54],
    waves: { 1: [49, 50, 51], 2: [52, 53], 3: [54] },
    equipDropRate: 0.45, qualityRatio: { '白色': 0.05, '绿色': 0.08, '蓝色': 0.12, '紫色': 0.20, '金色': 0.55 },
    skillDropRate: 0.15, skillQualityRatio: { '白色': 0.05, '绿色': 0.08, '蓝色': 0.12, '紫色': 0.20, '金色': 0.55 },
  },
  {
    id: 10, name: '金阙药宫', type: '凡间', unlockRealm: '仙尊',
    monsterCount: 6, monsterIds: [55, 56, 57, 58, 59, 60],
    waves: { 1: [55, 56, 57], 2: [58, 59], 3: [60] },
    equipDropRate: 0, pillDropRate: 0.15, pillQualityRatio: { '白色': 0.05, '绿色': 0.08, '蓝色': 0.12, '紫色': 0.20, '金色': 0.55 },
    skillDropRate: 0.15, skillQualityRatio: { '白色': 0.05, '绿色': 0.08, '蓝色': 0.12, '紫色': 0.20, '金色': 0.55 },
  },
  {
    id: 11, name: '太古遗迹', type: '凡间', unlockRealm: '圣尊',
    monsterCount: 6, monsterIds: [61, 62, 63, 64, 65, 66],
    waves: { 1: [61, 62, 63], 2: [64, 65], 3: [66] },
    equipDropRate: 0.50, qualityRatio: { '紫色': 0.05, '金色': 0.15, '红色': 0.80 },
    skillDropRate: 0.18, skillQualityRatio: { '白色': 0.03, '绿色': 0.05, '蓝色': 0.08, '紫色': 0.12, '金色': 0.22, '红色': 0.50 },
  },
  {
    id: 12, name: '混沌药墟', type: '凡间', unlockRealm: '道尊',
    monsterCount: 6, monsterIds: [67, 68, 69, 70, 71, 72],
    waves: { 1: [67, 68, 69], 2: [70, 71], 3: [72] },
    equipDropRate: 0, pillDropRate: 0.15, pillQualityRatio: { '白色': 0.03, '绿色': 0.05, '蓝色': 0.08, '紫色': 0.12, '金色': 0.22, '红色': 0.50 },
    skillDropRate: 0.18, skillQualityRatio: { '白色': 0.03, '绿色': 0.05, '蓝色': 0.08, '紫色': 0.12, '金色': 0.22, '红色': 0.50 },
  },
];

// Monster data — 72 monsters across 12 maps (each map: 3 normal + 2 elite + 1 boss = 6 × 12)
export const MONSTER_CONFIG = [
  // ══════ 地图1 灵雾林（练气 · 白色装备）══════
  { id: 1, name: '迷雾幼狐', mapId: 1, hp: 600, attack: 8, skill: 5, defense: 3, speed: 0.6, critRate: 0.02, critDmg: 1.5, dodge: 0.03, expReward: 30, stoneReward: 15, passives: [], activeSkills: [] },
  { id: 2, name: '迷雾幼狐', mapId: 1, hp: 600, attack: 8, skill: 5, defense: 3, speed: 0.6, critRate: 0.02, critDmg: 1.5, dodge: 0.03, expReward: 30, stoneReward: 15, passives: [], activeSkills: [] },
  { id: 3, name: '迷雾幼狐', mapId: 1, hp: 600, attack: 8, skill: 5, defense: 3, speed: 0.6, critRate: 0.02, critDmg: 1.5, dodge: 0.03, expReward: 30, stoneReward: 15, passives: [], activeSkills: [] },
  { id: 4, name: '枯木守卫', mapId: 1, hp: 1000, attack: 14, skill: 9, defense: 6, speed: 0.4, critRate: 0.03, critDmg: 1.5, dodge: 0.02, expReward: 50, stoneReward: 25, passives: [{ name: '玄甲真经', rarity: '白色' }], activeSkills: [] },
  { id: 5, name: '枯木守卫', mapId: 1, hp: 1000, attack: 14, skill: 9, defense: 6, speed: 0.4, critRate: 0.03, critDmg: 1.5, dodge: 0.02, expReward: 50, stoneReward: 25, passives: [{ name: '玄甲真经', rarity: '白色' }], activeSkills: [] },
  { id: 6, name: '千年树妖', mapId: 1, hp: 2000, attack: 22, skill: 14, defense: 8, speed: 0.3, critRate: 0.05, critDmg: 1.55, dodge: 0.02, expReward: 100, stoneReward: 50, passives: [{ name: '法天象地', rarity: '白色' }], activeSkills: [] },

  // ══════ 地图2 聚灵药谷（筑基 · 白色丹药）══════
  { id: 7, name: '寻药鼠', mapId: 2, hp: 900, attack: 12, skill: 8, defense: 4, speed: 0.7, critRate: 0.03, critDmg: 1.5, dodge: 0.04, expReward: 45, stoneReward: 25, passives: [], activeSkills: [] },
  { id: 8, name: '寻药鼠', mapId: 2, hp: 900, attack: 12, skill: 8, defense: 4, speed: 0.7, critRate: 0.03, critDmg: 1.5, dodge: 0.04, expReward: 45, stoneReward: 25, passives: [], activeSkills: [] },
  { id: 9, name: '寻药鼠', mapId: 2, hp: 900, attack: 12, skill: 8, defense: 4, speed: 0.7, critRate: 0.03, critDmg: 1.5, dodge: 0.04, expReward: 45, stoneReward: 25, passives: [], activeSkills: [] },
  { id: 10, name: '守谷藤精', mapId: 2, hp: 1500, attack: 20, skill: 14, defense: 8, speed: 0.4, critRate: 0.04, critDmg: 1.5, dodge: 0.02, expReward: 80, stoneReward: 40, passives: [{ name: '回春要术', rarity: '白色' }], activeSkills: [] },
  { id: 11, name: '守谷藤精', mapId: 2, hp: 1500, attack: 20, skill: 14, defense: 8, speed: 0.4, critRate: 0.04, critDmg: 1.5, dodge: 0.02, expReward: 80, stoneReward: 40, passives: [{ name: '回春要术', rarity: '白色' }], activeSkills: [] },
  { id: 12, name: '药谷蟒王', mapId: 2, hp: 2800, attack: 30, skill: 20, defense: 12, speed: 0.5, critRate: 0.06, critDmg: 1.55, dodge: 0.03, expReward: 150, stoneReward: 80, passives: [{ name: '五气朝元', rarity: '白色' }, { name: '金钟神笈', rarity: '白色' }], activeSkills: [] },

  // ══════ 地图3 玄铁矿洞（金丹 · 绿色装备）══════
  { id: 13, name: '铁甲蝎', mapId: 3, hp: 1200, attack: 18, skill: 12, defense: 8, speed: 0.5, critRate: 0.03, critDmg: 1.5, dodge: 0.02, expReward: 65, stoneReward: 35, passives: [], activeSkills: [] },
  { id: 14, name: '铁甲蝎', mapId: 3, hp: 1200, attack: 18, skill: 12, defense: 8, speed: 0.5, critRate: 0.03, critDmg: 1.5, dodge: 0.02, expReward: 65, stoneReward: 35, passives: [], activeSkills: [] },
  { id: 15, name: '铁甲蝎', mapId: 3, hp: 1200, attack: 18, skill: 12, defense: 8, speed: 0.5, critRate: 0.03, critDmg: 1.5, dodge: 0.02, expReward: 65, stoneReward: 35, passives: [], activeSkills: [] },
  { id: 16, name: '矿洞石傀', mapId: 3, hp: 2000, attack: 28, skill: 18, defense: 14, speed: 0.3, critRate: 0.04, critDmg: 1.5, dodge: 0.02, expReward: 110, stoneReward: 55, passives: [{ name: '玄甲真经', rarity: '白色' }], activeSkills: [] },
  { id: 17, name: '矿洞石傀', mapId: 3, hp: 2000, attack: 28, skill: 18, defense: 14, speed: 0.3, critRate: 0.04, critDmg: 1.5, dodge: 0.02, expReward: 110, stoneReward: 55, passives: [{ name: '玄甲真经', rarity: '白色' }], activeSkills: [] },
  { id: 18, name: '玄铁巨人', mapId: 3, hp: 3800, attack: 42, skill: 28, defense: 22, speed: 0.3, critRate: 0.06, critDmg: 1.55, dodge: 0.01, expReward: 220, stoneReward: 120, passives: [{ name: '金钟神笈', rarity: '绿色' }, { name: '法天象地', rarity: '白色' }], activeSkills: [{ name: '玄雷天诀', rarity: '白色' }] },

  // ══════ 地图4 百草仙园（元婴 · 绿色丹药）══════
  { id: 19, name: '药灵蜂', mapId: 4, hp: 1600, attack: 22, skill: 15, defense: 7, speed: 0.8, critRate: 0.04, critDmg: 1.5, dodge: 0.05, expReward: 90, stoneReward: 50, passives: [], activeSkills: [] },
  { id: 20, name: '药灵蜂', mapId: 4, hp: 1600, attack: 22, skill: 15, defense: 7, speed: 0.8, critRate: 0.04, critDmg: 1.5, dodge: 0.05, expReward: 90, stoneReward: 50, passives: [], activeSkills: [] },
  { id: 21, name: '药灵蜂', mapId: 4, hp: 1600, attack: 22, skill: 15, defense: 7, speed: 0.8, critRate: 0.04, critDmg: 1.5, dodge: 0.05, expReward: 90, stoneReward: 50, passives: [], activeSkills: [] },
  { id: 22, name: '参精守卫', mapId: 4, hp: 2600, attack: 34, skill: 22, defense: 14, speed: 0.4, critRate: 0.05, critDmg: 1.55, dodge: 0.03, expReward: 150, stoneReward: 80, passives: [{ name: '回春要术', rarity: '白色' }], activeSkills: [] },
  { id: 23, name: '参精守卫', mapId: 4, hp: 2600, attack: 34, skill: 22, defense: 14, speed: 0.4, critRate: 0.05, critDmg: 1.55, dodge: 0.03, expReward: 150, stoneReward: 80, passives: [{ name: '回春要术', rarity: '白色' }], activeSkills: [] },
  { id: 24, name: '药园丹鹤', mapId: 4, hp: 4800, attack: 50, skill: 35, defense: 20, speed: 0.8, critRate: 0.08, critDmg: 1.6, dodge: 0.06, expReward: 300, stoneReward: 180, passives: [{ name: '五气朝元', rarity: '绿色' }, { name: '回春要术', rarity: '白色' }], activeSkills: [{ name: '焚焱天诀', rarity: '白色' }] },

  // ══════ 地图5 碧波涧（化神 · 蓝色装备）══════
  { id: 25, name: '碧水玄蛇', mapId: 5, hp: 2400, attack: 32, skill: 20, defense: 12, speed: 0.7, critRate: 0.05, critDmg: 1.5, dodge: 0.04, expReward: 140, stoneReward: 80, passives: [], activeSkills: [] },
  { id: 26, name: '碧水玄蛇', mapId: 5, hp: 2400, attack: 32, skill: 20, defense: 12, speed: 0.7, critRate: 0.05, critDmg: 1.5, dodge: 0.04, expReward: 140, stoneReward: 80, passives: [], activeSkills: [] },
  { id: 27, name: '碧水玄蛇', mapId: 5, hp: 2400, attack: 32, skill: 20, defense: 12, speed: 0.7, critRate: 0.05, critDmg: 1.5, dodge: 0.04, expReward: 140, stoneReward: 80, passives: [], activeSkills: [] },
  { id: 28, name: '涧底巨蟹', mapId: 5, hp: 3800, attack: 48, skill: 32, defense: 22, speed: 0.3, critRate: 0.05, critDmg: 1.55, dodge: 0.02, expReward: 240, stoneReward: 140, passives: [{ name: '玄甲真经', rarity: '绿色' }], activeSkills: [] },
  { id: 29, name: '涧底巨蟹', mapId: 5, hp: 3800, attack: 48, skill: 32, defense: 22, speed: 0.3, critRate: 0.05, critDmg: 1.55, dodge: 0.02, expReward: 240, stoneReward: 140, passives: [{ name: '玄甲真经', rarity: '绿色' }], activeSkills: [] },
  { id: 30, name: '碧波蛟龙', mapId: 5, hp: 6500, attack: 70, skill: 48, defense: 30, speed: 0.7, critRate: 0.10, critDmg: 1.65, dodge: 0.05, expReward: 450, stoneReward: 280, passives: [{ name: '玄甲真经', rarity: '蓝色' }, { name: '太阴冥咒', rarity: '绿色' }], activeSkills: [{ name: '玄雷天诀', rarity: '绿色' }] },

  // ══════ 地图6 丹霞峰（炼虚 · 蓝色丹药）══════
  { id: 31, name: '赤焰狼', mapId: 6, hp: 3000, attack: 36, skill: 24, defense: 14, speed: 0.8, critRate: 0.06, critDmg: 1.55, dodge: 0.04, expReward: 170, stoneReward: 100, passives: [], activeSkills: [] },
  { id: 32, name: '赤焰狼', mapId: 6, hp: 3000, attack: 36, skill: 24, defense: 14, speed: 0.8, critRate: 0.06, critDmg: 1.55, dodge: 0.04, expReward: 170, stoneReward: 100, passives: [], activeSkills: [] },
  { id: 33, name: '赤焰狼', mapId: 6, hp: 3000, attack: 36, skill: 24, defense: 14, speed: 0.8, critRate: 0.06, critDmg: 1.55, dodge: 0.04, expReward: 170, stoneReward: 100, passives: [], activeSkills: [] },
  { id: 34, name: '地火蜥', mapId: 6, hp: 4500, attack: 54, skill: 38, defense: 22, speed: 0.4, critRate: 0.06, critDmg: 1.55, dodge: 0.03, expReward: 280, stoneReward: 170, passives: [{ name: '金钟神笈', rarity: '绿色' }], activeSkills: [] },
  { id: 35, name: '地火蜥', mapId: 6, hp: 4500, attack: 54, skill: 38, defense: 22, speed: 0.4, critRate: 0.06, critDmg: 1.55, dodge: 0.03, expReward: 280, stoneReward: 170, passives: [{ name: '金钟神笈', rarity: '绿色' }], activeSkills: [] },
  { id: 36, name: '丹霞火凤', mapId: 6, hp: 7500, attack: 80, skill: 58, defense: 32, speed: 1.0, critRate: 0.12, critDmg: 1.7, dodge: 0.08, expReward: 550, stoneReward: 350, passives: [{ name: '崔金断玉', rarity: '蓝色' }, { name: '回春要术', rarity: '绿色' }], activeSkills: [{ name: '焚焱天诀', rarity: '绿色' }] },

  // ══════ 地图7 玄冥谷（合体 · 紫色装备）══════
  { id: 37, name: '煞气魔狼', mapId: 7, hp: 3600, attack: 45, skill: 30, defense: 18, speed: 0.8, critRate: 0.08, critDmg: 1.55, dodge: 0.05, expReward: 220, stoneReward: 140, passives: [], activeSkills: [] },
  { id: 38, name: '煞气魔狼', mapId: 7, hp: 3600, attack: 45, skill: 30, defense: 18, speed: 0.8, critRate: 0.08, critDmg: 1.55, dodge: 0.05, expReward: 220, stoneReward: 140, passives: [], activeSkills: [] },
  { id: 39, name: '煞气魔狼', mapId: 7, hp: 3600, attack: 45, skill: 30, defense: 18, speed: 0.8, critRate: 0.08, critDmg: 1.55, dodge: 0.05, expReward: 220, stoneReward: 140, passives: [], activeSkills: [] },
  { id: 40, name: '玄冥鬼卒', mapId: 7, hp: 5500, attack: 68, skill: 48, defense: 28, speed: 0.5, critRate: 0.08, critDmg: 1.6, dodge: 0.04, expReward: 380, stoneReward: 240, passives: [{ name: '太阴冥咒', rarity: '蓝色' }], activeSkills: [{ name: '玄雷天诀', rarity: '绿色' }] },
  { id: 41, name: '玄冥鬼卒', mapId: 7, hp: 5500, attack: 68, skill: 48, defense: 28, speed: 0.5, critRate: 0.08, critDmg: 1.6, dodge: 0.04, expReward: 380, stoneReward: 240, passives: [{ name: '太阴冥咒', rarity: '蓝色' }], activeSkills: [{ name: '玄雷天诀', rarity: '绿色' }] },
  { id: 42, name: '玄冥鬼王', mapId: 7, hp: 9000, attack: 100, skill: 72, defense: 40, speed: 0.8, critRate: 0.14, critDmg: 1.75, dodge: 0.06, expReward: 700, stoneReward: 450, passives: [{ name: '破甲秘术', rarity: '紫色' }, { name: '崔金断玉', rarity: '蓝色' }, { name: '法天象地', rarity: '绿色' }], activeSkills: [{ name: '玄雷天诀', rarity: '蓝色' }] },

  // ══════ 地图8 药神秘境（大乘 · 紫色丹药）══════
  { id: 43, name: '丹鼎傀儡', mapId: 8, hp: 4200, attack: 52, skill: 36, defense: 30, speed: 0.4, critRate: 0.05, critDmg: 1.5, dodge: 0.02, expReward: 260, stoneReward: 170, passives: [], activeSkills: [] },
  { id: 44, name: '丹鼎傀儡', mapId: 8, hp: 4200, attack: 52, skill: 36, defense: 30, speed: 0.4, critRate: 0.05, critDmg: 1.5, dodge: 0.02, expReward: 260, stoneReward: 170, passives: [], activeSkills: [] },
  { id: 45, name: '丹鼎傀儡', mapId: 8, hp: 4200, attack: 52, skill: 36, defense: 30, speed: 0.4, critRate: 0.05, critDmg: 1.5, dodge: 0.02, expReward: 260, stoneReward: 170, passives: [], activeSkills: [] },
  { id: 46, name: '守境丹兽', mapId: 8, hp: 6400, attack: 78, skill: 54, defense: 40, speed: 0.6, critRate: 0.08, critDmg: 1.6, dodge: 0.04, expReward: 440, stoneReward: 280, passives: [{ name: '玄甲真经', rarity: '蓝色' }], activeSkills: [{ name: '玄雷天诀', rarity: '绿色' }] },
  { id: 47, name: '守境丹兽', mapId: 8, hp: 6400, attack: 78, skill: 54, defense: 40, speed: 0.6, critRate: 0.08, critDmg: 1.6, dodge: 0.04, expReward: 440, stoneReward: 280, passives: [{ name: '玄甲真经', rarity: '蓝色' }], activeSkills: [{ name: '玄雷天诀', rarity: '绿色' }] },
  { id: 48, name: '药神残影', mapId: 8, hp: 10000, attack: 115, skill: 80, defense: 50, speed: 0.8, critRate: 0.14, critDmg: 1.75, dodge: 0.08, expReward: 800, stoneReward: 520, passives: [{ name: '回春要术', rarity: '紫色' }, { name: '五气朝元', rarity: '蓝色' }, { name: '金钟神笈', rarity: '绿色' }], activeSkills: [{ name: '焚焱天诀', rarity: '蓝色' }] },

  // ══════ 地图9 天雷台（渡劫 · 金色装备）══════
  { id: 49, name: '雷兽', mapId: 9, hp: 5200, attack: 65, skill: 45, defense: 28, speed: 0.8, critRate: 0.10, critDmg: 1.6, dodge: 0.05, expReward: 350, stoneReward: 220, passives: [], activeSkills: [] },
  { id: 50, name: '雷兽', mapId: 9, hp: 5200, attack: 65, skill: 45, defense: 28, speed: 0.8, critRate: 0.10, critDmg: 1.6, dodge: 0.05, expReward: 350, stoneReward: 220, passives: [], activeSkills: [] },
  { id: 51, name: '雷兽', mapId: 9, hp: 5200, attack: 65, skill: 45, defense: 28, speed: 0.8, critRate: 0.10, critDmg: 1.6, dodge: 0.05, expReward: 350, stoneReward: 220, passives: [], activeSkills: [] },
  { id: 52, name: '天雷战魂', mapId: 9, hp: 7800, attack: 95, skill: 68, defense: 38, speed: 0.7, critRate: 0.12, critDmg: 1.65, dodge: 0.05, expReward: 600, stoneReward: 380, passives: [{ name: '崔金断玉', rarity: '紫色' }], activeSkills: [{ name: '玄雷天诀', rarity: '蓝色' }] },
  { id: 53, name: '天雷战魂', mapId: 9, hp: 7800, attack: 95, skill: 68, defense: 38, speed: 0.7, critRate: 0.12, critDmg: 1.65, dodge: 0.05, expReward: 600, stoneReward: 380, passives: [{ name: '崔金断玉', rarity: '紫色' }], activeSkills: [{ name: '玄雷天诀', rarity: '蓝色' }] },
  { id: 54, name: '雷公残灵', mapId: 9, hp: 13000, attack: 140, skill: 100, defense: 50, speed: 1.2, critRate: 0.20, critDmg: 1.8, dodge: 0.10, expReward: 1100, stoneReward: 700, passives: [{ name: '破甲秘术', rarity: '金色' }, { name: '万剑朝宗', rarity: '紫色' }, { name: '崔金断玉', rarity: '蓝色' }], activeSkills: [{ name: '玄雷天诀', rarity: '紫色' }] },

  // ══════ 地图10 金阙药宫（仙尊 · 金色丹药）══════
  { id: 55, name: '金甲丹侍', mapId: 10, hp: 6000, attack: 80, skill: 56, defense: 42, speed: 0.7, critRate: 0.10, critDmg: 1.6, dodge: 0.05, expReward: 550, stoneReward: 380, passives: [], activeSkills: [] },
  { id: 56, name: '金甲丹侍', mapId: 10, hp: 6000, attack: 80, skill: 56, defense: 42, speed: 0.7, critRate: 0.10, critDmg: 1.6, dodge: 0.05, expReward: 550, stoneReward: 380, passives: [], activeSkills: [] },
  { id: 57, name: '金甲丹侍', mapId: 10, hp: 6000, attack: 80, skill: 56, defense: 42, speed: 0.7, critRate: 0.10, critDmg: 1.6, dodge: 0.05, expReward: 550, stoneReward: 380, passives: [], activeSkills: [] },
  { id: 58, name: '药宫护法', mapId: 10, hp: 9000, attack: 120, skill: 85, defense: 55, speed: 0.6, critRate: 0.12, critDmg: 1.65, dodge: 0.05, expReward: 900, stoneReward: 600, passives: [{ name: '玄甲真经', rarity: '紫色' }], activeSkills: [{ name: '玄雷天诀', rarity: '紫色' }] },
  { id: 59, name: '药宫护法', mapId: 10, hp: 9000, attack: 120, skill: 85, defense: 55, speed: 0.6, critRate: 0.12, critDmg: 1.65, dodge: 0.05, expReward: 900, stoneReward: 600, passives: [{ name: '玄甲真经', rarity: '紫色' }], activeSkills: [{ name: '玄雷天诀', rarity: '紫色' }] },
  { id: 60, name: '丹药化灵', mapId: 10, hp: 15000, attack: 170, skill: 125, defense: 65, speed: 1.2, critRate: 0.20, critDmg: 1.85, dodge: 0.14, expReward: 1600, stoneReward: 1100, passives: [{ name: '五气朝元', rarity: '金色' }, { name: '回春要术', rarity: '紫色' }, { name: '金钟神笈', rarity: '紫色' }], activeSkills: [{ name: '焚焱天诀', rarity: '紫色' }] },

  // ══════ 地图11 太古遗迹（圣尊 · 红色装备）══════
  { id: 61, name: '遗迹石龙', mapId: 11, hp: 8000, attack: 110, skill: 78, defense: 60, speed: 0.6, critRate: 0.10, critDmg: 1.65, dodge: 0.04, expReward: 900, stoneReward: 650, passives: [], activeSkills: [] },
  { id: 62, name: '遗迹石龙', mapId: 11, hp: 8000, attack: 110, skill: 78, defense: 60, speed: 0.6, critRate: 0.10, critDmg: 1.65, dodge: 0.04, expReward: 900, stoneReward: 650, passives: [], activeSkills: [] },
  { id: 63, name: '遗迹石龙', mapId: 11, hp: 8000, attack: 110, skill: 78, defense: 60, speed: 0.6, critRate: 0.10, critDmg: 1.65, dodge: 0.04, expReward: 900, stoneReward: 650, passives: [], activeSkills: [] },
  { id: 64, name: '魂火幽影', mapId: 11, hp: 12000, attack: 170, skill: 125, defense: 55, speed: 1.5, critRate: 0.20, critDmg: 1.85, dodge: 0.16, expReward: 1500, stoneReward: 1050, passives: [{ name: '太阴冥咒', rarity: '金色' }], activeSkills: [{ name: '焚焱天诀', rarity: '金色' }] },
  { id: 65, name: '魂火幽影', mapId: 11, hp: 12000, attack: 170, skill: 125, defense: 55, speed: 1.5, critRate: 0.20, critDmg: 1.85, dodge: 0.16, expReward: 1500, stoneReward: 1050, passives: [{ name: '太阴冥咒', rarity: '金色' }], activeSkills: [{ name: '焚焱天诀', rarity: '金色' }] },
  { id: 66, name: '古兽残魂王', mapId: 11, hp: 20000, attack: 240, skill: 175, defense: 90, speed: 1.0, critRate: 0.22, critDmg: 1.9, dodge: 0.10, expReward: 2800, stoneReward: 2000, passives: [{ name: '崔金断玉', rarity: '红色' }, { name: '万剑朝宗', rarity: '金色' }, { name: '法天象地', rarity: '金色' }], activeSkills: [{ name: '玄雷天诀', rarity: '金色' }] },

  // ══════ 地图12 混沌药墟（道尊 · 红色丹药）══════
  { id: 67, name: '混沌药灵', mapId: 12, hp: 8500, attack: 125, skill: 90, defense: 65, speed: 1.0, critRate: 0.12, critDmg: 1.7, dodge: 0.06, expReward: 1000, stoneReward: 700, passives: [], activeSkills: [] },
  { id: 68, name: '混沌药灵', mapId: 12, hp: 8500, attack: 125, skill: 90, defense: 65, speed: 1.0, critRate: 0.12, critDmg: 1.7, dodge: 0.06, expReward: 1000, stoneReward: 700, passives: [], activeSkills: [] },
  { id: 69, name: '混沌药灵', mapId: 12, hp: 8500, attack: 125, skill: 90, defense: 65, speed: 1.0, critRate: 0.12, critDmg: 1.7, dodge: 0.06, expReward: 1000, stoneReward: 700, passives: [], activeSkills: [] },
  { id: 70, name: '药墟丹魔', mapId: 12, hp: 13500, attack: 195, skill: 140, defense: 80, speed: 1.2, critRate: 0.18, critDmg: 1.8, dodge: 0.10, expReward: 1800, stoneReward: 1300, passives: [{ name: '五气朝元', rarity: '金色' }], activeSkills: [{ name: '焚焱天诀', rarity: '金色' }] },
  { id: 71, name: '药墟丹魔', mapId: 12, hp: 13500, attack: 195, skill: 140, defense: 80, speed: 1.2, critRate: 0.18, critDmg: 1.8, dodge: 0.10, expReward: 1800, stoneReward: 1300, passives: [{ name: '五气朝元', rarity: '金色' }], activeSkills: [{ name: '焚焱天诀', rarity: '金色' }] },
  { id: 72, name: '道蕴药兽', mapId: 12, hp: 22000, attack: 280, skill: 200, defense: 100, speed: 1.5, critRate: 0.28, critDmg: 2.0, dodge: 0.18, expReward: 3200, stoneReward: 2400, passives: [{ name: '五气朝元', rarity: '红色' }, { name: '破甲秘术', rarity: '金色' }, { name: '回春要术', rarity: '金色' }], activeSkills: [{ name: '焚焱天诀', rarity: '红色' }] },
];

// Equipment set data
export const EQUIPMENT_ATTR_VARIANCE: Record<string, number> = {
  '白色': 0.40,
  '绿色': 0.35,
  '蓝色': 0.30,
  '紫色': 0.25,
  '金色': 0.20,
  '红色': 0.15,
  '彩色': 0.10,
};

export const EQUIPMENT_SETS: Record<string, {
  name: string;
  quality: string;
  slots: Record<string, { attack?: number; skill?: number; defense?: number; hp?: number; dodge?: number }>;
  setBonus: {
    2: Record<string, number>;
    4: Record<string, number>;
    6: Record<string, number>;
    8: Record<string, number>;
  };
  affixCount: number;
  affixRange: [number, number];
}> = {
  '粗布套装': {
    name: '粗布套装', quality: '白色',
    slots: {
      '武器': { attack: 10 },
      '头部': { defense: 2 },
      '胸部': { defense: 3 },
      '手部': { defense: 3 },
      '腿部': { defense: 2 },
      '脚部': { defense: 2 },
      '法器': { skill: 8 },
      '披风': { defense: 3, hp: 20 },
    },
    setBonus: {
      2: { hp: 100 },
      4: { attack: 20 },
      6: { defense: 15 },
      8: { attack: 30, hp: 200 },
    },
    affixCount: 1, affixRange: [1, 5],
  },
  '青铜套装': {
    name: '青铜套装', quality: '绿色',
    slots: {
      '武器': { attack: 25 },
      '头部': { defense: 5 },
      '胸部': { defense: 8 },
      '手部': { defense: 6 },
      '腿部': { defense: 5 },
      '脚部': { defense: 5 },
      '法器': { skill: 20 },
      '披风': { defense: 8, hp: 50 },
    },
    setBonus: {
      2: { hp: 300 },
      4: { attack: 30, defense: 10 },
      6: { skill: 25 },
      8: { skill: 35, defense: 15 },
    },
    affixCount: 2, affixRange: [2, 10],
  },
  '精钢套装': {
    name: '精钢套装', quality: '蓝色',
    slots: {
      '武器': { attack: 55 },
      '头部': { defense: 10 },
      '胸部': { defense: 15 },
      '手部': { defense: 12 },
      '腿部': { defense: 10 },
      '脚部': { defense: 10 },
      '法器': { attack: 20, skill: 20 },
      '披风': { defense: 15, hp: 80 },
    },
    setBonus: {
      2: { hp: 400, defense: 10 },
      4: { attack: 60, critRate: 3 },
      6: { skill: 55, dodge: 3 },
      8: { attack: 80, critDmg: 12 },
    },
    affixCount: 3, affixRange: [5, 20],
  },
  '玄铁套装': {
    name: '玄铁套装', quality: '紫色',
    slots: {
      '武器': { attack: 110 },
      '头部': { defense: 18 },
      '胸部': { defense: 25 },
      '手部': { defense: 20 },
      '腿部': { defense: 18 },
      '脚部': { defense: 18 },
      '法器': { skill: 45 },
      '披风': { defense: 25, hp: 150 },
    },
    setBonus: {
      2: { hp: 600, defense: 15 },
      4: { attack: 90, critRate: 5 },
      6: { skill: 80, critDmg: 20 },
      8: { skill: 120, critRate: 4, dodge: 3 },
    },
    affixCount: 4, affixRange: [10, 40],
  },
  '灵玉套装': {
    name: '灵玉套装', quality: '金色',
    slots: {
      '武器': { attack: 200 },
      '头部': { defense: 30 },
      '胸部': { defense: 40 },
      '手部': { defense: 35 },
      '腿部': { defense: 30 },
      '脚部': { defense: 30 },
      '法器': { skill: 80, attack: 40 },
      '披风': { defense: 40, hp: 300 },
    },
    setBonus: {
      2: { hp: 800, defense: 20 },
      4: { attack: 120, critRate: 8 },
      6: { skill: 110, critDmg: 30, speed: 0.1 },
      8: { hp: 800, critRate: 5, critDmg: 20 },
    },
    affixCount: 5, affixRange: [20, 70],
  },
  '天罡套装': {
    name: '天罡套装', quality: '红色',
    slots: {
      '武器': { attack: 350 },
      '头部': { defense: 50 },
      '胸部': { defense: 65 },
      '手部': { defense: 55 },
      '腿部': { defense: 50 },
      '脚部': { defense: 50 },
      '法器': { skill: 150, attack: 80 },
      '披风': { defense: 70, hp: 500 },
    },
    setBonus: {
      2: { hp: 1200, defense: 30 },
      4: { attack: 180, critRate: 10 },
      6: { skill: 150, critDmg: 50, speed: 0.15, dodge: 5 },
      8: { attack: 250, skill: 200, all: 3 },
    },
    affixCount: 6, affixRange: [40, 120],
  },
  '混沌套装': {
    name: '混沌套装', quality: '彩色',
    slots: {
      '武器': { attack: 600 },
      '头部': { defense: 80 },
      '胸部': { defense: 100 },
      '手部': { defense: 90 },
      '腿部': { defense: 80 },
      '脚部': { defense: 80 },
      '法器': { skill: 250, attack: 100 },
      '披风': { defense: 120, hp: 1000 },
    },
    setBonus: {
      2: { hp: 2000, defense: 50 },
      4: { attack: 300, critRate: 15 },
      6: { skill: 250, critDmg: 80, speed: 0.2, dodge: 8, all: 5 },
      8: { all: 10, speed: 0.15 },
    },
    affixCount: 7, affixRange: [80, 200],
  },
};

// Equipment piece names (real item names, not set+slot composites)
// Keys match EQUIPMENT_SLOTS (internal slot names)
export const EQUIPMENT_PIECE_NAMES: Record<string, Record<string, string>> = {
  '粗布套装': { '武器': '木剑', '头部': '粗布巾', '胸部': '粗布衣', '手部': '粗布手套', '腿部': '粗布裤', '脚部': '粗布鞋', '法器': '桃木符', '披风': '粗布披风' },
  '青铜套装': { '武器': '青铜剑', '头部': '青铜盔', '胸部': '青铜甲', '手部': '青铜护手', '腿部': '青铜腿甲', '脚部': '青铜靴', '法器': '青铜铃', '披风': '青铜披风' },
  '精钢套装': { '武器': '精钢剑', '头部': '精钢盔', '胸部': '精钢甲', '手部': '精钢护手', '腿部': '精钢腿甲', '脚部': '精钢靴', '法器': '镇魂环', '披风': '精钢披风' },
  '玄铁套装': { '武器': '玄铁剑', '头部': '玄铁盔', '胸部': '玄铁甲', '手部': '玄铁护手', '腿部': '玄铁腿甲', '脚部': '玄铁靴', '法器': '玄铁印', '披风': '玄铁披风' },
  '灵玉套装': { '武器': '灵玉剑', '头部': '灵玉冠', '胸部': '灵玉袍', '手部': '灵玉护手', '腿部': '灵玉裤', '脚部': '灵玉靴', '法器': '灵玉珠', '披风': '灵玉披风' },
  '天罡套装': { '武器': '天罡剑', '头部': '天罡盔', '胸部': '天罡甲', '手部': '天罡护手', '腿部': '天罡腿甲', '脚部': '天罡靴', '法器': '天罡镜', '披风': '天罡披风' },
  '混沌套装': { '武器': '混沌剑', '头部': '混沌冠', '胸部': '混沌袍', '手部': '混沌护手', '腿部': '混沌裤', '脚部': '混沌靴', '法器': '混沌钟', '披风': '混沌披风' },
};

// Skill definitions
export const ACTIVE_SKILLS = {
  '玄雷天诀': {
    name: '玄雷天诀',
    type: 'active' as const,
    description: '雷劫攻击，对敌人造成多次伤害',
    damageByRarity: {
      '白色': { multiplier: 0.80, hits: 2, cooldown: 9 },
      '绿色': { multiplier: 0.90, hits: 2, cooldown: 8 },
      '蓝色': { multiplier: 1.00, hits: 3, cooldown: 7 },
      '紫色': { multiplier: 1.20, hits: 3, cooldown: 6 },
      '金色': { multiplier: 1.40, hits: 4, cooldown: 5 },
      '红色': { multiplier: 1.70, hits: 4, cooldown: 4 },
      '彩色': { multiplier: 2.00, hits: 5, cooldown: 3 },
    },
  },
  '焚焱天诀': {
    name: '焚焱天诀',
    type: 'active' as const,
    description: '对全体目标造成120%技能伤害并点燃4秒，附加禁疗',
    damageByRarity: {
      '白色': { multiplier: 1.20, burnDps: 0.04, burnDuration: 4, cooldown: 9 },
      '绿色': { multiplier: 1.20, burnDps: 0.04, burnDuration: 4, cooldown: 8 },
      '蓝色': { multiplier: 1.20, burnDps: 0.04, burnDuration: 4, cooldown: 7 },
      '紫色': { multiplier: 1.20, burnDps: 0.04, burnDuration: 4, cooldown: 6 },
      '金色': { multiplier: 1.20, burnDps: 0.04, burnDuration: 4, cooldown: 5 },
      '红色': { multiplier: 1.20, burnDps: 0.04, burnDuration: 4, cooldown: 4 },
      '彩色': { multiplier: 1.20, burnDps: 0.04, burnDuration: 4, cooldown: 3 },
    },
  },
};

export const PASSIVE_SKILLS = {
  '太阴冥咒': {
    name: '太阴冥咒', type: 'passive' as const,
    description: '被攻击时概率召唤心魔反击',
    effectByRarity: {
      '白色': { triggerRate: 0.10, damagePct: 0.25 },
      '绿色': { triggerRate: 0.14, damagePct: 0.35 },
      '蓝色': { triggerRate: 0.17, damagePct: 0.43 },
      '紫色': { triggerRate: 0.20, damagePct: 0.50 },
      '金色': { triggerRate: 0.24, damagePct: 0.60 },
      '红色': { triggerRate: 0.30, damagePct: 0.75 },
      '彩色': { triggerRate: 0.40, damagePct: 1.00 },
    },
  },
  '玄甲真经': {
    name: '玄甲真经', type: 'passive' as const,
    description: '降低受到的伤害',
    effectByRarity: {
      '白色': { dmgReduction: 0.05 },
      '绿色': { dmgReduction: 0.07 },
      '蓝色': { dmgReduction: 0.085 },
      '紫色': { dmgReduction: 0.10 },
      '金色': { dmgReduction: 0.12 },
      '红色': { dmgReduction: 0.15 },
      '彩色': { dmgReduction: 0.20 },
    },
  },
  '五气朝元': {
    name: '五气朝元', type: 'passive' as const,
    description: '窃取对敌人造成伤害的一定比例回复气血',
    effectByRarity: {
      '白色': { stealRate: 0.025 },
      '绿色': { stealRate: 0.035 },
      '蓝色': { stealRate: 0.05 },
      '紫色': { stealRate: 0.08 },
      '金色': { stealRate: 0.12 },
      '红色': { stealRate: 0.16 },
      '彩色': { stealRate: 0.20 },
    },
  },
  '吸星大法': {
    name: '吸星大法', type: 'passive' as const,
    description: '击杀敌人时获得额外经验',
    effectByRarity: {
      '白色': { expBonus: 0.025 },
      '绿色': { expBonus: 0.035 },
      '蓝色': { expBonus: 0.043 },
      '紫色': { expBonus: 0.05 },
      '金色': { expBonus: 0.06 },
      '红色': { expBonus: 0.075 },
      '彩色': { expBonus: 0.10 },
    },
  },
  '金钟神笈': {
    name: '金钟神笈', type: 'passive' as const,
    description: '受到伤害后获得护盾',
    effectByRarity: {
      '白色': { shieldPct: 0.025 },
      '绿色': { shieldPct: 0.035 },
      '蓝色': { shieldPct: 0.043 },
      '紫色': { shieldPct: 0.05 },
      '金色': { shieldPct: 0.06 },
      '红色': { shieldPct: 0.075 },
      '彩色': { shieldPct: 0.10 },
    },
  },
  '回春要术': {
    name: '回春要术', type: 'passive' as const,
    description: '每秒恢复最大气血百分比',
    effectByRarity: {
      '白色': { regenPct: 0.0025 },
      '绿色': { regenPct: 0.0035 },
      '蓝色': { regenPct: 0.0043 },
      '紫色': { regenPct: 0.005 },
      '金色': { regenPct: 0.006 },
      '红色': { regenPct: 0.0075 },
      '彩色': { regenPct: 0.01 },
    },
  },
  '化血魔功': {
    name: '化血魔功', type: 'passive' as const,
    description: '每秒消耗百分比最大生命值，增加百分比攻速',
    effectByRarity: {
      '白色': { hpCostPct: 0.01, atkSpeedPct: 0.10 },
      '绿色': { hpCostPct: 0.02, atkSpeedPct: 0.15 },
      '蓝色': { hpCostPct: 0.03, atkSpeedPct: 0.20 },
      '紫色': { hpCostPct: 0.04, atkSpeedPct: 0.25 },
      '金色': { hpCostPct: 0.05, atkSpeedPct: 0.30 },
      '红色': { hpCostPct: 0.06, atkSpeedPct: 0.35 },
      '彩色': { hpCostPct: 0.07, atkSpeedPct: 0.40 },
    },
  },
  '崔金断玉': {
    name: '崔金断玉', type: 'passive' as const,
    description: '增加普攻伤害和技能伤害',
    effectByRarity: {
      '白色': { attackPct: 0.05, skillPct: 0.025 },
      '绿色': { attackPct: 0.07, skillPct: 0.035 },
      '蓝色': { attackPct: 0.085, skillPct: 0.0425 },
      '紫色': { attackPct: 0.10, skillPct: 0.05 },
      '金色': { attackPct: 0.12, skillPct: 0.06 },
      '红色': { attackPct: 0.15, skillPct: 0.075 },
      '彩色': { attackPct: 0.20, skillPct: 0.10 },
    },
  },
  '万剑朝宗': {
    name: '万剑朝宗', type: 'passive' as const,
    description: '普攻有概率召唤飞剑造成伤害',
    effectByRarity: {
      '白色': { triggerRate: 0.075, swordDmgPct: 0.40 },
      '绿色': { triggerRate: 0.105, swordDmgPct: 0.56 },
      '蓝色': { triggerRate: 0.128, swordDmgPct: 0.68 },
      '紫色': { triggerRate: 0.15, swordDmgPct: 0.80 },
      '金色': { triggerRate: 0.18, swordDmgPct: 0.96 },
      '红色': { triggerRate: 0.225, swordDmgPct: 1.20 },
      '彩色': { triggerRate: 0.30, swordDmgPct: 1.60 },
    },
  },
  '法天象地': {
    name: '法天象地', type: 'passive' as const,
    description: '增加最大气血上限',
    effectByRarity: {
      '白色': { hpPct: 0.10 },
      '绿色': { hpPct: 0.14 },
      '蓝色': { hpPct: 0.17 },
      '紫色': { hpPct: 0.20 },
      '金色': { hpPct: 0.24 },
      '红色': { hpPct: 0.30 },
      '彩色': { hpPct: 0.40 },
    },
  },
  '破甲秘术': {
    name: '破甲秘术', type: 'passive' as const,
    description: '普攻穿透目标护盾造成伤害',
    effectByRarity: {
      '白色': { penetratePct: 0.10 },
      '绿色': { penetratePct: 0.14 },
      '蓝色': { penetratePct: 0.17 },
      '紫色': { penetratePct: 0.20 },
      '金色': { penetratePct: 0.24 },
      '红色': { penetratePct: 0.30 },
      '彩色': { penetratePct: 0.40 },
    },
  },
  '普渡众仙': {
    name: '普渡众仙', type: 'passive' as const,
    description: '在线道友越多，经验提升越多',
    effectByRarity: {
      '白色': { perPlayerPct: 0.005, maxPct: 0.05 },
      '绿色': { perPlayerPct: 0.007, maxPct: 0.07 },
      '蓝色': { perPlayerPct: 0.0085, maxPct: 0.085 },
      '紫色': { perPlayerPct: 0.01, maxPct: 0.10 },
      '金色': { perPlayerPct: 0.012, maxPct: 0.12 },
      '红色': { perPlayerPct: 0.015, maxPct: 0.15 },
      '彩色': { perPlayerPct: 0.02, maxPct: 0.20 },
    },
  },
  '仁心真经': {
    name: '仁心真经', type: 'passive' as const,
    description: '自身被攻击时，治疗全体队友',
    effectByRarity: {
      '白色': { teamHealPct: 0.10 },
      '绿色': { teamHealPct: 0.14 },
      '蓝色': { teamHealPct: 0.17 },
      '紫色': { teamHealPct: 0.20 },
      '金色': { teamHealPct: 0.24 },
      '红色': { teamHealPct: 0.30 },
      '彩色': { teamHealPct: 0.40 },
    },
  },
  '五色神诀': {
    name: '五色神诀', type: 'passive' as const,
    description: '减少针对自身的生命偷取效果',
    effectByRarity: {
      '白色': { reductionPct: 0.25 },
      '绿色': { reductionPct: 0.35 },
      '蓝色': { reductionPct: 0.425 },
      '紫色': { reductionPct: 0.50 },
      '金色': { reductionPct: 0.60 },
      '红色': { reductionPct: 0.75 },
      '彩色': { reductionPct: 1.00 },
    },
  },
  '御火秘典': {
    name: '御火秘典', type: 'passive' as const,
    description: '降低点燃伤害，被点燃时增加闪避',
    effectByRarity: {
      '白色': { burnReduction: 0.15, burnDodgePct: 0.05 },
      '绿色': { burnReduction: 0.21, burnDodgePct: 0.10 },
      '蓝色': { burnReduction: 0.255, burnDodgePct: 0.18 },
      '紫色': { burnReduction: 0.30, burnDodgePct: 0.26 },
      '金色': { burnReduction: 0.36, burnDodgePct: 0.34 },
      '红色': { burnReduction: 0.45, burnDodgePct: 0.42 },
      '彩色': { burnReduction: 0.60, burnDodgePct: 0.50 },
    },
  },
};

export const ALL_SKILLS = { ...ACTIVE_SKILLS, ...PASSIVE_SKILLS };

// Pill config
// Tower configuration — 通天塔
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
  passives: { name: string; rarity: string }[];
  activeSkills: { name: string; rarity: string }[];
  isBoss: boolean;
}

export const TOWER_BASE_MONSTER = {
  hp: 2000,
  attack: 20,
  skill: 14,
  defense: 10,
  speed: 0.6,
  critRate: 0.05,
  critDmg: 1.5,
  dodge: 0.03,
  expReward: 150,
  stoneReward: 80,
};

// Passive skill pool for tower monsters (common ones used by existing monsters)
export const TOWER_MONSTER_PASSIVE_POOL = [
  '太阴冥咒', '玄甲真经', '五气朝元', '金钟神笈',
  '回春要术', '崔金断玉', '万剑朝宗', '破甲秘术',
  '法天象地', '仁心真经',
];

export const PILL_CONFIG: Record<string, {
  name: string;
  type: '持续' | '即时' | '特殊';
  description: string;
  effect: Record<string, number>;
  duration?: number; // seconds
}> = {
  '突破丹': { name: '突破丹', type: '特殊', description: '提高突破概率，每颗+5%成功率', effect: { breakthroughRate: 0.05 } },
  '疏经丹': { name: '疏经丹', type: '持续', description: '增加20%修为获取速度', effect: { expBoost: 0.20 }, duration: 3600 },
  '活血丹': { name: '活血丹', type: '持续', description: '战斗中每秒恢复0.2%最大气血', effect: { hpRegen: 0.002 }, duration: 3600 },
  '攻法丹': { name: '攻法丹', type: '持续', description: '增加10%普攻伤害和技能伤害', effect: { attackBoost: 0.10, skillBoost: 0.10 }, duration: 3600 },
  '防法丹': { name: '防法丹', type: '持续', description: '受到的所有伤害减少10%', effect: { defenseBoost: 0.10 }, duration: 3600 },
  '龙涎丹': { name: '龙涎丹', type: '持续', description: '在血量掉到10%自动恢复30%最大气血', effect: { reviveHpPct: 0.30 }, duration: 3600 },
  '浩元丹': { name: '浩元丹', type: '持续', description: '在血量掉到10%自动恢复100%最大气血', effect: { reviveHpPct: 1.0 }, duration: 3600 },
  '云虚丹': { name: '云虚丹', type: '即时', description: '获得10000经验值', effect: { expGain: 10000 } },
  '玄清丹': { name: '玄清丹', type: '即时', description: '获得升至下一级所需的全部经验', effect: { expToNext: 1 } },
  '金鼎丹': { name: '金鼎丹', type: '持续', description: '战斗中获得护盾，护盾值为最大气血的20%', effect: { shieldBattlePct: 0.20 }, duration: 3600 },
  '辟邪丹': { name: '辟邪丹', type: '持续', description: '开局损失30%当前气血，增加20%普攻伤害', effect: { battleHpCostPct: 0.30, battleAtkBoostPct: 0.20 }, duration: 3600 },
  '体力丹': { name: '体力丹', type: '即时', description: '恢复10体力', effect: { staminaGain: 10 } },
  '混元丹': { name: '混元丹', type: '即时', description: '永久提升10%最大气血', effect: { maxHpPermanentPct: 0.10 } },
};
