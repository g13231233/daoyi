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
  '浩元丹', '云虚丹', '玄清丹', '金鼎丹', '辟邪丹', '体力丹', '混元丹',
  '涅槃丹', '鸿蒙丹', '忘尘丹'
] as const;

export const ITEM_TYPES = ['功法残卷', '天机密令', '仙界令牌', '挑战书', '灵石', '天界令牌'] as const;
export type PillType = typeof PILL_TYPES[number];

// ══════════════════════════════════════════════
// Attribute types
// ══════════════════════════════════════════════
export interface Attributes {
  hp: number;
  attack: number;
  skill: number;
  defense: number;
  critRate: number;
  critDmg: number;
  dodge: number;
  speed: number;
  hit: number;
  fortune: number;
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
    skillBoost: number;
    allStatsBoostPct: number;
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
  { name: '筑基', baseExp: 5000, breakthroughRate: 0.90, cultivationRate: 28, index: 1 },
  { name: '金丹', baseExp: 20000, breakthroughRate: 0.80, cultivationRate: 40, index: 2 },
  { name: '元婴', baseExp: 60000, breakthroughRate: 0.70, cultivationRate: 55, index: 3 },
  { name: '化神', baseExp: 200000, breakthroughRate: 0.60, cultivationRate: 75, index: 4 },
  { name: '炼虚', baseExp: 600000, breakthroughRate: 0.50, cultivationRate: 100, index: 5 },
  { name: '合体', baseExp: 1000000, breakthroughRate: 0.40, cultivationRate: 135, index: 6 },
  { name: '大乘', baseExp: 2000000, breakthroughRate: 0.30, cultivationRate: 180, index: 7 },
  { name: '渡劫', baseExp: 3500000, breakthroughRate: 0.30, cultivationRate: 240, index: 8 },
  { name: '仙尊', baseExp: 5000000, breakthroughRate: 0.25, cultivationRate: 320, index: 9 },
  { name: '圣尊', baseExp: 7500000, breakthroughRate: 0.20, cultivationRate: 420, index: 10 },
  { name: '道尊', baseExp: 12000000, breakthroughRate: 0.15, cultivationRate: 550, index: 11 },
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
    equipDropRate: 0.25, qualityRatio: { '白色': 0.60, '绿色': 0.20, '蓝色': 0.10, '紫色': 0.05, '金色': 0.03, '红色': 0.015, '彩色': 0.005 },
    skillDropRate: 0.08, skillQualityRatio: { '白色': 1.00 },
  },
  {
    id: 2, name: '聚灵药谷', type: '凡间', unlockRealm: '筑基',
    monsterCount: 6, monsterIds: [7, 8, 9, 10, 11, 12],
    waves: { 1: [7, 8, 9], 2: [10, 11], 3: [12] },
    equipDropRate: 0, herbDropRate: 0.15, herbQualityRatio: { '白色': 1.00 },
    skillDropRate: 0.08, skillQualityRatio: { '白色': 1.00 },
  },
  {
    id: 3, name: '玄铁矿洞', type: '凡间', unlockRealm: '金丹',
    monsterCount: 6, monsterIds: [13, 14, 15, 16, 17, 18],
    waves: { 1: [13, 14, 15], 2: [16, 17], 3: [18] },
    equipDropRate: 0.30, qualityRatio: { '白色': 0.15, '绿色': 0.50, '蓝色': 0.18, '紫色': 0.10, '金色': 0.04, '红色': 0.02, '彩色': 0.01 },
    skillDropRate: 0.10, skillQualityRatio: { '白色': 0.30, '绿色': 0.70 },
  },
  {
    id: 4, name: '百草仙园', type: '凡间', unlockRealm: '元婴',
    monsterCount: 6, monsterIds: [19, 20, 21, 22, 23, 24],
    waves: { 1: [19, 20, 21], 2: [22, 23], 3: [24] },
    equipDropRate: 0, herbDropRate: 0.15, herbQualityRatio: { '白色': 0.30, '绿色': 0.70 },
    skillDropRate: 0.10, skillQualityRatio: { '白色': 0.30, '绿色': 0.70 },
  },
  {
    id: 5, name: '碧波涧', type: '凡间', unlockRealm: '化神',
    monsterCount: 6, monsterIds: [25, 26, 27, 28, 29, 30],
    waves: { 1: [25, 26, 27], 2: [28, 29], 3: [30] },
    equipDropRate: 0.35, qualityRatio: { '白色': 0.08, '绿色': 0.12, '蓝色': 0.45, '紫色': 0.18, '金色': 0.10, '红色': 0.05, '彩色': 0.02 },
    skillDropRate: 0.12, skillQualityRatio: { '白色': 0.15, '绿色': 0.25, '蓝色': 0.60 },
  },
  {
    id: 6, name: '丹霞峰', type: '凡间', unlockRealm: '炼虚',
    monsterCount: 6, monsterIds: [31, 32, 33, 34, 35, 36],
    waves: { 1: [31, 32, 33], 2: [34, 35], 3: [36] },
    equipDropRate: 0, herbDropRate: 0.15, herbQualityRatio: { '白色': 0.15, '绿色': 0.25, '蓝色': 0.60 },
    skillDropRate: 0.12, skillQualityRatio: { '白色': 0.15, '绿色': 0.25, '蓝色': 0.60 },
  },
  {
    id: 7, name: '玄冥谷', type: '凡间', unlockRealm: '合体',
    monsterCount: 6, monsterIds: [37, 38, 39, 40, 41, 42],
    waves: { 1: [37, 38, 39], 2: [40, 41], 3: [42] },
    equipDropRate: 0.40, qualityRatio: { '白色': 0.04, '绿色': 0.08, '蓝色': 0.12, '紫色': 0.40, '金色': 0.20, '红色': 0.10, '彩色': 0.06 },
    skillDropRate: 0.12, skillQualityRatio: { '白色': 0.10, '绿色': 0.15, '蓝色': 0.20, '紫色': 0.55 },
  },
  {
    id: 8, name: '药神秘境', type: '凡间', unlockRealm: '大乘',
    monsterCount: 6, monsterIds: [43, 44, 45, 46, 47, 48],
    waves: { 1: [43, 44, 45], 2: [46, 47], 3: [48] },
    equipDropRate: 0, herbDropRate: 0.15, herbQualityRatio: { '白色': 0.10, '绿色': 0.15, '蓝色': 0.20, '紫色': 0.55 },
    skillDropRate: 0.12, skillQualityRatio: { '白色': 0.10, '绿色': 0.15, '蓝色': 0.20, '紫色': 0.55 },
  },
  {
    id: 9, name: '天雷台', type: '凡间', unlockRealm: '渡劫',
    monsterCount: 6, monsterIds: [49, 50, 51, 52, 53, 54],
    waves: { 1: [49, 50, 51], 2: [52, 53], 3: [54] },
    equipDropRate: 0.45, qualityRatio: { '白色': 0.03, '绿色': 0.05, '蓝色': 0.08, '紫色': 0.15, '金色': 0.35, '红色': 0.22, '彩色': 0.12 },
    skillDropRate: 0.15, skillQualityRatio: { '白色': 0.05, '绿色': 0.08, '蓝色': 0.12, '紫色': 0.20, '金色': 0.55 },
  },
  {
    id: 10, name: '金阙药宫', type: '凡间', unlockRealm: '仙尊',
    monsterCount: 6, monsterIds: [55, 56, 57, 58, 59, 60],
    waves: { 1: [55, 56, 57], 2: [58, 59], 3: [60] },
    equipDropRate: 0, herbDropRate: 0.15, herbQualityRatio: { '白色': 0.05, '绿色': 0.08, '蓝色': 0.12, '紫色': 0.20, '金色': 0.55 },
    skillDropRate: 0.15, skillQualityRatio: { '白色': 0.05, '绿色': 0.08, '蓝色': 0.12, '紫色': 0.20, '金色': 0.55 },
  },
  {
    id: 11, name: '太古遗迹', type: '凡间', unlockRealm: '圣尊',
    monsterCount: 6, monsterIds: [61, 62, 63, 64, 65, 66],
    waves: { 1: [61, 62, 63], 2: [64, 65], 3: [66] },
    equipDropRate: 0.50, qualityRatio: { '白色': 0.02, '绿色': 0.03, '蓝色': 0.05, '紫色': 0.08, '金色': 0.15, '红色': 0.40, '彩色': 0.27 },
    skillDropRate: 0.18, skillQualityRatio: { '白色': 0.03, '绿色': 0.05, '蓝色': 0.08, '紫色': 0.12, '金色': 0.22, '红色': 0.50 },
  },
  {
    id: 12, name: '混沌药墟', type: '凡间', unlockRealm: '道尊',
    monsterCount: 6, monsterIds: [67, 68, 69, 70, 71, 72],
    waves: { 1: [67, 68, 69], 2: [70, 71], 3: [72] },
    equipDropRate: 0, herbDropRate: 0.15, herbQualityRatio: { '白色': 0.03, '绿色': 0.05, '蓝色': 0.08, '紫色': 0.12, '金色': 0.22, '红色': 0.50 },
    skillDropRate: 0.18, skillQualityRatio: { '白色': 0.03, '绿色': 0.05, '蓝色': 0.08, '紫色': 0.12, '金色': 0.22, '红色': 0.50 },
  },
  // ══════ 圣墟（终局团本 · 道尊 · 全品质掉落）══════
  {
    id: 14, name: '混沌深渊', type: '圣墟', unlockRealm: '道尊',
    monsterCount: 7, monsterIds: [79, 80, 81, 82, 83, 78, 84],
    waves: { 1: [79, 80, 81], 2: [82, 83], 3: [78, 84] },
    equipDropRate: 0.8, qualityRatio: { '白色': 0.03, '绿色': 0.05, '蓝色': 0.08, '紫色': 0.12, '金色': 0.18, '红色': 0.28, '彩色': 0.001 },
    herbDropRate: 1.0, herbQualityRatio: { '白色': 0.03, '绿色': 0.05, '蓝色': 0.08, '紫色': 0.12, '金色': 0.18, '红色': 0.28, '彩色': 0.001 },
    skillDropRate: 0.25, skillQualityRatio: { '白色': 0.03, '绿色': 0.05, '蓝色': 0.08, '紫色': 0.12, '金色': 0.18, '红色': 0.28, '彩色': 0.001 },
  },
];

