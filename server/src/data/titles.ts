// Title.ts — 称号配置表（静态数据）
// 按设计文档 v1.0 实现

export interface ITitleEffect {
  stat: string;    // 属性类型：attack, defense, hp, critRate, critDmg, all, skill
  value: number;   // 值，百分比时 5 表示 5%
  isPercent: boolean;
}

export interface ITitleConfig {
  id: string;
  name: string;
  description: string;
  type: 'permanent' | 'timed';
  duration?: number;        // 限时称号持续秒数
  color?: string;           // 文字颜色
  icon?: string;
  effects: ITitleEffect[];
  mutuallyExclusiveGroup?: string;
}

// 文字颜色品质映射（用于客户端样式）
// 白色/绿色/蓝色/紫色/金色/红色/彩色
export const TITLE_COLORS: Record<string, string> = {
  'none': '白色',
  'purple': '紫色',
  'gold': '金色',
  'colorful': '彩色',
};

export const TITLE_CONFIGS: ITitleConfig[] = [
  // ===== 宗门等级排行称号 =====
  {
    id: 'sect_champion',
    name: '天下第一宗',
    description: '宗门等级排行第1名',
    type: 'timed',
    duration: 2592000, // 30天
    color: 'colorful',
    effects: [{ stat: 'all', value: 3, isPercent: true }],
    mutuallyExclusiveGroup: 'sect_season',
  },
  {
    id: 'sect_top3',
    name: '威震四方',
    description: '宗门等级排行第2名',
    type: 'timed',
    duration: 2592000,
    color: 'gold',
    effects: [
      { stat: 'attack', value: 5, isPercent: true },
      { stat: 'defense', value: 5, isPercent: true },
    ],
    mutuallyExclusiveGroup: 'sect_season',
  },
  {
    id: 'sect_top10',
    name: '名动一方',
    description: '宗门等级排行第3名',
    type: 'timed',
    duration: 2592000,
    color: 'purple',
    effects: [
      { stat: 'attack', value: 3, isPercent: true },
      { stat: 'hp', value: 3, isPercent: true },
    ],
    mutuallyExclusiveGroup: 'sect_season',
  },

  // ===== 修为境界称号（里程碑） =====
  {
    id: 'realm_zhuji',
    name: '初入仙途',
    description: '达成筑基',
    type: 'permanent',
    color: 'white',
    effects: [],
  },
  {
    id: 'realm_jindan',
    name: '斩妖修士',
    description: '达成金丹',
    type: 'permanent',
    color: 'green',
    effects: [{ stat: 'attack', value: 2, isPercent: true }],
  },
  {
    id: 'realm_yuanying',
    name: '元婴老怪',
    description: '达成元婴',
    type: 'permanent',
    color: 'blue',
    effects: [
      { stat: 'attack', value: 3, isPercent: true },
      { stat: 'defense', value: 3, isPercent: true },
    ],
  },
  {
    id: 'realm_huashen',
    name: '化神尊者',
    description: '达成化神',
    type: 'permanent',
    color: 'purple',
    effects: [
      { stat: 'attack', value: 4, isPercent: true },
      { stat: 'hp', value: 5, isPercent: true },
    ],
  },
  {
    id: 'realm_lianxu',
    name: '炼虚真人',
    description: '达成炼虚',
    type: 'permanent',
    color: 'gold',
    effects: [{ stat: 'all', value: 3, isPercent: true }],
  },
  {
    id: 'realm_heti',
    name: '合体大能',
    description: '达成合体',
    type: 'permanent',
    color: 'gold',
    effects: [{ stat: 'all', value: 4, isPercent: true }],
  },
  {
    id: 'realm_dacheng',
    name: '大乘仙君',
    description: '达成大乘',
    type: 'permanent',
    color: 'gold',
    effects: [{ stat: 'all', value: 5, isPercent: true }],
  },
  {
    id: 'realm_dujie',
    name: '渡劫真仙',
    description: '达成渡劫',
    type: 'permanent',
    color: 'red',
    effects: [{ stat: 'all', value: 6, isPercent: true }],
  },
  {
    id: 'realm_xianzun',
    name: '仙尊临世',
    description: '达成仙尊',
    type: 'permanent',
    color: 'red',
    effects: [{ stat: 'all', value: 8, isPercent: true }],
  },
  {
    id: 'realm_shengzun',
    name: '圣尊无极',
    description: '达成圣尊',
    type: 'permanent',
    color: 'colorful',
    effects: [{ stat: 'all', value: 10, isPercent: true }],
  },
  {
    id: 'realm_daozun',
    name: '道尊永恒',
    description: '达成道尊',
    type: 'permanent',
    color: 'colorful',
    effects: [{ stat: 'all', value: 15, isPercent: true }],
  },

  // ===== 斩仙台称号（PVP） =====
  {
    id: 'arena_10wins',
    name: '斩仙新秀',
    description: '斩仙台单赛季胜场≥10',
    type: 'permanent',
    color: 'blue',
    effects: [{ stat: 'attack', value: 2, isPercent: true }],
  },
  {
    id: 'arena_50wins',
    name: '嗜血战神',
    description: '斩仙台单赛季胜场≥50',
    type: 'permanent',
    color: 'red',
    effects: [
      { stat: 'attack', value: 4, isPercent: true },
      { stat: 'critRate', value: 3, isPercent: true },
    ],
  },
  {
    id: 'arena_winrate',
    name: '不败神话',
    description: '斩仙台单赛季胜率≥80%（≥30场）',
    type: 'timed',
    duration: 7776000, // 下赛季（约90天）
    color: 'colorful',
    effects: [{ stat: 'all', value: 3, isPercent: true }],
  },

  // ===== 通天塔称号（PVE） =====
  {
    id: 'tower_50',
    name: '登塔勇士',
    description: '通天塔到达50层',
    type: 'permanent',
    color: 'blue',
    effects: [{ stat: 'defense', value: 3, isPercent: true }],
  },
  {
    id: 'tower_100',
    name: '踏云行者',
    description: '通天塔到达100层',
    type: 'permanent',
    color: 'purple',
    effects: [
      { stat: 'defense', value: 5, isPercent: true },
      { stat: 'dodge', value: 3, isPercent: true },
    ],
  },
  {
    id: 'tower_200',
    name: '通天大圣',
    description: '通天塔到达200层',
    type: 'permanent',
    color: 'red',
    effects: [{ stat: 'all', value: 5, isPercent: true }],
  },

  // ===== 收集称号 =====
  {
    id: 'collect_10',
    name: '初窥门径',
    description: '收集10种不同的功法',
    type: 'permanent',
    color: 'green',
    effects: [{ stat: 'skill', value: 2, isPercent: true }],
  },
  {
    id: 'collect_30',
    name: '博览群书',
    description: '收集30种不同的功法',
    type: 'permanent',
    color: 'purple',
    effects: [{ stat: 'skill', value: 5, isPercent: true }],
  },
  {
    id: 'collect_all',
    name: '万法归宗',
    description: '收集全部功法',
    type: 'permanent',
    color: 'colorful',
    effects: [{ stat: 'skill', value: 10, isPercent: true }],
  },

  // ===== 装备称号 =====
  {
    id: 'equip_purple',
    name: '全副武装',
    description: '全身装备品质≥紫色',
    type: 'permanent',
    color: 'purple',
    effects: [{ stat: 'all', value: 3, isPercent: true }],
  },
  {
    id: 'equip_gold',
    name: '神装加身',
    description: '全身装备品质≥金色',
    type: 'permanent',
    color: 'gold',
    effects: [{ stat: 'all', value: 5, isPercent: true }],
  },

  // ===== 月卡/季卡/年卡称号 =====
  {
    id: 'card_monthly',
    name: '月华贵胄',
    description: '持有月卡',
    type: 'timed',
    duration: 2592000, // 30天
    color: 'gold',
    effects: [],
  },
  {
    id: 'card_quarterly',
    name: '季华尊者',
    description: '持有季卡',
    type: 'timed',
    duration: 7776000, // 90天
    color: 'gold',
    effects: [],
  },
  {
    id: 'card_yearly',
    name: '年华帝君',
    description: '持有年卡',
    type: 'timed',
    duration: 31536000, // 365天
    color: 'colorful',
    effects: [],
  },
];

// 查找辅助函数
export function getTitleConfig(id: string): ITitleConfig | undefined {
  return TITLE_CONFIGS.find(t => t.id === id);
}

export function getTitleConfigsByGroup(group: string): ITitleConfig[] {
  return TITLE_CONFIGS.filter(t => t.mutuallyExclusiveGroup === group);
}

export const TITLE_CONFIG_MAP: Record<string, ITitleConfig> = {};
for (const cfg of TITLE_CONFIGS) {
  TITLE_CONFIG_MAP[cfg.id] = cfg;
}
