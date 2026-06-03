// 成就系统静态配置
// 每次新增玩法时，在此添加对应成就

export type AchievementCategory = 'combat' | 'growth' | 'equipment' | 'skills' | 'alchemy' | 'farming' | 'social' | 'exploration' | 'collection';
export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'jade' | 'legendary';

export interface AchievementCondition {
  type: string;      // 条件类型标识
  target: number;    // 目标值
}

export type AchievementRewardType = 'spiritStones' | 'exp' | 'title' | 'item' | 'carbon';

export interface AchievementReward {
  type: AchievementRewardType;
  amount?: number;
  titleId?: string;
  itemType?: string;
  itemId?: string;
  quantity?: number;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  category: AchievementCategory;
  tier: AchievementTier;
  condition: AchievementCondition;
  rewards: AchievementReward[];
  hidden?: boolean; // 达成前隐藏
}

// 品阶显示信息
export const TIER_INFO: Record<AchievementTier, { label: string; color: string; order: number }> = {
  bronze:    { label: '铜', color: '#cd7f32', order: 1 },
  silver:    { label: '银', color: '#a0a0b0', order: 2 },
  gold:      { label: '金', color: '#ffd700', order: 3 },
  jade:      { label: '玉', color: '#00e5a0', order: 4 },
  legendary: { label: '传说', color: '#ff6b35', order: 5 },
};

// 分类显示信息
export const CATEGORY_INFO: Record<AchievementCategory, { label: string; order: number }> = {
  combat:      { label: '战斗',   order: 1 },
  growth:      { label: '成长',   order: 2 },
  equipment:   { label: '装备',   order: 3 },
  skills:      { label: '功法',   order: 4 },
  alchemy:     { label: '炼丹',   order: 5 },
  farming:     { label: '灵田',   order: 6 },
  social:      { label: '社交',   order: 7 },
  exploration: { label: '探索',   order: 8 },
  collection:  { label: '收集',   order: 9 },
};