// Monster data — 72 monsters across 12 maps (each map: 3 normal + 2 elite + 1 boss = 6 × 12)
export const MONSTER_CONFIG = [
  // ══════ 地图1 灵雾林（练气 · 白色装备）══════
  { id: 1, name: '迷雾幼狐', mapId: 1, hp: 600, attack: 8, skill: 5, defense: 3, speed: 0.6, critRate: 0.02, critDmg: 1.5, dodge: 0.03, expReward: 30, stoneReward: 15, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 2, name: '迷雾幼狐', mapId: 1, hp: 600, attack: 8, skill: 5, defense: 3, speed: 0.6, critRate: 0.02, critDmg: 1.5, dodge: 0.03, expReward: 30, stoneReward: 15, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 3, name: '迷雾幼狐', mapId: 1, hp: 600, attack: 8, skill: 5, defense: 3, speed: 0.6, critRate: 0.02, critDmg: 1.5, dodge: 0.03, expReward: 30, stoneReward: 15, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 4, name: '枯木守卫', mapId: 1, hp: 1000, attack: 14, skill: 9, defense: 6, speed: 0.4, critRate: 0.03, critDmg: 1.5, dodge: 0.02, expReward: 50, stoneReward: 25, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '玄甲真经', rarity: '白色' }], activeSkills: [] },
  { id: 5, name: '枯木守卫', mapId: 1, hp: 1000, attack: 14, skill: 9, defense: 6, speed: 0.4, critRate: 0.03, critDmg: 1.5, dodge: 0.02, expReward: 50, stoneReward: 25, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '玄甲真经', rarity: '白色' }], activeSkills: [] },
  { id: 6, name: '千年树妖', mapId: 1, hp: 2000, attack: 22, skill: 14, defense: 8, speed: 0.3, critRate: 0.05, critDmg: 1.55, dodge: 0.02, expReward: 100, stoneReward: 50, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '法天象地', rarity: '白色' }], activeSkills: [] },

  // ══════ 地图2 聚灵药谷（筑基 · 白色丹药）══════
  { id: 7, name: '寻药鼠', mapId: 2, hp: 900, attack: 12, skill: 8, defense: 4, speed: 0.7, critRate: 0.03, critDmg: 1.5, dodge: 0.04, expReward: 45, stoneReward: 25, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 8, name: '寻药鼠', mapId: 2, hp: 900, attack: 12, skill: 8, defense: 4, speed: 0.7, critRate: 0.03, critDmg: 1.5, dodge: 0.04, expReward: 45, stoneReward: 25, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 9, name: '寻药鼠', mapId: 2, hp: 900, attack: 12, skill: 8, defense: 4, speed: 0.7, critRate: 0.03, critDmg: 1.5, dodge: 0.04, expReward: 45, stoneReward: 25, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 10, name: '守谷藤精', mapId: 2, hp: 1500, attack: 20, skill: 14, defense: 8, speed: 0.4, critRate: 0.04, critDmg: 1.5, dodge: 0.02, expReward: 80, stoneReward: 40, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '回春要术', rarity: '白色' }], activeSkills: [] },
  { id: 11, name: '守谷藤精', mapId: 2, hp: 1500, attack: 20, skill: 14, defense: 8, speed: 0.4, critRate: 0.04, critDmg: 1.5, dodge: 0.02, expReward: 80, stoneReward: 40, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '回春要术', rarity: '白色' }], activeSkills: [] },
  { id: 12, name: '药谷蟒王', mapId: 2, hp: 2800, attack: 30, skill: 20, defense: 12, speed: 0.5, critRate: 0.06, critDmg: 1.55, dodge: 0.03, expReward: 150, stoneReward: 80, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '五气朝元', rarity: '白色' }, { name: '金钟神笈', rarity: '白色' }], activeSkills: [] },

  // ══════ 地图3 玄铁矿洞（金丹 · 绿色装备）══════
  { id: 13, name: '铁甲蝎', mapId: 3, hp: 1200, attack: 27, skill: 18, defense: 8, speed: 0.5, critRate: 0.03, critDmg: 1.5, dodge: 0.02, expReward: 65, stoneReward: 35, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 14, name: '铁甲蝎', mapId: 3, hp: 1200, attack: 27, skill: 18, defense: 8, speed: 0.5, critRate: 0.03, critDmg: 1.5, dodge: 0.02, expReward: 65, stoneReward: 35, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 15, name: '铁甲蝎', mapId: 3, hp: 1200, attack: 27, skill: 18, defense: 8, speed: 0.5, critRate: 0.03, critDmg: 1.5, dodge: 0.02, expReward: 65, stoneReward: 35, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 16, name: '矿洞石傀', mapId: 3, hp: 2000, attack: 42, skill: 27, defense: 14, speed: 0.3, critRate: 0.04, critDmg: 1.5, dodge: 0.02, expReward: 110, stoneReward: 55, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '玄甲真经', rarity: '白色' }], activeSkills: [] },
  { id: 17, name: '矿洞石傀', mapId: 3, hp: 2000, attack: 42, skill: 27, defense: 14, speed: 0.3, critRate: 0.04, critDmg: 1.5, dodge: 0.02, expReward: 110, stoneReward: 55, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '玄甲真经', rarity: '白色' }], activeSkills: [] },
  { id: 18, name: '玄铁巨人', mapId: 3, hp: 3800, attack: 63, skill: 42, defense: 22, speed: 0.3, critRate: 0.06, critDmg: 1.55, dodge: 0.01, expReward: 220, stoneReward: 120, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '金钟神笈', rarity: '绿色' }, { name: '法天象地', rarity: '白色' }], activeSkills: [{ name: '玄雷天诀', rarity: '白色' }] },

  // ══════ 地图4 百草仙园（元婴 · 绿色丹药）══════
  { id: 19, name: '药灵蜂', mapId: 4, hp: 1600, attack: 33, skill: 23, defense: 7, speed: 0.8, critRate: 0.04, critDmg: 1.5, dodge: 0.05, expReward: 90, stoneReward: 50, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 20, name: '药灵蜂', mapId: 4, hp: 1600, attack: 33, skill: 23, defense: 7, speed: 0.8, critRate: 0.04, critDmg: 1.5, dodge: 0.05, expReward: 90, stoneReward: 50, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 21, name: '药灵蜂', mapId: 4, hp: 1600, attack: 33, skill: 23, defense: 7, speed: 0.8, critRate: 0.04, critDmg: 1.5, dodge: 0.05, expReward: 90, stoneReward: 50, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 22, name: '参精守卫', mapId: 4, hp: 2600, attack: 51, skill: 33, defense: 14, speed: 0.4, critRate: 0.05, critDmg: 1.55, dodge: 0.03, expReward: 150, stoneReward: 80, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '回春要术', rarity: '白色' }], activeSkills: [] },
  { id: 23, name: '参精守卫', mapId: 4, hp: 2600, attack: 51, skill: 33, defense: 14, speed: 0.4, critRate: 0.05, critDmg: 1.55, dodge: 0.03, expReward: 150, stoneReward: 80, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '回春要术', rarity: '白色' }], activeSkills: [] },
  { id: 24, name: '药园丹鹤', mapId: 4, hp: 4800, attack: 75, skill: 53, defense: 20, speed: 0.8, critRate: 0.08, critDmg: 1.6, dodge: 0.06, expReward: 300, stoneReward: 180, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '五气朝元', rarity: '绿色' }, { name: '回春要术', rarity: '白色' }], activeSkills: [{ name: '焚焱天诀', rarity: '白色' }] },

  // ══════ 地图5 碧波涧（化神 · 蓝色装备）══════
  { id: 25, name: '碧水玄蛇', mapId: 5, hp: 2400, attack: 80, skill: 50, defense: 12, speed: 0.7, critRate: 0.05, critDmg: 1.5, dodge: 0.04, expReward: 140, stoneReward: 80, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 26, name: '碧水玄蛇', mapId: 5, hp: 2400, attack: 80, skill: 50, defense: 12, speed: 0.7, critRate: 0.05, critDmg: 1.5, dodge: 0.04, expReward: 140, stoneReward: 80, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 27, name: '碧水玄蛇', mapId: 5, hp: 2400, attack: 80, skill: 50, defense: 12, speed: 0.7, critRate: 0.05, critDmg: 1.5, dodge: 0.04, expReward: 140, stoneReward: 80, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 28, name: '涧底巨蟹', mapId: 5, hp: 3800, attack: 120, skill: 80, defense: 22, speed: 0.3, critRate: 0.05, critDmg: 1.55, dodge: 0.02, expReward: 240, stoneReward: 140, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '玄甲真经', rarity: '绿色' }], activeSkills: [] },
  { id: 29, name: '涧底巨蟹', mapId: 5, hp: 3800, attack: 120, skill: 80, defense: 22, speed: 0.3, critRate: 0.05, critDmg: 1.55, dodge: 0.02, expReward: 240, stoneReward: 140, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '玄甲真经', rarity: '绿色' }], activeSkills: [] },
  { id: 30, name: '碧波蛟龙', mapId: 5, hp: 6500, attack: 175, skill: 120, defense: 30, speed: 0.7, critRate: 0.10, critDmg: 1.65, dodge: 0.05, expReward: 450, stoneReward: 280, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '玄甲真经', rarity: '蓝色' }, { name: '太阴冥咒', rarity: '绿色' }], activeSkills: [{ name: '玄雷天诀', rarity: '绿色' }] },

  // ══════ 地图6 丹霞峰（炼虚 · 蓝色丹药）══════
  { id: 31, name: '赤焰狼', mapId: 6, hp: 3000, attack: 90, skill: 60, defense: 14, speed: 0.8, critRate: 0.06, critDmg: 1.55, dodge: 0.04, expReward: 170, stoneReward: 100, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 32, name: '赤焰狼', mapId: 6, hp: 3000, attack: 90, skill: 60, defense: 14, speed: 0.8, critRate: 0.06, critDmg: 1.55, dodge: 0.04, expReward: 170, stoneReward: 100, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 33, name: '赤焰狼', mapId: 6, hp: 3000, attack: 90, skill: 60, defense: 14, speed: 0.8, critRate: 0.06, critDmg: 1.55, dodge: 0.04, expReward: 170, stoneReward: 100, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 34, name: '地火蜥', mapId: 6, hp: 4500, attack: 135, skill: 95, defense: 22, speed: 0.4, critRate: 0.06, critDmg: 1.55, dodge: 0.03, expReward: 280, stoneReward: 170, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '金钟神笈', rarity: '绿色' }], activeSkills: [] },
  { id: 35, name: '地火蜥', mapId: 6, hp: 4500, attack: 135, skill: 95, defense: 22, speed: 0.4, critRate: 0.06, critDmg: 1.55, dodge: 0.03, expReward: 280, stoneReward: 170, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '金钟神笈', rarity: '绿色' }], activeSkills: [] },
  { id: 36, name: '丹霞火凤', mapId: 6, hp: 7500, attack: 200, skill: 145, defense: 32, speed: 1.0, critRate: 0.12, critDmg: 1.7, dodge: 0.08, expReward: 550, stoneReward: 350, hit: 0, block: 0, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [{ name: '崔金断玉', rarity: '蓝色' }, { name: '回春要术', rarity: '绿色' }], activeSkills: [{ name: '焚焱天诀', rarity: '绿色' }] },

  // ══════ 地图7 玄冥谷（合体 · 紫色装备）══════
  { id: 37, name: '煞气魔狼', mapId: 7, hp: 3600, attack: 158, skill: 105, defense: 18, speed: 0.8, critRate: 0.08, critDmg: 1.55, dodge: 0.05, expReward: 220, stoneReward: 140, hit: 0.03, block: 0.01, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 38, name: '煞气魔狼', mapId: 7, hp: 3600, attack: 158, skill: 105, defense: 18, speed: 0.8, critRate: 0.08, critDmg: 1.55, dodge: 0.05, expReward: 220, stoneReward: 140, hit: 0.03, block: 0.01, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 39, name: '煞气魔狼', mapId: 7, hp: 3600, attack: 158, skill: 105, defense: 18, speed: 0.8, critRate: 0.08, critDmg: 1.55, dodge: 0.05, expReward: 220, stoneReward: 140, hit: 0.03, block: 0.01, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 40, name: '玄冥鬼卒', mapId: 7, hp: 5500, attack: 238, skill: 168, defense: 28, speed: 0.5, critRate: 0.08, critDmg: 1.6, dodge: 0.04, expReward: 380, stoneReward: 240, hit: 0.04, block: 0.02, thorns: 0.01, lifeSteal: 0.01, fortune: 0, controlImmune: 0, penetrate: 0.02, healAmplify: 0, passives: [{ name: '太阴冥咒', rarity: '蓝色' }], activeSkills: [{ name: '玄雷天诀', rarity: '绿色' }] },
  { id: 41, name: '玄冥鬼卒', mapId: 7, hp: 5500, attack: 238, skill: 168, defense: 28, speed: 0.5, critRate: 0.08, critDmg: 1.6, dodge: 0.04, expReward: 380, stoneReward: 240, hit: 0.04, block: 0.02, thorns: 0.01, lifeSteal: 0.01, fortune: 0, controlImmune: 0, penetrate: 0.02, healAmplify: 0, passives: [{ name: '太阴冥咒', rarity: '蓝色' }], activeSkills: [{ name: '玄雷天诀', rarity: '绿色' }] },
  { id: 42, name: '玄冥鬼王', mapId: 7, hp: 9000, attack: 350, skill: 252, defense: 40, speed: 0.8, critRate: 0.14, critDmg: 1.75, dodge: 0.06, expReward: 700, stoneReward: 450, hit: 0.06, block: 0.04, thorns: 0.02, lifeSteal: 0.02, fortune: 0, controlImmune: 0, penetrate: 0.03, healAmplify: 0, passives: [{ name: '破甲秘术', rarity: '紫色' }, { name: '崔金断玉', rarity: '蓝色' }, { name: '法天象地', rarity: '绿色' }], activeSkills: [{ name: '玄雷天诀', rarity: '蓝色' }] },

  // ══════ 地图8 药神秘境（大乘 · 紫色丹药）══════
  { id: 43, name: '丹鼎傀儡', mapId: 8, hp: 4200, attack: 182, skill: 126, defense: 30, speed: 0.4, critRate: 0.05, critDmg: 1.5, dodge: 0.02, expReward: 260, stoneReward: 170, hit: 0.03, block: 0.01, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 44, name: '丹鼎傀儡', mapId: 8, hp: 4200, attack: 182, skill: 126, defense: 30, speed: 0.4, critRate: 0.05, critDmg: 1.5, dodge: 0.02, expReward: 260, stoneReward: 170, hit: 0.03, block: 0.01, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 45, name: '丹鼎傀儡', mapId: 8, hp: 4200, attack: 182, skill: 126, defense: 30, speed: 0.4, critRate: 0.05, critDmg: 1.5, dodge: 0.02, expReward: 260, stoneReward: 170, hit: 0.03, block: 0.01, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 46, name: '守境丹兽', mapId: 8, hp: 6400, attack: 273, skill: 189, defense: 40, speed: 0.6, critRate: 0.08, critDmg: 1.6, dodge: 0.04, expReward: 440, stoneReward: 280, hit: 0.05, block: 0.02, thorns: 0.01, lifeSteal: 0.01, fortune: 0, controlImmune: 0, penetrate: 0.02, healAmplify: 0, passives: [{ name: '玄甲真经', rarity: '蓝色' }], activeSkills: [{ name: '玄雷天诀', rarity: '绿色' }] },
  { id: 47, name: '守境丹兽', mapId: 8, hp: 6400, attack: 273, skill: 189, defense: 40, speed: 0.6, critRate: 0.08, critDmg: 1.6, dodge: 0.04, expReward: 440, stoneReward: 280, hit: 0.05, block: 0.02, thorns: 0.01, lifeSteal: 0.01, fortune: 0, controlImmune: 0, penetrate: 0.02, healAmplify: 0, passives: [{ name: '玄甲真经', rarity: '蓝色' }], activeSkills: [{ name: '玄雷天诀', rarity: '绿色' }] },
  { id: 48, name: '药神残影', mapId: 8, hp: 10000, attack: 403, skill: 280, defense: 50, speed: 0.8, critRate: 0.14, critDmg: 1.75, dodge: 0.08, expReward: 800, stoneReward: 520, hit: 0.06, block: 0.04, thorns: 0.02, lifeSteal: 0.02, fortune: 0, controlImmune: 0, penetrate: 0.04, healAmplify: 0, passives: [{ name: '回春要术', rarity: '紫色' }, { name: '五气朝元', rarity: '蓝色' }, { name: '金钟神笈', rarity: '绿色' }], activeSkills: [{ name: '焚焱天诀', rarity: '蓝色' }] },

  // ══════ 地图9 天雷台（渡劫 · 金色装备）══════
  { id: 49, name: '雷兽', mapId: 9, hp: 5200, attack: 293, skill: 203, defense: 28, speed: 0.8, critRate: 0.10, critDmg: 1.6, dodge: 0.05, expReward: 350, stoneReward: 220, hit: 0.04, block: 0.02, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 50, name: '雷兽', mapId: 9, hp: 5200, attack: 293, skill: 203, defense: 28, speed: 0.8, critRate: 0.10, critDmg: 1.6, dodge: 0.05, expReward: 350, stoneReward: 220, hit: 0.04, block: 0.02, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 51, name: '雷兽', mapId: 9, hp: 5200, attack: 293, skill: 203, defense: 28, speed: 0.8, critRate: 0.10, critDmg: 1.6, dodge: 0.05, expReward: 350, stoneReward: 220, hit: 0.04, block: 0.02, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 52, name: '天雷战魂', mapId: 9, hp: 7800, attack: 428, skill: 306, defense: 38, speed: 0.7, critRate: 0.12, critDmg: 1.65, dodge: 0.05, expReward: 600, stoneReward: 380, hit: 0.06, block: 0.03, thorns: 0.02, lifeSteal: 0.02, fortune: 0, controlImmune: 0, penetrate: 0.03, healAmplify: 0, passives: [{ name: '崔金断玉', rarity: '紫色' }], activeSkills: [{ name: '玄雷天诀', rarity: '蓝色' }] },
  { id: 53, name: '天雷战魂', mapId: 9, hp: 7800, attack: 428, skill: 306, defense: 38, speed: 0.7, critRate: 0.12, critDmg: 1.65, dodge: 0.05, expReward: 600, stoneReward: 380, hit: 0.06, block: 0.03, thorns: 0.02, lifeSteal: 0.02, fortune: 0, controlImmune: 0, penetrate: 0.03, healAmplify: 0, passives: [{ name: '崔金断玉', rarity: '紫色' }], activeSkills: [{ name: '玄雷天诀', rarity: '蓝色' }] },
  { id: 54, name: '雷公残灵', mapId: 9, hp: 13000, attack: 630, skill: 450, defense: 50, speed: 1.2, critRate: 0.20, critDmg: 1.8, dodge: 0.10, expReward: 1100, stoneReward: 700, hit: 0.08, block: 0.05, thorns: 0.03, lifeSteal: 0.03, fortune: 0, controlImmune: 0, penetrate: 0.05, healAmplify: 0, passives: [{ name: '破甲秘术', rarity: '金色' }, { name: '万剑朝宗', rarity: '紫色' }, { name: '崔金断玉', rarity: '蓝色' }], activeSkills: [{ name: '玄雷天诀', rarity: '紫色' }] },

  // ══════ 地图10 金阙药宫（仙尊 · 金色丹药）══════
  { id: 55, name: '金甲丹侍', mapId: 10, hp: 6000, attack: 360, skill: 252, defense: 42, speed: 0.7, critRate: 0.10, critDmg: 1.6, dodge: 0.05, expReward: 550, stoneReward: 380, hit: 0.04, block: 0.02, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 56, name: '金甲丹侍', mapId: 10, hp: 6000, attack: 360, skill: 252, defense: 42, speed: 0.7, critRate: 0.10, critDmg: 1.6, dodge: 0.05, expReward: 550, stoneReward: 380, hit: 0.04, block: 0.02, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 57, name: '金甲丹侍', mapId: 10, hp: 6000, attack: 360, skill: 252, defense: 42, speed: 0.7, critRate: 0.10, critDmg: 1.6, dodge: 0.05, expReward: 550, stoneReward: 380, hit: 0.04, block: 0.02, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 58, name: '药宫护法', mapId: 10, hp: 9000, attack: 540, skill: 383, defense: 55, speed: 0.6, critRate: 0.12, critDmg: 1.65, dodge: 0.05, expReward: 900, stoneReward: 600, hit: 0.07, block: 0.04, thorns: 0.02, lifeSteal: 0.02, fortune: 0, controlImmune: 0, penetrate: 0.04, healAmplify: 0, passives: [{ name: '玄甲真经', rarity: '紫色' }], activeSkills: [{ name: '玄雷天诀', rarity: '紫色' }] },
  { id: 59, name: '药宫护法', mapId: 10, hp: 9000, attack: 540, skill: 383, defense: 55, speed: 0.6, critRate: 0.12, critDmg: 1.65, dodge: 0.05, expReward: 900, stoneReward: 600, hit: 0.07, block: 0.04, thorns: 0.02, lifeSteal: 0.02, fortune: 0, controlImmune: 0, penetrate: 0.04, healAmplify: 0, passives: [{ name: '玄甲真经', rarity: '紫色' }], activeSkills: [{ name: '玄雷天诀', rarity: '紫色' }] },
  { id: 60, name: '丹药化灵', mapId: 10, hp: 15000, attack: 765, skill: 563, defense: 65, speed: 1.2, critRate: 0.20, critDmg: 1.85, dodge: 0.14, expReward: 1600, stoneReward: 1100, hit: 0.10, block: 0.06, thorns: 0.04, lifeSteal: 0.04, fortune: 0, controlImmune: 0, penetrate: 0.06, healAmplify: 0, passives: [{ name: '五气朝元', rarity: '金色' }, { name: '回春要术', rarity: '紫色' }, { name: '金钟神笈', rarity: '紫色' }], activeSkills: [{ name: '焚焱天诀', rarity: '紫色' }] },

  // ══════ 地图11 太古遗迹（圣尊 · 红色装备）══════
  { id: 61, name: '遗迹石龙', mapId: 11, hp: 8000, attack: 550, skill: 390, defense: 60, speed: 0.6, critRate: 0.10, critDmg: 1.65, dodge: 0.04, expReward: 900, stoneReward: 650, hit: 0.05, block: 0.03, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 62, name: '遗迹石龙', mapId: 11, hp: 8000, attack: 550, skill: 390, defense: 60, speed: 0.6, critRate: 0.10, critDmg: 1.65, dodge: 0.04, expReward: 900, stoneReward: 650, hit: 0.05, block: 0.03, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 63, name: '遗迹石龙', mapId: 11, hp: 8000, attack: 550, skill: 390, defense: 60, speed: 0.6, critRate: 0.10, critDmg: 1.65, dodge: 0.04, expReward: 900, stoneReward: 650, hit: 0.05, block: 0.03, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 64, name: '魂火幽影', mapId: 11, hp: 12000, attack: 850, skill: 625, defense: 55, speed: 1.5, critRate: 0.20, critDmg: 1.85, dodge: 0.16, expReward: 1500, stoneReward: 1050, hit: 0.10, block: 0.06, thorns: 0.03, lifeSteal: 0.03, fortune: 0, controlImmune: 0, penetrate: 0.05, healAmplify: 0, passives: [{ name: '太阴冥咒', rarity: '金色' }], activeSkills: [{ name: '焚焱天诀', rarity: '金色' }] },
  { id: 65, name: '魂火幽影', mapId: 11, hp: 12000, attack: 850, skill: 625, defense: 55, speed: 1.5, critRate: 0.20, critDmg: 1.85, dodge: 0.16, expReward: 1500, stoneReward: 1050, hit: 0.10, block: 0.06, thorns: 0.03, lifeSteal: 0.03, fortune: 0, controlImmune: 0, penetrate: 0.05, healAmplify: 0, passives: [{ name: '太阴冥咒', rarity: '金色' }], activeSkills: [{ name: '焚焱天诀', rarity: '金色' }] },
  { id: 66, name: '古兽残魂王', mapId: 11, hp: 20000, attack: 1200, skill: 875, defense: 90, speed: 1.0, critRate: 0.22, critDmg: 1.9, dodge: 0.10, expReward: 2800, stoneReward: 2000, hit: 0.15, block: 0.08, thorns: 0.05, lifeSteal: 0.05, fortune: 0, controlImmune: 0, penetrate: 0.08, healAmplify: 0, passives: [{ name: '崔金断玉', rarity: '红色' }, { name: '万剑朝宗', rarity: '金色' }, { name: '法天象地', rarity: '金色' }], activeSkills: [{ name: '玄雷天诀', rarity: '金色' }] },

  // ══════ 地图12 混沌药墟（道尊 · 红色丹药）══════
  { id: 67, name: '混沌药灵', mapId: 12, hp: 8500, attack: 625, skill: 450, defense: 65, speed: 1.0, critRate: 0.12, critDmg: 1.7, dodge: 0.06, expReward: 1000, stoneReward: 700, hit: 0.06, block: 0.03, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 68, name: '混沌药灵', mapId: 12, hp: 8500, attack: 625, skill: 450, defense: 65, speed: 1.0, critRate: 0.12, critDmg: 1.7, dodge: 0.06, expReward: 1000, stoneReward: 700, hit: 0.06, block: 0.03, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 69, name: '混沌药灵', mapId: 12, hp: 8500, attack: 625, skill: 450, defense: 65, speed: 1.0, critRate: 0.12, critDmg: 1.7, dodge: 0.06, expReward: 1000, stoneReward: 700, hit: 0.06, block: 0.03, thorns: 0, lifeSteal: 0, fortune: 0, controlImmune: 0, penetrate: 0, healAmplify: 0, passives: [], activeSkills: [] },
  { id: 70, name: '药墟丹魔', mapId: 12, hp: 13500, attack: 975, skill: 700, defense: 80, speed: 1.2, critRate: 0.18, critDmg: 1.8, dodge: 0.10, expReward: 1800, stoneReward: 1300, hit: 0.12, block: 0.06, thorns: 0.04, lifeSteal: 0.04, fortune: 0, controlImmune: 0, penetrate: 0.06, healAmplify: 0, passives: [{ name: '五气朝元', rarity: '金色' }], activeSkills: [{ name: '焚焱天诀', rarity: '金色' }] },
  { id: 71, name: '药墟丹魔', mapId: 12, hp: 13500, attack: 975, skill: 700, defense: 80, speed: 1.2, critRate: 0.18, critDmg: 1.8, dodge: 0.10, expReward: 1800, stoneReward: 1300, hit: 0.12, block: 0.06, thorns: 0.04, lifeSteal: 0.04, fortune: 0, controlImmune: 0, penetrate: 0.06, healAmplify: 0, passives: [{ name: '五气朝元', rarity: '金色' }], activeSkills: [{ name: '焚焱天诀', rarity: '金色' }] },
  { id: 72, name: '道蕴药兽', mapId: 12, hp: 22000, attack: 1400, skill: 1000, defense: 100, speed: 1.5, critRate: 0.28, critDmg: 2.0, dodge: 0.18, expReward: 3200, stoneReward: 2400, hit: 0.16, block: 0.10, thorns: 0.06, lifeSteal: 0.06, fortune: 0, controlImmune: 0, penetrate: 0.10, healAmplify: 0, passives: [{ name: '五气朝元', rarity: '红色' }, { name: '破甲秘术', rarity: '金色' }, { name: '回春要术', rarity: '金色' }], activeSkills: [{ name: '焚焱天诀', rarity: '红色' }] },

  // ══════ 地图14 混沌深渊（道尊 · 圣墟）══════
  { id: 79, name: '深渊魔卒', mapId: 14, hp: 32000, attack: 760, skill: 560, defense: 130, speed: 0.9, critRate: 0.18, critDmg: 1.8, dodge: 0.12, expReward: 5500, stoneReward: 3200, hit: 0.12, block: 0.08, thorns: 0.04, lifeSteal: 0.03, fortune: 0, controlImmune: 0, penetrate: 0.05, healAmplify: 0, passives: [{ name: '金钟神笈', rarity: '金色' }], activeSkills: [] },
  { id: 80, name: '深渊魔卒', mapId: 14, hp: 32000, attack: 760, skill: 560, defense: 130, speed: 0.9, critRate: 0.18, critDmg: 1.8, dodge: 0.12, expReward: 5500, stoneReward: 3200, hit: 0.12, block: 0.08, thorns: 0.04, lifeSteal: 0.03, fortune: 0, controlImmune: 0, penetrate: 0.05, healAmplify: 0, passives: [{ name: '金钟神笈', rarity: '金色' }], activeSkills: [] },
  { id: 81, name: '深渊魔卒', mapId: 14, hp: 32000, attack: 760, skill: 560, defense: 130, speed: 0.9, critRate: 0.18, critDmg: 1.8, dodge: 0.12, expReward: 5500, stoneReward: 3200, hit: 0.12, block: 0.08, thorns: 0.04, lifeSteal: 0.03, fortune: 0, controlImmune: 0, penetrate: 0.05, healAmplify: 0, passives: [{ name: '金钟神笈', rarity: '金色' }], activeSkills: [] },
  { id: 82, name: '混沌魔将', mapId: 14, hp: 55000, attack: 1100, skill: 900, defense: 220, speed: 1.1, critRate: 0.22, critDmg: 2.0, dodge: 0.15, expReward: 9000, stoneReward: 5500, hit: 0.18, block: 0.12, thorns: 0.06, lifeSteal: 0.05, fortune: 0, controlImmune: 0, penetrate: 0.10, healAmplify: 0, passives: [{ name: '金钟神笈', rarity: '红色' }, { name: '太阴冥咒', rarity: '金色' }], activeSkills: [{ name: '焚焱天诀', rarity: '金色' }] },
  { id: 83, name: '混沌魔将', mapId: 14, hp: 55000, attack: 1100, skill: 900, defense: 220, speed: 1.1, critRate: 0.22, critDmg: 2.0, dodge: 0.15, expReward: 9000, stoneReward: 5500, hit: 0.18, block: 0.12, thorns: 0.06, lifeSteal: 0.05, fortune: 0, controlImmune: 0, penetrate: 0.10, healAmplify: 0, passives: [{ name: '金钟神笈', rarity: '红色' }, { name: '太阴冥咒', rarity: '金色' }], activeSkills: [{ name: '焚焱天诀', rarity: '金色' }] },
  { id: 78, name: '圣墟之主·混', mapId: 14, hp: 100000, attack: 1600, skill: 1200, defense: 350, speed: 1.5, critRate: 0.30, critDmg: 2.5, dodge: 0.20, expReward: 20000, stoneReward: 12000, hit: 0.25, block: 0.18, thorns: 0.10, lifeSteal: 0.08, fortune: 0, controlImmune: 0, penetrate: 0.15, healAmplify: 0, passives: [{ name: '五气朝元', rarity: '红色' }, { name: '玄甲真经', rarity: '红色' }, { name: '回春要术', rarity: '金色' }], activeSkills: [{ name: '焚焱天诀', rarity: '红色' }] },
  { id: 84, name: '深渊之主·沌', mapId: 14, hp: 120000, attack: 1800, skill: 1400, defense: 400, speed: 1.6, critRate: 0.32, critDmg: 2.5, dodge: 0.22, expReward: 22000, stoneReward: 15000, hit: 0.28, block: 0.20, thorns: 0.12, lifeSteal: 0.10, fortune: 0, controlImmune: 0, penetrate: 0.18, healAmplify: 0, passives: [{ name: '五气朝元', rarity: '红色' }, { name: '回春要术', rarity: '红色' }, { name: '化血魔功', rarity: '金色' }], activeSkills: [{ name: '玄雷天诀', rarity: '红色' }] },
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

// ══════════════════════════════════════════════
// Tier-based equipment system
// Each set theme = 1 tier. T1(粗布)=1 affix, T2(青铜)=2, ..., T7(混沌)=7.
// Quality within a tier provides modest stat/set scaling (white=1.0 → colorful=1.4).
// Cross-tier progression: ~1.4x per tier so T1 colorful ≈ T2 white.
// ══════════════════════════════════════════════

// Quality multipliers — applied to tier base stats for white quality
const QUALITY_MULTIPLIERS: Record<string, { stat: number; set: number; affix: number }> = {
  '白色': { stat: 1.00, set: 1.00, affix: 1.00 },
  '绿色': { stat: 1.12, set: 1.12, affix: 1.15 },
  '蓝色': { stat: 1.25, set: 1.25, affix: 1.30 },
  '紫色': { stat: 1.40, set: 1.40, affix: 1.50 },
  '金色': { stat: 1.60, set: 1.60, affix: 1.70 },
  '红色': { stat: 1.85, set: 1.85, affix: 2.00 },
  '彩色': { stat: 2.20, set: 2.20, affix: 2.50 },
};

// Tier base configs (white quality base — multiplied by quality later in buildEquipmentSets)
// Index matches SET_THEMES: 0=粗布(T1) … 6=混沌(T7)
const TIER_BASE_CONFIG: Array<{
  slots: Record<string, { attack?: number; skill?: number; defense?: number; hp?: number }>;
  setBonus: { 2: Record<string, number>; 4: Record<string, number>; 6: Record<string, number>; 8: Record<string, number> };
  affixRange: [number, number];
}> = [
  // T1 — 粗布套装（1 词条）
  {
    slots: {
      '武器': { attack: 10 }, '头部': { defense: 2 }, '胸部': { defense: 3 },
      '手部': { defense: 2 }, '腿部': { defense: 2 }, '脚部': { defense: 2 },
      '法器': { skill: 7 }, '披风': { hp: 15 },
    },
    setBonus: {
      2: { hp: 80 },
      4: { attack: 12, defense: 5 },
      6: { skill: 10 },
      8: { attack: 15, hp: 100 },
    },
    affixRange: [1, 5],
  },
  // T2 — 青铜套装（2 词条）
  {
    slots: {
      '武器': { attack: 14 }, '头部': { defense: 3 }, '胸部': { defense: 4 },
      '手部': { defense: 3 }, '腿部': { defense: 3 }, '脚部': { defense: 3 },
      '法器': { skill: 10 }, '披风': { hp: 22 },
    },
    setBonus: {
      2: { hp: 110, defense: 3 },
      4: { attack: 18, critRate: 1 },
      6: { skill: 15 },
      8: { skill: 20, defense: 6 },
    },
    affixRange: [2, 9],
  },
  // T3 — 精钢套装（3 词条）
  {
    slots: {
      '武器': { attack: 20 }, '头部': { defense: 4 }, '胸部': { defense: 6 },
      '手部': { defense: 5 }, '腿部': { defense: 4 }, '脚部': { defense: 4 },
      '法器': { skill: 14 }, '披风': { hp: 32 },
    },
    setBonus: {
      2: { hp: 150, defense: 5 },
      4: { attack: 25, critRate: 1.5 },
      6: { skill: 22, critDmg: 5 },
      8: { attack: 32, critDmg: 6 },
    },
    affixRange: [4, 16],
  },
  // T4 — 玄铁套装（4 词条）
  {
    slots: {
      '武器': { attack: 28 }, '头部': { defense: 6 }, '胸部': { defense: 9 },
      '手部': { defense: 7 }, '腿部': { defense: 6 }, '脚部': { defense: 6 },
      '法器': { skill: 20 }, '披风': { hp: 46 },
    },
    setBonus: {
      2: { hp: 200, defense: 7 },
      4: { attack: 34, critRate: 2 },
      6: { skill: 30, critDmg: 8 },
      8: { skill: 40, critRate: 1.5, dodge: 1.5 },
    },
    affixRange: [7, 28],
  },
  // T5 — 灵玉套装（5 词条）
  {
    slots: {
      '武器': { attack: 40 }, '头部': { defense: 8 }, '胸部': { defense: 13 },
      '手部': { defense: 10 }, '腿部': { defense: 8 }, '脚部': { defense: 8 },
      '法器': { skill: 28 }, '披风': { hp: 65 },
    },
    setBonus: {
      2: { hp: 270, defense: 9 },
      4: { attack: 44, critRate: 2.5 },
      6: { skill: 40, critDmg: 12, speed: 0.03 },
      8: { hp: 270, critRate: 2, critDmg: 8 },
    },
    affixRange: [12, 46],
  },
  // T6 — 天罡套装（6 词条）
  {
    slots: {
      '武器': { attack: 56 }, '头部': { defense: 12 }, '胸部': { defense: 18 },
      '手部': { defense: 14 }, '腿部': { defense: 12 }, '脚部': { defense: 12 },
      '法器': { skill: 40 }, '披风': { hp: 92 },
    },
    setBonus: {
      2: { hp: 360, defense: 12 },
      4: { attack: 56, critRate: 3 },
      6: { skill: 50, critDmg: 16, speed: 0.04, dodge: 1.5 },
      8: { attack: 68, skill: 55, all: 0.5 },
    },
    affixRange: [20, 72],
  },
  // T7 — 混沌套装（7 词条）
  {
    slots: {
      '武器': { attack: 80 }, '头部': { defense: 17 }, '胸部': { defense: 25 },
      '手部': { defense: 20 }, '腿部': { defense: 17 }, '脚部': { defense: 17 },
      '法器': { skill: 56 }, '披风': { hp: 130 },
    },
    setBonus: {
      2: { hp: 480, defense: 15 },
      4: { attack: 70, critRate: 4 },
      6: { skill: 60, critDmg: 22, speed: 0.05, dodge: 2.5, all: 0.5 },
      8: { all: 1.5, speed: 0.04, lifeSteal: 1, block: 1 },
    },
    affixRange: [30, 100],
  },
];