export const ACHIEVEMENTS: AchievementDef[] = [
  // ════════════════════════════════════════
  // 战斗 - Combat
  // ════════════════════════════════════════
  {
    id: 'kill_100',
    name: '初试锋芒',
    description: '击败 100 只妖兽',
    category: 'combat', tier: 'bronze',
    condition: { type: 'kill_monster', target: 100 },
    rewards: [{ type: 'spiritStones', amount: 1000 }, { type: 'exp', amount: 5000 }, { type: 'carbon', amount: 10 }],
  },
  {
    id: 'kill_1000',
    name: '百战成钢',
    description: '击败 1000 只妖兽',
    category: 'combat', tier: 'silver',
    condition: { type: 'kill_monster', target: 1000 },
    rewards: [{ type: 'spiritStones', amount: 5000 }, { type: 'exp', amount: 20000 }, { type: 'carbon', amount: 50 }],
  },
  {
    id: 'kill_10000',
    name: '万敌授首',
    description: '击败 10000 只妖兽',
    category: 'combat', tier: 'gold',
    condition: { type: 'kill_monster', target: 10000 },
    rewards: [{ type: 'spiritStones', amount: 20000 }, { type: 'exp', amount: 100000 }, { type: 'carbon', amount: 200 }],
  },
  {
    id: 'kill_100000',
    name: '杀神降世',
    description: '击败 100000 只妖兽',
    category: 'combat', tier: 'jade',
    condition: { type: 'kill_monster', target: 100000 },
    rewards: [{ type: 'spiritStones', amount: 100000 }, { type: 'exp', amount: 500000 }, { type: 'carbon', amount: 500 }],
  },
  {
    id: 'tower_10',
    name: '初登宝塔',
    description: '通天塔达到第 10 层',
    category: 'combat', tier: 'bronze',
    condition: { type: 'tower_floor', target: 10 },
    rewards: [{ type: 'spiritStones', amount: 2000 }, { type: 'exp', amount: 10000 }, { type: 'item', itemType: 'pill', itemId: '功法残卷', quantity: 5 }],
  },
  {
    id: 'tower_50',
    name: '塔中豪杰',
    description: '通天塔达到第 50 层',
    category: 'combat', tier: 'silver',
    condition: { type: 'tower_floor', target: 50 },
    rewards: [{ type: 'spiritStones', amount: 10000 }, { type: 'exp', amount: 50000 }, { type: 'item', itemType: 'pill', itemId: '功法残卷', quantity: 20 }],
  },
  {
    id: 'tower_100',
    name: '登峰造极',
    description: '通天塔达到第 100 层',
    category: 'combat', tier: 'gold',
    condition: { type: 'tower_floor', target: 100 },
    rewards: [{ type: 'spiritStones', amount: 50000 }, { type: 'exp', amount: 200000 }, { type: 'item', itemType: 'pill', itemId: '功法残卷', quantity: 50 }],
  },
  {
    id: 'tower_200',
    name: '通天霸主',
    description: '通天塔达到第 200 层',
    category: 'combat', tier: 'jade',
    condition: { type: 'tower_floor', target: 200 },
    rewards: [{ type: 'spiritStones', amount: 200000 }, { type: 'exp', amount: 1000000 }, { type: 'item', itemType: 'pill', itemId: '功法残卷', quantity: 200 }],
  },
  {
    id: 'boss_1',
    name: '弑君之始',
    description: '首次击败仙界首领',
    category: 'combat', tier: 'silver',
    condition: { type: 'boss_kill', target: 1 },
    rewards: [{ type: 'spiritStones', amount: 5000 }, { type: 'exp', amount: 30000 }, { type: 'item', itemType: 'pill', itemId: '天机密令', quantity: 5 }],
  },
  {
    id: 'boss_10',
    name: '首领克星',
    description: '击败 10 次仙界首领',
    category: 'combat', tier: 'gold',
    condition: { type: 'boss_kill', target: 10 },
    rewards: [{ type: 'spiritStones', amount: 30000 }, { type: 'exp', amount: 150000 }, { type: 'item', itemType: 'pill', itemId: '天机密令', quantity: 20 }],
  },
  {
    id: 'team_win_1',
    name: '同心协力',
    description: '首次完成组队战斗',
    category: 'combat', tier: 'bronze',
    condition: { type: 'team_win', target: 1 },
    rewards: [{ type: 'spiritStones', amount: 2000 }, { type: 'exp', amount: 8000 }, { type: 'item', itemType: 'pill', itemId: '体力丹', quantity: 2 }],
  },
  {
    id: 'team_win_50',
    name: '默契无间',
    description: '完成 50 次组队战斗',
    category: 'combat', tier: 'silver',
    condition: { type: 'team_win', target: 50 },
    rewards: [{ type: 'spiritStones', amount: 15000 }, { type: 'exp', amount: 60000 }, { type: 'item', itemType: 'pill', itemId: '体力丹', quantity: 10 }],
  },
  {
    id: 'arena_top100',
    name: '初露峥嵘',
    description: '斩仙台排名进入前 100',
    category: 'combat', tier: 'bronze',
    condition: { type: 'arena_rank', target: 100 },
    rewards: [{ type: 'spiritStones', amount: 3000 }, { type: 'exp', amount: 10000 }, { type: 'item', itemType: 'pill', itemId: '功法残卷', quantity: 3 }],
  },
  {
    id: 'arena_top10',
    name: '一方霸主',
    description: '斩仙台排名进入前 10',
    category: 'combat', tier: 'gold',
    condition: { type: 'arena_rank', target: 10 },
    rewards: [{ type: 'spiritStones', amount: 50000 }, { type: 'exp', amount: 200000 }, { type: 'item', itemType: 'pill', itemId: '功法残卷', quantity: 30 }],
  },
  {
    id: 'arena_top1',
    name: '天下无双',
    description: '斩仙台排名登顶第一',
    category: 'combat', tier: 'jade',
    condition: { type: 'arena_rank', target: 1 },
    rewards: [{ type: 'spiritStones', amount: 200000 }, { type: 'exp', amount: 500000 }, { type: 'item', itemType: 'pill', itemId: '天机密令', quantity: 100 }],
  },

  // ════════════════════════════════════════
  // 成长 - Growth
  // ════════════════════════════════════════
  {
    id: 'realm_2',
    name: '筑基有成',
    description: '突破至筑基境界',
    category: 'growth', tier: 'bronze',
    condition: { type: 'realm_index', target: 2 },
    rewards: [{ type: 'spiritStones', amount: 2000 }, { type: 'exp', amount: 10000 }, { type: 'item', itemType: 'pill', itemId: '体力丹', quantity: 5 }],
  },
  {
    id: 'realm_4',
    name: '元婴大成',
    description: '突破至元婴境界',
    category: 'growth', tier: 'silver',
    condition: { type: 'realm_index', target: 4 },
    rewards: [{ type: 'spiritStones', amount: 10000 }, { type: 'exp', amount: 50000 }, { type: 'item', itemType: 'pill', itemId: '体力丹', quantity: 10 }],
  },
  {
    id: 'realm_6',
    name: '炼虚合道',
    description: '突破至炼虚境界',
    category: 'growth', tier: 'gold',
    condition: { type: 'realm_index', target: 6 },
    rewards: [{ type: 'spiritStones', amount: 40000 }, { type: 'exp', amount: 200000 }, { type: 'item', itemType: 'pill', itemId: '体力丹', quantity: 20 }],
  },
  {
    id: 'realm_8',
    name: '大乘至圣',
    description: '突破至大乘境界',
    category: 'growth', tier: 'jade',
    condition: { type: 'realm_index', target: 8 },
    rewards: [{ type: 'spiritStones', amount: 150000 }, { type: 'exp', amount: 800000 }, { type: 'item', itemType: 'pill', itemId: '体力丹', quantity: 50 }],
  },
  {
    id: 'realm_10',
    name: '仙尊临世',
    description: '突破至仙尊境界',
    category: 'growth', tier: 'legendary',
    condition: { type: 'realm_index', target: 10 },
    rewards: [{ type: 'spiritStones', amount: 500000 }, { type: 'exp', amount: 3000000 }, { type: 'item', itemType: 'pill', itemId: '体力丹', quantity: 100 }],
  },
  {
    id: 'exp_1m',
    name: '厚积薄发',
    description: '累计获得 100 万修行经验',
    category: 'growth', tier: 'bronze',
    condition: { type: 'total_exp', target: 1000000 },
    rewards: [{ type: 'spiritStones', amount: 3000 }, { type: 'exp', amount: 15000 }, { type: 'carbon', amount: 20 }],
  },
  {
    id: 'exp_10m',
    name: '积沙成塔',
    description: '累计获得 1000 万修行经验',
    category: 'growth', tier: 'silver',
    condition: { type: 'total_exp', target: 10000000 },
    rewards: [{ type: 'spiritStones', amount: 20000 }, { type: 'exp', amount: 100000 }, { type: 'carbon', amount: 100 }],
  },
  {
    id: 'exp_100m',
    name: '道行深厚',
    description: '累计获得 1 亿修行经验',
    category: 'growth', tier: 'gold',
    condition: { type: 'total_exp', target: 100000000 },
    rewards: [{ type: 'spiritStones', amount: 100000 }, { type: 'exp', amount: 500000 }, { type: 'carbon', amount: 500 }],
  },
  {
    id: 'exp_1b',
    name: '无量功德',
    description: '累计获得 10 亿修行经验',
    category: 'growth', tier: 'jade',
    condition: { type: 'total_exp', target: 1000000000 },
    rewards: [{ type: 'spiritStones', amount: 500000 }, { type: 'exp', amount: 2000000 }, { type: 'carbon', amount: 2000 }],
  },
  {
    id: 'power_10000',
    name: '小有名气',
    description: '战力达到 10000',
    category: 'growth', tier: 'bronze',
    condition: { type: 'total_power', target: 10000 },
    rewards: [{ type: 'spiritStones', amount: 2000 }, { type: 'exp', amount: 8000 }, { type: 'carbon', amount: 10 }],
  },
  {
    id: 'power_100k',
    name: '威震一方',
    description: '战力达到 10 万',
    category: 'growth', tier: 'silver',
    condition: { type: 'total_power', target: 100000 },
    rewards: [{ type: 'spiritStones', amount: 10000 }, { type: 'exp', amount: 50000 }, { type: 'carbon', amount: 50 }],
  },
  {
    id: 'power_1m',
    name: '万夫莫敌',
    description: '战力达到 100 万',
    category: 'growth', tier: 'gold',
    condition: { type: 'total_power', target: 1000000 },
    rewards: [{ type: 'spiritStones', amount: 50000 }, { type: 'exp', amount: 200000 }, { type: 'carbon', amount: 200 }],
  },
  {
    id: 'power_10m',
    name: '盖世无双',
    description: '战力达到 1000 万',
    category: 'growth', tier: 'jade',
    condition: { type: 'total_power', target: 10000000 },
    rewards: [{ type: 'spiritStones', amount: 200000 }, { type: 'exp', amount: 1000000 }, { type: 'carbon', amount: 1000 }],
  },

  // ════════════════════════════════════════
  // 装备 - Equipment
  // ════════════════════════════════════════
  {
    id: 'equip_10',
    name: '初窥装备',
    description: '获得 10 件装备',
    category: 'equipment', tier: 'bronze',
    condition: { type: 'equip_obtain', target: 10 },
    rewards: [{ type: 'spiritStones', amount: 1000 }, { type: 'exp', amount: 5000 }, { type: 'carbon', amount: 10 }],
  },
  {
    id: 'equip_100',
    name: '装备收藏家',
    description: '获得 100 件装备',
    category: 'equipment', tier: 'silver',
    condition: { type: 'equip_obtain', target: 100 },
    rewards: [{ type: 'spiritStones', amount: 5000 }, { type: 'exp', amount: 25000 }, { type: 'carbon', amount: 50 }],
  },
  {
    id: 'equip_500',
    name: '甲兵满库',
    description: '获得 500 件装备',
    category: 'equipment', tier: 'gold',
    condition: { type: 'equip_obtain', target: 500 },
    rewards: [{ type: 'spiritStones', amount: 25000 }, { type: 'exp', amount: 100000 }, { type: 'carbon', amount: 200 }],
  },
  {
    id: 'enhance_10',
    name: '锤炼入门',
    description: '任意装备强化至 +10',
    category: 'equipment', tier: 'silver',
    condition: { type: 'enhance_level', target: 10 },
    rewards: [{ type: 'spiritStones', amount: 8000 }, { type: 'exp', amount: 30000 }, { type: 'carbon', amount: 200 }],
  },
  {
    id: 'enhance_20',
    name: '百炼成钢',
    description: '任意装备强化至 +20',
    category: 'equipment', tier: 'gold',
    condition: { type: 'enhance_level', target: 20 },
    rewards: [{ type: 'spiritStones', amount: 40000 }, { type: 'exp', amount: 150000 }, { type: 'carbon', amount: 500 }],
  },
  {
    id: 'enhance_15',
    name: '兵器大师',
    description: '任意装备强化至 +15',
    category: 'equipment', tier: 'jade',
    condition: { type: 'enhance_level', target: 15 },
    rewards: [{ type: 'spiritStones', amount: 100000 }, { type: 'exp', amount: 400000 }, { type: 'carbon', amount: 1000 }],
  },
  {
    id: 'set_1',
    name: '套装初成',
    description: '激活第一套套装加成',
    category: 'equipment', tier: 'silver',
    condition: { type: 'set_count', target: 1 },
    rewards: [{ type: 'spiritStones', amount: 8000 }, { type: 'exp', amount: 30000 }, { type: 'carbon', amount: 50 }],
  },
  {
    id: 'set_5',
    name: '套装大师',
    description: '激活 5 套不同套装加成',
    category: 'equipment', tier: 'gold',
    condition: { type: 'set_count', target: 5 },
    rewards: [{ type: 'spiritStones', amount: 50000 }, { type: 'exp', amount: 200000 }, { type: 'carbon', amount: 300 }],
  },

  // ════════════════════════════════════════
  // 功法 - Skills
  // ════════════════════════════════════════
  {
    id: 'skill_5',
    name: '初学乍练',
    description: '获得 5 本功法',
    category: 'skills', tier: 'bronze',
    condition: { type: 'skill_obtain', target: 5 },
    rewards: [{ type: 'spiritStones', amount: 1000 }, { type: 'exp', amount: 5000 }, { type: 'item', itemType: 'pill', itemId: '功法残卷', quantity: 5 }],
  },
  {
    id: 'skill_15',
    name: '博览群书',
    description: '获得 15 本功法',
    category: 'skills', tier: 'silver',
    condition: { type: 'skill_obtain', target: 15 },
    rewards: [{ type: 'spiritStones', amount: 8000 }, { type: 'exp', amount: 30000 }, { type: 'item', itemType: 'pill', itemId: '功法残卷', quantity: 20 }],
  },
  {
    id: 'skill_all',
    name: '万法归宗',
    description: '获得所有功法',
    category: 'skills', tier: 'jade',
    condition: { type: 'skill_obtain', target: 20 },  // 6 active + 14 passive = 20
    rewards: [{ type: 'spiritStones', amount: 100000 }, { type: 'exp', amount: 500000 }, { type: 'item', itemType: 'pill', itemId: '功法残卷', quantity: 100 }],
  },

  // ════════════════════════════════════════
  // 炼丹 - Alchemy
  // ════════════════════════════════════════
  {
    id: 'pill_10',
    name: '炼丹学徒',
    description: '炼制 10 枚丹药',
    category: 'alchemy', tier: 'bronze',
    condition: { type: 'pill_refine', target: 10 },
    rewards: [{ type: 'spiritStones', amount: 2000 }, { type: 'exp', amount: 8000 }, { type: 'item', itemType: 'pill', itemId: '天机密令', quantity: 5 }],
  },
  {
    id: 'pill_100',
    name: '炼丹高手',
    description: '炼制 100 枚丹药',
    category: 'alchemy', tier: 'silver',
    condition: { type: 'pill_refine', target: 100 },
    rewards: [{ type: 'spiritStones', amount: 15000 }, { type: 'exp', amount: 60000 }, { type: 'item', itemType: 'pill', itemId: '天机密令', quantity: 20 }],
  },
  {
    id: 'pill_1000',
    name: '丹道宗师',
    description: '炼制 1000 枚丹药',
    category: 'alchemy', tier: 'gold',
    condition: { type: 'pill_refine', target: 1000 },
    rewards: [{ type: 'spiritStones', amount: 80000 }, { type: 'exp', amount: 300000 }, { type: 'item', itemType: 'pill', itemId: '天机密令', quantity: 50 }],
  },
  {
    id: 'pill_5000',
    name: '丹神在世',
    description: '炼制 5000 枚丹药',
    category: 'alchemy', tier: 'jade',
    condition: { type: 'pill_refine', target: 5000 },
    rewards: [{ type: 'spiritStones', amount: 300000 }, { type: 'exp', amount: 1500000 }, { type: 'item', itemType: 'pill', itemId: '天机密令', quantity: 200 }],
  },
  {
    id: 'pill_quality_gold',
    name: '金丹大成',
    description: '炼制出金色品质丹药',
    category: 'alchemy', tier: 'silver',
    condition: { type: 'pill_quality', target: 4 },  // 金色 = index 4
    rewards: [{ type: 'spiritStones', amount: 10000 }, { type: 'exp', amount: 50000 }, { type: 'item', itemType: 'pill', itemId: '天机密令', quantity: 20 }],
  },
  {
    id: 'pill_quality_colorful',
    name: '五彩丹霞',
    description: '炼制出彩色品质丹药',
    category: 'alchemy', tier: 'gold',
    condition: { type: 'pill_quality', target: 6 },  // 彩色 = index 6
    rewards: [{ type: 'spiritStones', amount: 50000 }, { type: 'exp', amount: 200000 }, { type: 'item', itemType: 'pill', itemId: '天机密令', quantity: 50 }],
  },

  // ════════════════════════════════════════
  // 灵田 - Farming
  // ════════════════════════════════════════
  {
    id: 'farm_10',
    name: '灵田新手',
    description: '收获 10 次灵田作物',
    category: 'farming', tier: 'bronze',
    condition: { type: 'farm_harvest', target: 10 },
    rewards: [{ type: 'spiritStones', amount: 1000 }, { type: 'exp', amount: 5000 }, { type: 'carbon', amount: 10 }],
  },
  {
    id: 'farm_100',
    name: '辛勤耕耘',
    description: '收获 100 次灵田作物',
    category: 'farming', tier: 'silver',
    condition: { type: 'farm_harvest', target: 100 },
    rewards: [{ type: 'spiritStones', amount: 8000 }, { type: 'exp', amount: 30000 }, { type: 'carbon', amount: 50 }],
  },
  {
    id: 'farm_1000',
    name: '神农再世',
    description: '收获 1000 次灵田作物',
    category: 'farming', tier: 'gold',
    condition: { type: 'farm_harvest', target: 1000 },
    rewards: [{ type: 'spiritStones', amount: 50000 }, { type: 'exp', amount: 200000 }, { type: 'carbon', amount: 200 }],
  },
  {
    id: 'farm_herb_rare',
    name: '奇珍异草',
    description: '收获一株彩色品质草药',
    category: 'farming', tier: 'silver',
    condition: { type: 'farm_rare_herb', target: 1 },
    rewards: [{ type: 'spiritStones', amount: 10000 }, { type: 'exp', amount: 40000 }, { type: 'carbon', amount: 50 }],
  },

  // ════════════════════════════════════════
  // 社交 - Social
  // ════════════════════════════════════════
  {
    id: 'sect_join',
    name: '拜入宗门',
    description: '加入一个宗门',
    category: 'social', tier: 'bronze',
    condition: { type: 'sect_join', target: 1 },
    rewards: [{ type: 'spiritStones', amount: 2000 }, { type: 'exp', amount: 8000 }, { type: 'item', itemType: 'pill', itemId: '体力丹', quantity: 5 }],
  },
  {
    id: 'sect_contribute_10k',
    name: '宗门栋梁',
    description: '累计为宗门贡献 10000 灵石',
    category: 'social', tier: 'silver',
    condition: { type: 'sect_contribute', target: 10000 },
    rewards: [{ type: 'spiritStones', amount: 5000 }, { type: 'exp', amount: 20000 }, { type: 'carbon', amount: 30 }],
  },
  {
    id: 'sect_contribute_100k',
    name: '宗门柱石',
    description: '累计为宗门贡献 10 万灵石',
    category: 'social', tier: 'gold',
    condition: { type: 'sect_contribute', target: 100000 },
    rewards: [{ type: 'spiritStones', amount: 30000 }, { type: 'exp', amount: 150000 }, { type: 'carbon', amount: 200 }],
  },
  {
    id: 'sect_contribute_1m',
    name: '宗门守护神',
    description: '累计为宗门贡献 100 万灵石',
    category: 'social', tier: 'jade',
    condition: { type: 'sect_contribute', target: 1000000 },
    rewards: [{ type: 'spiritStones', amount: 200000 }, { type: 'exp', amount: 1000000 }, { type: 'carbon', amount: 1000 }],
  },
  {
    id: 'sect_study_1',
    name: '藏经阁初探',
    description: '首次研习藏经阁功法',
    category: 'social', tier: 'bronze',
    condition: { type: 'sect_study', target: 1 },
    rewards: [{ type: 'spiritStones', amount: 2000 }, { type: 'exp', amount: 8000 }, { type: 'item', itemType: 'pill', itemId: '功法残卷', quantity: 5 }],
  },
  {
    id: 'sect_study_10',
    name: '博学多识',
    description: '研习 10 次藏经阁功法',
    category: 'social', tier: 'silver',
    condition: { type: 'sect_study', target: 10 },
    rewards: [{ type: 'spiritStones', amount: 10000 }, { type: 'exp', amount: 50000 }, { type: 'item', itemType: 'pill', itemId: '功法残卷', quantity: 30 }],
  },

  // ════════════════════════════════════════
  // 探索 - Exploration
  // ════════════════════════════════════════
  {
    id: 'map_5',
    name: '初行天下',
    description: '解锁 5 张地图',
    category: 'exploration', tier: 'bronze',
    condition: { type: 'map_unlock', target: 5 },
    rewards: [{ type: 'spiritStones', amount: 3000 }, { type: 'exp', amount: 10000 }, { type: 'item', itemType: 'pill', itemId: '体力丹', quantity: 5 }],
  },
  {
    id: 'map_10',
    name: '行者无疆',
    description: '解锁 10 张地图',
    category: 'exploration', tier: 'silver',
    condition: { type: 'map_unlock', target: 10 },
    rewards: [{ type: 'spiritStones', amount: 15000 }, { type: 'exp', amount: 60000 }, { type: 'item', itemType: 'pill', itemId: '体力丹', quantity: 10 }],
  },
  {
    id: 'map_all',
    name: '天地纵横',
    description: '解锁所有地图',
    category: 'exploration', tier: 'gold',
    condition: { type: 'map_unlock', target: 13 },
    rewards: [{ type: 'spiritStones', amount: 50000 }, { type: 'exp', amount: 250000 }, { type: 'item', itemType: 'pill', itemId: '体力丹', quantity: 20 }],
  },
  {
    id: 'adventure_10',
    name: '初涉历练',
    description: '完成 10 次历练',
    category: 'exploration', tier: 'bronze',
    condition: { type: 'adventure_count', target: 10 },
    rewards: [{ type: 'spiritStones', amount: 2000 }, { type: 'exp', amount: 8000 }, { type: 'carbon', amount: 20 }],
  },
  {
    id: 'adventure_100',
    name: '历练达人',
    description: '完成 100 次历练',
    category: 'exploration', tier: 'silver',
    condition: { type: 'adventure_count', target: 100 },
    rewards: [{ type: 'spiritStones', amount: 15000 }, { type: 'exp', amount: 60000 }, { type: 'carbon', amount: 100 }],
  },
  {
    id: 'adventure_500',
    name: '行万里路',
    description: '完成 500 次历练',
    category: 'exploration', tier: 'gold',
    condition: { type: 'adventure_count', target: 500 },
    rewards: [{ type: 'spiritStones', amount: 80000 }, { type: 'exp', amount: 300000 }, { type: 'carbon', amount: 500 }],
  },

  // ════════════════════════════════════════
  // 收集 - Collection (Meta)
  // ════════════════════════════════════════
  {
    id: 'achieve_10',
    name: '初露头角',
    description: '完成 10 个成就',
    category: 'collection', tier: 'bronze',
    condition: { type: 'total_achievements', target: 10 },
    rewards: [{ type: 'spiritStones', amount: 5000 }, { type: 'exp', amount: 20000 }, { type: 'item', itemType: 'pill', itemId: '天机密令', quantity: 10 }],
  },
  {
    id: 'achieve_25',
    name: '小有成就',
    description: '完成 25 个成就',
    category: 'collection', tier: 'silver',
    condition: { type: 'total_achievements', target: 25 },
    rewards: [{ type: 'spiritStones', amount: 20000 }, { type: 'exp', amount: 100000 }, { type: 'item', itemType: 'pill', itemId: '天机密令', quantity: 30 }],
  },
  {
    id: 'achieve_40',
    name: '成就达人',
    description: '完成 40 个成就',
    category: 'collection', tier: 'gold',
    condition: { type: 'total_achievements', target: 40 },
    rewards: [{ type: 'spiritStones', amount: 80000 }, { type: 'exp', amount: 400000 }, { type: 'item', itemType: 'pill', itemId: '天机密令', quantity: 80 }],
  },
  {
    id: 'achieve_all',
    name: '全成就达成',
    description: '完成所有成就',
    category: 'collection', tier: 'legendary',
    condition: { type: 'total_achievements', target: 999 }, // 动态计算
    rewards: [{ type: 'spiritStones', amount: 500000 }, { type: 'exp', amount: 2000000 }, { type: 'item', itemType: 'pill', itemId: '天机密令', quantity: 500 }],
    hidden: true,
  },
];

// 快速索引
export const ACHIEVEMENT_MAP = new Map<string, AchievementDef>();
for (const a of ACHIEVEMENTS) {
  ACHIEVEMENT_MAP.set(a.id, a);
}

export const TOTAL_ACHIEVEMENTS = ACHIEVEMENTS.length;