// 7 set themes — only used for naming
export const SET_THEMES = ['粗布套装', '青铜套装', '精钢套装', '玄铁套装', '灵玉套装', '天罡套装', '混沌套装'] as const;
export type SetTheme = typeof SET_THEMES[number];

export interface EquipmentSetConfig {
  name: string;
  quality: string;
  slots: Record<string, { attack?: number; skill?: number; defense?: number; hp?: number; dodge?: number; lifeSteal?: number; controlImmune?: number }>;
  setBonus: {
    2: Record<string, number>;
    4: Record<string, number>;
    6: Record<string, number>;
    8: Record<string, number>;
  };
  affixCount: number;
  affixRange: [number, number];
}

/**
 * Strip quality suffix from a composite setName like "粗布套装·白色" → "粗布套装"
 */
export function stripSetQuality(name: string): string {
  const idx = name.indexOf('·');
  return idx > 0 ? name.slice(0, idx) : name;
}

/**
 * Build the full 49-entry EQUIPMENT_SETS map.
 * Key format: "粗布套装·白色" (theme + quality)
 * Each tier has 7 quality variants. Quality provides a small multiplier on base values.
 * affixCount = tierIndex + 1 (T1=1, T2=2, ..., T7=7).
 * Also adds backward-compatible bare keys like "粗布套装" → theme's white-quality variant.
 */
function buildEquipmentSets(): Record<string, EquipmentSetConfig> {
  const qualities = Object.keys(QUALITY_MULTIPLIERS);
  const sets: Record<string, EquipmentSetConfig> = {};
  for (let ti = 0; ti < SET_THEMES.length; ti++) {
    const theme = SET_THEMES[ti];
    const tierCfg = TIER_BASE_CONFIG[ti];
    for (let qi = 0; qi < qualities.length; qi++) {
      const quality = qualities[qi];
      const qm = QUALITY_MULTIPLIERS[quality];
      const key = `${theme}·${quality}`;

      // Apply quality multiplier to slot base stats
      const slots: Record<string, any> = {};
      for (const [slot, attrs] of Object.entries(tierCfg.slots)) {
        const multiplied: Record<string, number> = {};
        for (const [attr, val] of Object.entries(attrs)) {
          multiplied[attr] = Math.max(1, Math.round(val * qm.stat));
        }
        slots[slot] = multiplied;
      }

      // Apply quality multiplier to set bonuses
      const setBonus: EquipmentSetConfig['setBonus'] = { 2: {}, 4: {}, 6: {}, 8: {} };
      const sbKeys: (keyof EquipmentSetConfig['setBonus'])[] = [2, 4, 6, 8];
      for (const sbKey of sbKeys) {
        const bonus = tierCfg.setBonus[sbKey];
        if (!bonus) continue;
        const multiplied: Record<string, number> = {};
        for (const [attr, val] of Object.entries(bonus)) {
          multiplied[attr] = Math.round(val * qm.set);
        }
        setBonus[sbKey] = multiplied;
      }

      // Apply quality multiplier to affix range
      const affixRange: [number, number] = [
        Math.max(1, Math.round(tierCfg.affixRange[0] * qm.affix)),
        Math.max(1, Math.round(tierCfg.affixRange[1] * qm.affix)),
      ];

      sets[key] = {
        name: key,
        quality,
        slots,
        setBonus,
        affixCount: ti + 1, // T1=1, T2=2, ..., T7=7
        affixRange,
      };
    }
    // Backward compat: bare theme name → white quality
    const whiteKey = `${theme}·白色`;
    if (sets[whiteKey]) {
      sets[theme] = { ...sets[whiteKey], name: theme };
    }
  }
  return sets;
}

export const EQUIPMENT_SETS = buildEquipmentSets();

// Map ID → fixed set theme (only equipment-dropping maps are listed)
export const MAP_SET_THEME: Record<number, string> = {
  1: '粗布套装',
  3: '青铜套装',
  5: '精钢套装',
  7: '玄铁套装',
  9: '灵玉套装',
  11: '天罡套装',
  14: '混沌套装',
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
      '紫色': { multiplier: 1.10, hits: 3, cooldown: 6 },
      '金色': { multiplier: 1.25, hits: 3, cooldown: 5 },
      '红色': { multiplier: 1.50, hits: 4, cooldown: 5 },
      '彩色': { multiplier: 1.70, hits: 4, cooldown: 4 },
    },
  },
  '焚焱天诀': {
    name: '焚焱天诀',
    type: 'active' as const,
    description: '对全体目标造成120%技能伤害并点燃4秒，彩色品质附加禁疗',
    damageByRarity: {
      '白色': { multiplier: 1.20, burnDps: 0.02, burnDuration: 4, cooldown: 9 },
      '绿色': { multiplier: 1.20, burnDps: 0.025, burnDuration: 4, cooldown: 8 },
      '蓝色': { multiplier: 1.20, burnDps: 0.03, burnDuration: 4, cooldown: 7 },
      '紫色': { multiplier: 1.20, burnDps: 0.035, burnDuration: 4, cooldown: 6 },
      '金色': { multiplier: 1.20, burnDps: 0.04, burnDuration: 4, cooldown: 5 },
      '红色': { multiplier: 1.20, burnDps: 0.05, burnDuration: 4, cooldown: 4 },
      '彩色': { multiplier: 1.20, burnDps: 0.06, burnDuration: 4, cooldown: 3 },
    },
  },
  '玄冰天诀': {
    name: '玄冰天诀',
    type: 'active' as const,
    description: '对敌人造成伤害并附加寒蚀效果，降低攻速并使其受到伤害增加',
    damageByRarity: {
      '白色': { multiplier: 1.00, slowPct: 0.10, vulnPct: 0.05, debuffDuration: 4, cooldown: 10 },
      '绿色': { multiplier: 1.10, slowPct: 0.15, vulnPct: 0.07, debuffDuration: 4, cooldown: 9 },
      '蓝色': { multiplier: 1.20, slowPct: 0.20, vulnPct: 0.09, debuffDuration: 4, cooldown: 8 },
      '紫色': { multiplier: 1.30, slowPct: 0.25, vulnPct: 0.12, debuffDuration: 4, cooldown: 7 },
      '金色': { multiplier: 1.40, slowPct: 0.30, vulnPct: 0.15, debuffDuration: 4, cooldown: 6 },
      '红色': { multiplier: 1.50, slowPct: 0.35, vulnPct: 0.18, debuffDuration: 4, cooldown: 5 },
      '彩色': { multiplier: 1.60, slowPct: 0.40, vulnPct: 0.22, debuffDuration: 4, cooldown: 4 },
    },
  },
  '厚土天诀': {
    name: '厚土天诀',
    type: 'active' as const,
    description: '对敌人造成伤害并获得基于最大气血的护盾',
    damageByRarity: {
      '白色': { multiplier: 0.80, shieldPct: 0.08, cooldown: 10 },
      '绿色': { multiplier: 0.90, shieldPct: 0.10, cooldown: 9 },
      '蓝色': { multiplier: 1.00, shieldPct: 0.12, cooldown: 8 },
      '紫色': { multiplier: 1.10, shieldPct: 0.15, cooldown: 7 },
      '金色': { multiplier: 1.20, shieldPct: 0.18, cooldown: 6 },
      '红色': { multiplier: 1.30, shieldPct: 0.22, cooldown: 5 },
      '彩色': { multiplier: 1.40, shieldPct: 0.25, cooldown: 4 },
    },
  },
  '金刚天诀': {
    name: '金刚天诀',
    type: 'active' as const,
    description: '对敌人造成无视部分防御的伤害，对低气血目标造成额外斩杀伤害',
    damageByRarity: {
      '白色': { multiplier: 1.00, ignoreDefPct: 0.15, executeThresh: 0.15, executeBonus: 0.20, cooldown: 9 },
      '绿色': { multiplier: 1.10, ignoreDefPct: 0.20, executeThresh: 0.18, executeBonus: 0.25, cooldown: 8 },
      '蓝色': { multiplier: 1.20, ignoreDefPct: 0.25, executeThresh: 0.20, executeBonus: 0.30, cooldown: 7 },
      '紫色': { multiplier: 1.30, ignoreDefPct: 0.30, executeThresh: 0.22, executeBonus: 0.35, cooldown: 6 },
      '金色': { multiplier: 1.40, ignoreDefPct: 0.35, executeThresh: 0.25, executeBonus: 0.40, cooldown: 5 },
      '红色': { multiplier: 1.50, ignoreDefPct: 0.40, executeThresh: 0.28, executeBonus: 0.45, cooldown: 4 },
      '彩色': { multiplier: 1.60, ignoreDefPct: 0.50, executeThresh: 0.30, executeBonus: 0.50, cooldown: 3 },
    },
  },
  '青木天诀': {
    name: '青木天诀',
    type: 'active' as const,
    description: '对敌人造成伤害并恢复自身气血，附加持续恢复效果',
    damageByRarity: {
      '白色': { multiplier: 0.80, healPct: 0.05, hotPct: 0.01, hotDuration: 4, cooldown: 10 },
      '绿色': { multiplier: 0.85, healPct: 0.06, hotPct: 0.012, hotDuration: 4, cooldown: 9 },
      '蓝色': { multiplier: 0.90, healPct: 0.07, hotPct: 0.015, hotDuration: 4, cooldown: 8 },
      '紫色': { multiplier: 0.95, healPct: 0.08, hotPct: 0.018, hotDuration: 4, cooldown: 7 },
      '金色': { multiplier: 1.00, healPct: 0.10, hotPct: 0.02, hotDuration: 4, cooldown: 6 },
      '红色': { multiplier: 1.05, healPct: 0.12, hotPct: 0.025, hotDuration: 4, cooldown: 5 },
      '彩色': { multiplier: 1.10, healPct: 0.15, hotPct: 0.03, hotDuration: 4, cooldown: 4 },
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
      '白色': { hpCostPct: 0.005, atkSpeedPct: 0.10 },
      '绿色': { hpCostPct: 0.007, atkSpeedPct: 0.15 },
      '蓝色': { hpCostPct: 0.010, atkSpeedPct: 0.20 },
      '紫色': { hpCostPct: 0.012, atkSpeedPct: 0.25 },
      '金色': { hpCostPct: 0.015, atkSpeedPct: 0.30 },
      '红色': { hpCostPct: 0.018, atkSpeedPct: 0.35 },
      '彩色': { hpCostPct: 0.020, atkSpeedPct: 0.40 },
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

// Unique skill IDs for database — shared across DropService, ShopService, etc.
export const SKILL_ID_MAP: Record<string, number> = {
  '玄雷天诀': 1, '焚焱天诀': 2, '太阴冥咒': 3, '玄甲真经': 4,
  '五气朝元': 5, '吸星大法': 6, '金钟神笈': 7, '回春要术': 8,
  '化血魔功': 9, '崔金断玉': 10, '万剑朝宗': 11, '法天象地': 12,
  '破甲秘术': 13, '普渡众仙': 14, '仁心真经': 15, '五色神诀': 16,
  '御火秘典': 17, '玄冰天诀': 18, '厚土天诀': 19, '金刚天诀': 20,
  '青木天诀': 21,
};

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
  hit?: number;
  block?: number;
  thorns?: number;
  lifeSteal?: number;
  penetrate?: number;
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
  hit: 0,
  block: 0,
  thorns: 0,
  lifeSteal: 0,
  fortune: 0,
  controlImmune: 0,
  penetrate: 0,
  healAmplify: 0,
  expReward: 150,
  stoneReward: 80,
};

// Passive skill pool for tower monsters (common ones used by existing monsters)
export const TOWER_MONSTER_PASSIVE_POOL = [
  '太阴冥咒', '玄甲真经', '五气朝元', '金钟神笈',
  '回春要术', '崔金断玉', '万剑朝宗', '破甲秘术',
  '法天象地', '仁心真经',
];

// ══════════════════════════════════════════════
// 技能树配置
// ══════════════════════════════════════════════

export const SKILL_TREE_BRANCHES = ['combat', 'farm', 'alchemy', 'cultivation'] as const;
export type SkillTreeBranch = typeof SKILL_TREE_BRANCHES[number];

export const SKILL_TREE_MAX_LEVEL = 12;

export const SKILL_TREE_LABELS: Record<SkillTreeBranch, { name: string; description: string }> = {
  combat: { name: '斗战', description: '每级加成递增，普攻伤害+1%→+7%、技能伤害+1%→+7%、暴击率+0.5%→+2%、暴击伤害+2%→+8%' },
  farm: { name: '灵植', description: '灵田产量+3%→+16%（逐级递增）' },
  alchemy: { name: '丹道', description: '炼丹产量+3%→+16%（逐级递增）' },
  cultivation: { name: '修炼', description: '修炼速度+3%→+16%（逐级递增）' },
};

// 每层节点加成（12层，索引0=第1层，索引11=第12层）
export const SKILL_TREE_EFFECTS: Record<SkillTreeBranch, Record<string, number>[]> = {
  combat: [
    { attack: 1, skill: 1, critRate: 0.5, critDmg: 2 },
    { attack: 1.5, skill: 1.5, critRate: 0.5, critDmg: 3 },
    { attack: 2, skill: 2, critRate: 0.5, critDmg: 3 },
    { attack: 2.5, skill: 2.5, critRate: 1, critDmg: 4 },
    { attack: 3, skill: 3, critRate: 1, critDmg: 4 },
    { attack: 3.5, skill: 3.5, critRate: 1, critDmg: 5 },
    { attack: 4, skill: 4, critRate: 1, critDmg: 5 },
    { attack: 4.5, skill: 4.5, critRate: 1, critDmg: 6 },
    { attack: 5, skill: 5, critRate: 1.5, critDmg: 6 },
    { attack: 5.5, skill: 5.5, critRate: 1.5, critDmg: 7 },
    { attack: 6, skill: 6, critRate: 1.5, critDmg: 7 },
    { attack: 7, skill: 7, critRate: 2, critDmg: 8 },
  ],
  farm: [
    { farmYield: 0.03 }, { farmYield: 0.04 }, { farmYield: 0.05 }, { farmYield: 0.06 },
    { farmYield: 0.07 }, { farmYield: 0.08 }, { farmYield: 0.09 }, { farmYield: 0.10 },
    { farmYield: 0.11 }, { farmYield: 0.12 }, { farmYield: 0.14 }, { farmYield: 0.16 },
  ],
  alchemy: [
    { alchemyYield: 0.03 }, { alchemyYield: 0.04 }, { alchemyYield: 0.05 }, { alchemyYield: 0.06 },
    { alchemyYield: 0.07 }, { alchemyYield: 0.08 }, { alchemyYield: 0.09 }, { alchemyYield: 0.10 },
    { alchemyYield: 0.11 }, { alchemyYield: 0.12 }, { alchemyYield: 0.14 }, { alchemyYield: 0.16 },
  ],
  cultivation: [
    { cultivationSpeed: 0.03 }, { cultivationSpeed: 0.04 }, { cultivationSpeed: 0.05 }, { cultivationSpeed: 0.06 },
    { cultivationSpeed: 0.07 }, { cultivationSpeed: 0.08 }, { cultivationSpeed: 0.09 }, { cultivationSpeed: 0.10 },
    { cultivationSpeed: 0.11 }, { cultivationSpeed: 0.12 }, { cultivationSpeed: 0.14 }, { cultivationSpeed: 0.16 },
  ],
};

// 重置技能树所需的丹药
export const SKILL_TREE_RESET_PILL = '忘尘丹';

export const PILL_CONFIG: Record<string, {
  name: string;
  type: '持续' | '即时' | '特殊';
  description: string;
  effect: Record<string, number>;
  duration?: number; // seconds
}> = {
  '突破丹': { name: '突破丹', type: '特殊', description: '提高突破概率，每颗+5%成功率', effect: { breakthroughRate: 0.05 } },
  '疏经丹': { name: '疏经丹', type: '持续', description: '增加20%修为获取速度', effect: { expBoost: 0.20 }, duration: 3600 },
  '活血丹': { name: '活血丹', type: '持续', description: '战斗中每秒恢复1%最大气血', effect: { hpRegen: 0.01 }, duration: 3600 },
  '攻法丹': { name: '攻法丹', type: '持续', description: '增加10%普攻伤害和技能伤害', effect: { attackBoost: 0.10, skillBoost: 0.10 }, duration: 3600 },
  '防法丹': { name: '防法丹', type: '持续', description: '受到的所有伤害减少10%', effect: { defenseBoost: 0.10 }, duration: 3600 },
  '龙涎丹': { name: '龙涎丹', type: '持续', description: '在血量掉到10%自动恢复30%最大气血', effect: { reviveHpPct: 0.30 }, duration: 3600 },
  '浩元丹': { name: '浩元丹', type: '持续', description: '在血量掉到10%自动恢复100%最大气血', effect: { reviveHpPct: 1.0 }, duration: 3600 },
  '云虚丹': { name: '云虚丹', type: '即时', description: '获得500000修为值', effect: { expGain: 500000 } },
  '玄清丹': { name: '玄清丹', type: '即时', description: '获得升至下一级所需经验的60%', effect: { expToNext: 0.6 } },
  '金鼎丹': { name: '金鼎丹', type: '持续', description: '战斗中获得护盾，护盾值为最大气血的20%', effect: { shieldBattlePct: 0.20 }, duration: 3600 },
  '辟邪丹': { name: '辟邪丹', type: '持续', description: '开局损失30%当前气血，增加20%普攻伤害', effect: { battleHpCostPct: 0.30, battleAtkBoostPct: 0.20 }, duration: 3600 },
  '体力丹': { name: '体力丹', type: '即时', description: '恢复50体力', effect: { staminaGain: 50 } },
  '混元丹': { name: '混元丹', type: '即时', description: '永久提升10%最大气血', effect: { maxHpPermanentPct: 0.10 } },
  '涅槃丹': { name: '涅槃丹', type: '持续', description: '战斗中被击败时以100%气血复活（每场限一次）', effect: { reviveFullPct: 1.0, reviveOnce: 1 }, duration: 3600 },
  '鸿蒙丹': { name: '鸿蒙丹', type: '持续', description: '战斗中获得25%全属性加成', effect: { allStatsBoostPct: 0.25 }, duration: 3600 },
  '忘尘丹': { name: '忘尘丹', type: '特殊', description: '重置技能树，返还所有技能点', effect: {} },
};

// ============ 灵田系统 ============

export interface FarmHerbConfig {
  id: string;
  name: string;
  rarity: number;       // 0-6, 对应 白绿蓝紫金红彩
  growthTime: number;   // 生长时间（秒）
  expReward: number;    // 收获时获得的农场经验
}

export const FARM_HERBS: FarmHerbConfig[] = [
  // 白色（解锁等级 1）— 1小时
  { id: 'herb_ninglu',  name: '凝露草',  rarity: 0, growthTime: 3600,  expReward: 10 },
  { id: 'herb_qingtong', name: '青铜叶',  rarity: 0, growthTime: 3600,  expReward: 8 },
  // 绿色（解锁等级 5）— 2小时
  { id: 'herb_xuecan',  name: '血玉参',  rarity: 1, growthTime: 7200,  expReward: 15 },
  { id: 'herb_qingling', name: '青灵藤',  rarity: 1, growthTime: 7200,  expReward: 12 },
  // 蓝色（解锁等级 10）— 3小时
  { id: 'herb_ziwen',   name: '紫纹花',  rarity: 2, growthTime: 10800, expReward: 20 },
  { id: 'herb_bingjing', name: '冰晶草',  rarity: 2, growthTime: 10800, expReward: 18 },
  // 紫色（解锁等级 15）— 4小时
  { id: 'herb_qiannian', name: '千年灵芝', rarity: 3, growthTime: 14400, expReward: 30 },
  { id: 'herb_longxu',  name: '龙须藤',  rarity: 3, growthTime: 14400, expReward: 27 },
  // 金色（解锁等级 20）— 5小时
  { id: 'herb_jinwen',  name: '金纹果',  rarity: 4, growthTime: 18000, expReward: 40 },
  { id: 'herb_tianyuan', name: '天元花',  rarity: 4, growthTime: 18000, expReward: 36 },
  // 红色（解锁等级 25）— 6小时
  { id: 'herb_longxue', name: '龙血芝',  rarity: 5, growthTime: 21600, expReward: 50 },
  { id: 'herb_jiuyang', name: '九阳草',  rarity: 5, growthTime: 21600, expReward: 45 },
  // 彩色（解锁等级 30）— 7小时
  { id: 'herb_qicai',   name: '七彩莲',  rarity: 6, growthTime: 25200, expReward: 60 },
  { id: 'herb_xianling', name: '仙灵果',  rarity: 6, growthTime: 25200, expReward: 55 },
];

// 农场等级解锁稀有度
export const FARM_LEVEL_UNLOCKS = [
  { level: 1,  rarity: 0 },
  { level: 5,  rarity: 1 },
  { level: 10, rarity: 2 },
  { level: 15, rarity: 3 },
  { level: 20, rarity: 4 },
  { level: 25, rarity: 5 },
  { level: 30, rarity: 6 },
];

// ============ 炼丹系统 ============

// 丹药配方：每种丹药需要的草药
export interface PillRecipe {
  pillName: string;
  herbName: string;
  quantity: number;
  unlockLevel: number;
}

export const PILL_RECIPES: PillRecipe[] = [
  // 白色丹药（解锁等级 1）
  { pillName: '疏经丹', herbName: '凝露草', quantity: 2, unlockLevel: 1 },
  { pillName: '活血丹', herbName: '青铜叶', quantity: 2, unlockLevel: 1 },
  // 绿色丹药（解锁等级 5）
  { pillName: '攻法丹', herbName: '血玉参', quantity: 2, unlockLevel: 5 },
  { pillName: '防法丹', herbName: '青灵藤', quantity: 2, unlockLevel: 5 },
  { pillName: '金鼎丹', herbName: '紫纹花', quantity: 2, unlockLevel: 5 },
  // 蓝色丹药（解锁等级 10）
  { pillName: '辟邪丹', herbName: '冰晶草', quantity: 2, unlockLevel: 10 },
  { pillName: '体力丹', herbName: '千年灵芝', quantity: 2, unlockLevel: 10 },
  // 紫色丹药（解锁等级 15）
  { pillName: '龙涎丹', herbName: '龙须藤', quantity: 2, unlockLevel: 15 },
  { pillName: '突破丹', herbName: '金纹果', quantity: 2, unlockLevel: 15 },
  // 金色丹药（解锁等级 20）
  { pillName: '云虚丹', herbName: '天元花', quantity: 2, unlockLevel: 20 },
  { pillName: '浩元丹', herbName: '龙血芝', quantity: 2, unlockLevel: 20 },
  // 红色丹药（解锁等级 25）
  { pillName: '玄清丹', herbName: '九阳草', quantity: 2, unlockLevel: 25 },
  { pillName: '涅槃丹', herbName: '九阳草', quantity: 2, unlockLevel: 25 },
  // 彩色丹药（解锁等级 30）
  { pillName: '混元丹', herbName: '七彩莲', quantity: 2, unlockLevel: 30 },
  { pillName: '鸿蒙丹', herbName: '仙灵果', quantity: 2, unlockLevel: 30 },
  { pillName: '忘尘丹', herbName: '七彩莲', quantity: 3, unlockLevel: 30 },
];

// 丹药固定品质（收丹时按此品质产出，不随机）
export const PILL_QUALITIES: Record<string, number> = {
  '疏经丹': 0,  // 白色
  '活血丹': 0,  // 白色
  '攻法丹': 1,  // 绿色
  '防法丹': 1,  // 绿色
  '金鼎丹': 1,  // 绿色
  '辟邪丹': 2,  // 蓝色
  '体力丹': 2,  // 蓝色
  '龙涎丹': 3,  // 紫色
  '突破丹': 3,  // 紫色
  '云虚丹': 4,  // 金色
  '浩元丹': 4,  // 金色
  '玄清丹': 5,  // 红色
  '涅槃丹': 5,  // 红色
  '混元丹': 6,  // 彩色
  '鸿蒙丹': 6,  // 彩色
  '忘尘丹': 6,  // 彩色
};

// 炼丹品质概率表[输入品质平均] = 各品质累加概率 [白色, 绿色, 蓝色, 紫色, 金色, 红色, 彩色]
// 例如输入品质0（白色草药）→ 50%白色、25%绿色、12%蓝色...
export const ALCHEMY_QUALITY_CUMULATIVE: Record<number, number[]> = {
  0: [0.50, 0.75, 0.87, 0.93, 0.96, 0.98, 1.00],
  1: [0.20, 0.60, 0.85, 0.95, 0.98, 0.99, 1.00],
  2: [0.10, 0.30, 0.70, 0.90, 0.97, 0.99, 1.00],
  3: [0.05, 0.15, 0.35, 0.75, 0.93, 0.98, 1.00],
  4: [0.03, 0.08, 0.18, 0.40, 0.80, 0.95, 1.00],
  5: [0.02, 0.05, 0.10, 0.20, 0.45, 0.85, 1.00],
  6: [0.02, 0.04, 0.07, 0.12, 0.22, 0.50, 1.00],
};

// 品质名称索引
export const ALCHEMY_QUALITY_NAMES = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色'];

// 炼制时间（秒）：品质索引 * 10分钟 + 10分钟
// 白色=10min, 绿色=20min, ..., 彩色=70min
export const ALCHEMY_REFINE_TIMES = [600, 1200, 1800, 2400, 3000, 3600, 4200];

// 炼丹等级解锁稀有度（与灵田一致）
export const ALCHEMY_LEVEL_UNLOCKS = [
  { level: 1,  rarity: 0 },
  { level: 5,  rarity: 1 },
  { level: 10, rarity: 2 },
  { level: 15, rarity: 3 },
  { level: 20, rarity: 4 },
  { level: 25, rarity: 5 },
  { level: 30, rarity: 6 },
];

// 炼丹升级所需经验
export const ALCHEMY_EXP_BASE = 180;
export const ALCHEMY_EXP_INCREMENT = 180;

// 炼丹炉初始/最大数量
export const ALCHEMY_INITIAL_FURNACES = 1;
export const ALCHEMY_MAX_FURNACES = 12;

// 购买炼丹炉费用
export const ALCHEMY_FURNACE_BASE_COST = 1000;
export const ALCHEMY_FURNACE_COST_INCREMENT = 500;
export const ALCHEMY_FURNACE_MAX_COST = 6000;

// 炼丹经验奖励（基于草药品质）
export const ALCHEMY_EXP_REWARDS = [15, 20, 28, 38, 50, 65, 85];

// 农场升级所需经验（等级n升到n+1所需经验 = base + n * increment）
export const FARM_EXP_BASE = 180;
export const FARM_EXP_INCREMENT = 180;

// 农场初始地块数 / 最大地块数
export const FARM_INITIAL_PLOTS = 1;
export const FARM_MAX_PLOTS = 12;

// 扩地费用基数
export const FARM_EXPAND_BASE_COST = 500;
export const FARM_EXPAND_COST_INCREMENT = 300;
export const FARM_EXPAND_MAX_COST = 3500;

// 扩地灵铁消耗
export const FARM_EXPAND_CARBON_BASE_COST = 10;
export const FARM_EXPAND_CARBON_COST_INCREMENT = 5;
export const FARM_EXPAND_CARBON_MAX_COST = 60;

// 购买炼丹炉灵铁消耗
export const ALCHEMY_FURNACE_CARBON_BASE_COST = 15;
export const ALCHEMY_FURNACE_CARBON_COST_INCREMENT = 8;
export const ALCHEMY_FURNACE_CARBON_MAX_COST = 95;

// ══════════════════════════════════════════════
// 宗门工坊 - BOSS附魔材料
// ══════════════════════════════════════════════

export interface EnchantMaterial {
  bossId: number;          // BOSS怪物ID
  bossName: string;        // BOSS名称
  mapId: number;           // 地图ID
  mapName: string;         // 地图名称
  materialName: string;    // 材料名称
  description: string;     // 材料描述
  effectType: string;      // 属性类型：critDmg/attack/defense/skill/hp/critRate/allStats
  effectValue: number;     // 属性值（百分比）
  effectLabel: string;     // 显示标签
}

// 凡间12图BOSS附魔材料
export const ENCHANT_MATERIALS: EnchantMaterial[] = [
  { bossId: 6, bossName: '千年树妖', mapId: 1, mapName: '灵雾林', materialName: '树妖精魄', description: '千年树妖的精魄，可附魔给装备增加暴击伤害', effectType: 'critDmg', effectValue: 5, effectLabel: '暴击伤害+5%' },
  { bossId: 12, bossName: '药谷蟒王', mapId: 2, mapName: '聚灵药谷', materialName: '蟒王毒囊', description: '药谷蟒王的毒囊，可附魔给装备增加普攻伤害', effectType: 'attack', effectValue: 3, effectLabel: '普攻伤害+3%' },
  { bossId: 18, bossName: '玄铁巨人', mapId: 3, mapName: '玄铁矿洞', materialName: '玄铁精髓', description: '玄铁巨人的核心精髓，可附魔给装备增加固定防御', effectType: 'defense', effectValue: 40, effectLabel: '防御+40' },
  { bossId: 24, bossName: '药园丹鹤', mapId: 4, mapName: '百草仙园', materialName: '丹鹤灵羽', description: '药园丹鹤的灵羽，可附魔给装备增加技能伤害', effectType: 'skill', effectValue: 3, effectLabel: '技能伤害+3%' },
  { bossId: 30, bossName: '碧波蛟龙', mapId: 5, mapName: '碧波涧', materialName: '蛟龙鳞片', description: '碧波蛟龙的鳞片，可附魔给装备增加气血上限', effectType: 'hp', effectValue: 5, effectLabel: '气血+5%' },
  { bossId: 36, bossName: '丹霞火凤', mapId: 6, mapName: '丹霞峰', materialName: '火凤翎羽', description: '丹霞火凤的翎羽，可附魔给装备增加暴击率', effectType: 'critRate', effectValue: 3, effectLabel: '暴击率+3%' },
  { bossId: 42, bossName: '玄冥鬼王', mapId: 7, mapName: '玄冥谷', materialName: '玄冥鬼气', description: '玄冥鬼王的鬼气精华，可附魔给装备增加技能伤害', effectType: 'skill', effectValue: 5, effectLabel: '技能伤害+5%' },
  { bossId: 48, bossName: '药神残影', mapId: 8, mapName: '药神秘境', materialName: '药神残念', description: '药神残影的残留意念，可附魔给装备增加气血恢复', effectType: 'hp', effectValue: 8, effectLabel: '气血+8%' },
  { bossId: 54, bossName: '雷公残灵', mapId: 9, mapName: '天雷台', materialName: '雷公雷印', description: '雷公残灵的雷印之力，可附魔给装备增加暴击伤害', effectType: 'critDmg', effectValue: 10, effectLabel: '暴击伤害+10%' },
  { bossId: 60, bossName: '丹药化灵', mapId: 10, mapName: '金阙药宫', materialName: '药灵精华', description: '丹药化灵的精华，可附魔给装备增加全属性', effectType: 'allStats', effectValue: 2, effectLabel: '全属性+2%' },
  { bossId: 66, bossName: '古兽残魂王', mapId: 11, mapName: '太古遗迹', materialName: '古兽精血', description: '古兽残魂王的精血，可附魔给装备增加攻击', effectType: 'attack', effectValue: 5, effectLabel: '普攻伤害+5%' },
  { bossId: 72, bossName: '道蕴药兽', mapId: 12, mapName: '混沌药墟', materialName: '道蕴灵核', description: '道蕴药兽的灵核，可附魔给装备增加全属性', effectType: 'allStats', effectValue: 3, effectLabel: '全属性+3%' },
  // ══════ 圣墟（终局团本）══════
  { bossId: 78, bossName: '圣墟之主·混', mapId: 14, mapName: '混沌深渊', materialName: '混元道种', description: '圣墟之主的道种精华，可附魔给装备增加全属性', effectType: 'allStats', effectValue: 5, effectLabel: '全属性+5%' },
  { bossId: 84, bossName: '深渊之主·沌', mapId: 14, mapName: '混沌深渊', materialName: '混沌真炎', description: '深渊之主的本源真炎，可附魔给装备增加暴击伤害', effectType: 'critDmg', effectValue: 15, effectLabel: '暴击伤害+15%' },
];

// 附魔材料名称 -> 配置映射
export const ENCHANT_MATERIAL_MAP: Record<string, EnchantMaterial> = {};
for (const m of ENCHANT_MATERIALS) {
  ENCHANT_MATERIAL_MAP[m.materialName] = m;
}

/** 判断怪物是否为BOSS（地图波次3的最后一个怪物） */
export function isBossMonster(monsterId: number): boolean {
  for (const map of MAP_CONFIG) {
    const bossWaveIds = map.waves[3];
    if (bossWaveIds && bossWaveIds.includes(monsterId)) return true;
  }
  return false;
}
