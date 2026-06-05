// 任务系统静态配置
// 主线任务引导玩家体验全部玩法，每日/每周任务提供活跃度循环

export interface QuestReward {
  type: 'spiritStones' | 'exp' | 'item'
  name?: string
  quantity?: number
}

export interface QuestDef {
  id: string
  type: 'main' | 'daily' | 'weekly'
  title: string
  description: string
  condition: {
    type: string
    target: number
    targetId?: string | number
  }
  rewards: QuestReward[]
}

// ════════════════════════════════════════
// 主线任务（20 个，顺序推进）
// ════════════════════════════════════════
export const MAIN_QUESTS: QuestDef[] = [
  {
    id: 'main_1',
    type: 'main',
    title: '初踏修仙路',
    description: '踏入修仙之途，达到练气一层',
    condition: { type: 'realm_level', target: 1 },
    rewards: [
      { type: 'spiritStones', quantity: 500 },
      { type: 'exp', quantity: 1000 },
    ],
  },
  {
    id: 'main_2',
    type: 'main',
    title: '初次修行',
    description: '修炼累积 30 分钟，感受天地灵气',
    condition: { type: 'cultivate_time', target: 30 },
    rewards: [
      { type: 'spiritStones', quantity: 1000 },
      { type: 'item', name: '体力丹', quantity: 1 },
    ],
  },
  {
    id: 'main_3',
    type: 'main',
    title: '全副武装',
    description: '穿戴全部 8 个装备部位',
    condition: { type: 'equip_all_slots', target: 8 },
    rewards: [
      { type: 'spiritStones', quantity: 1500 },
      { type: 'exp', quantity: 2000 },
    ],
  },
  {
    id: 'main_4',
    type: 'main',
    title: '初战告捷',
    description: '通关灵雾林，击败千年树妖',
    condition: { type: 'clear_map', target: 1 },
    rewards: [
      { type: 'spiritStones', quantity: 2000 },
      { type: 'item', name: '突破丹', quantity: 1 },
    ],
  },
  {
    id: 'main_5',
    type: 'main',
    title: '功法初悟',
    description: '装备任意功法，习得修仙之术',
    condition: { type: 'equip_skill', target: 1 },
    rewards: [
      { type: 'spiritStones', quantity: 2000 },
      { type: 'item', name: '功法残卷', quantity: 3 },
    ],
  },
  {
    id: 'main_6',
    type: 'main',
    title: '灵田开垦',
    description: '拥有灵田，种植第一株灵草',
    condition: { type: 'farm_plot', target: 1 },
    rewards: [
      { type: 'spiritStones', quantity: 2000 },
      { type: 'item', name: '凝露草', quantity: 5 },
    ],
  },
  {
    id: 'main_7',
    type: 'main',
    title: '炼丹初成',
    description: '成功炼制一枚丹药',
    condition: { type: 'refine_count', target: 1 },
    rewards: [
      { type: 'spiritStones', quantity: 2000 },
      { type: 'item', name: '灵泉', quantity: 1 },
    ],
  },
  {
    id: 'main_8',
    type: 'main',
    title: '筑基之境',
    description: '突破至筑基境界，脱胎换骨',
    condition: { type: 'realm', target: 2 },
    rewards: [
      { type: 'spiritStones', quantity: 3000 },
      { type: 'item', name: '突破丹', quantity: 2 },
    ],
  },
  {
    id: 'main_9',
    type: 'main',
    title: '药谷探索',
    description: '通关聚灵药谷，收集灵药',
    condition: { type: 'clear_map', target: 2 },
    rewards: [
      { type: 'spiritStones', quantity: 3000 },
      { type: 'exp', quantity: 5000 },
    ],
  },
  {
    id: 'main_10',
    type: 'main',
    title: '套装初显',
    description: '激活 2 件套装属性加成',
    condition: { type: 'set_bonus', target: 2 },
    rewards: [
      { type: 'spiritStones', quantity: 3000 },
      { type: 'item', name: '灵铁', quantity: 500 },
    ],
  },
  {
    id: 'main_11',
    type: 'main',
    title: '强化入门',
    description: '将任意装备强化至 +5',
    condition: { type: 'enhance_max', target: 5 },
    rewards: [
      { type: 'spiritStones', quantity: 3000 },
      { type: 'item', name: '功法残卷', quantity: 5 },
    ],
  },
  {
    id: 'main_12',
    type: 'main',
    title: '斩仙初试',
    description: '在斩仙台占据一个排名位置',
    condition: { type: 'arena_occupy', target: 1 },
    rewards: [
      { type: 'spiritStones', quantity: 4000 },
      { type: 'item', name: '挑战书', quantity: 3 },
    ],
  },
  {
    id: 'main_13',
    type: 'main',
    title: '宗门之始',
    description: '加入或创建一个宗门',
    condition: { type: 'join_sect', target: 1 },
    rewards: [
      { type: 'spiritStones', quantity: 4000 },
      { type: 'exp', quantity: 8000 },
    ],
  },
  {
    id: 'main_14',
    type: 'main',
    title: '金丹大道',
    description: '突破至金丹境界，凝结金丹',
    condition: { type: 'realm', target: 3 },
    rewards: [
      { type: 'spiritStones', quantity: 5000 },
      { type: 'item', name: '突破丹', quantity: 3 },
    ],
  },
  {
    id: 'main_15',
    type: 'main',
    title: '玄铁矿洞',
    description: '通关玄铁矿洞，获取玄铁精髓',
    condition: { type: 'has_item', target: 0, targetId: '玄铁精髓' },
    rewards: [
      { type: 'spiritStones', quantity: 5000 },
      { type: 'exp', quantity: 10000 },
    ],
  },
  {
    id: 'main_16',
    type: 'main',
    title: '通天初层',
    description: '通天塔达到第 10 层',
    condition: { type: 'tower_floor', target: 10 },
    rewards: [
      { type: 'spiritStones', quantity: 5000 },
      { type: 'item', name: '天机密令', quantity: 5 },
    ],
  },
  {
    id: 'main_17',
    type: 'main',
    title: '灵田小成',
    description: '灵田等级达到 10 级',
    condition: { type: 'farm_level', target: 10 },
    rewards: [
      { type: 'spiritStones', quantity: 6000 },
      { type: 'item', name: '千年灵芝', quantity: 5 },
    ],
  },
  {
    id: 'main_18',
    type: 'main',
    title: '百草仙园',
    description: '通关百草仙园',
    condition: { type: 'clear_map', target: 4 },
    rewards: [
      { type: 'spiritStones', quantity: 6000 },
      { type: 'item', name: '功法残卷', quantity: 10 },
    ],
  },
  {
    id: 'main_19',
    type: 'main',
    title: '仙界首领',
    description: '首次参与挑战仙界首领',
    condition: { type: 'heaven_boss', target: 1 },
    rewards: [
      { type: 'spiritStones', quantity: 7000 },
      { type: 'item', name: '天机密令', quantity: 10 },
    ],
  },
  {
    id: 'main_20',
    type: 'main',
    title: '元婴突破',
    description: '突破至元婴境界，元神初成',
    condition: { type: 'realm', target: 4 },
    rewards: [
      { type: 'spiritStones', quantity: 8000 },
      { type: 'item', name: '突破丹', quantity: 5 },
    ],
  },
]

// ════════════════════════════════════════
// 每日任务（10 个）
// ════════════════════════════════════════
export const DAILY_QUESTS: QuestDef[] = [
  {
    id: 'daily_1',
    type: 'daily',
    title: '勤修苦练',
    description: '修炼累积 30 分钟',
    condition: { type: 'daily_cultivate', target: 30 },
    rewards: [
      { type: 'spiritStones', quantity: 500 },
      { type: 'exp', quantity: 1000 },
    ],
  },
  {
    id: 'daily_2',
    type: 'daily',
    title: '征战四方',
    description: '完成 3 次战斗挑战',
    condition: { type: 'daily_battle', target: 3 },
    rewards: [
      { type: 'spiritStones', quantity: 500 },
      { type: 'item', name: '灵铁', quantity: 100 },
    ],
  },
  {
    id: 'daily_3',
    type: 'daily',
    title: '装备处理',
    description: '分解 3 件装备',
    condition: { type: 'daily_decompose', target: 3 },
    rewards: [
      { type: 'spiritStones', quantity: 300 },
      { type: 'item', name: '灵铁', quantity: 50 },
    ],
  },
  {
    id: 'daily_4',
    type: 'daily',
    title: '灵田照料',
    description: '收获 1 次灵田作物',
    condition: { type: 'daily_harvest', target: 1 },
    rewards: [
      { type: 'spiritStones', quantity: 300 },
      { type: 'exp', quantity: 500 },
    ],
  },
  {
    id: 'daily_5',
    type: 'daily',
    title: '丹道日常',
    description: '炼制 1 颗丹药',
    condition: { type: 'daily_refine', target: 1 },
    rewards: [
      { type: 'spiritStones', quantity: 500 },
      { type: 'exp', quantity: 800 },
    ],
  },
  {
    id: 'daily_6',
    type: 'daily',
    title: '斩仙历练',
    description: '在斩仙台挑战 3 次',
    condition: { type: 'daily_arena', target: 3 },
    rewards: [
      { type: 'spiritStones', quantity: 500 },
      { type: 'item', name: '挑战书', quantity: 1 },
    ],
  },
  {
    id: 'daily_7',
    type: 'daily',
    title: '宗门贡献',
    description: '向宗门捐献 1 次灵石',
    condition: { type: 'daily_donate', target: 1 },
    rewards: [
      { type: 'spiritStones', quantity: 300 },
      { type: 'exp', quantity: 600 },
    ],
  },
  {
    id: 'daily_8',
    type: 'daily',
    title: '宝库祈福',
    description: '在宝库中抽取 1 次资源',
    condition: { type: 'daily_treasure', target: 1 },
    rewards: [
      { type: 'spiritStones', quantity: 300 },
      { type: 'exp', quantity: 500 },
    ],
  },
  {
    id: 'daily_9',
    type: 'daily',
    title: '坊市交易',
    description: '在坊市完成 1 次交易（购买或上架）',
    condition: { type: 'daily_market', target: 1 },
    rewards: [
      { type: 'spiritStones', quantity: 500 },
      { type: 'spiritStones', quantity: 500 },
    ],
  },
  {
    id: 'daily_10',
    type: 'daily',
    title: '每日签到',
    description: '完成今日签到',
    condition: { type: 'daily_checkin', target: 1 },
    rewards: [
      { type: 'spiritStones', quantity: 500 },
      { type: 'item', name: '体力丹', quantity: 1 },
    ],
  },
]

// ════════════════════════════════════════
// 每周任务（6 个）
// ════════════════════════════════════════
export const WEEKLY_QUESTS: QuestDef[] = [
  {
    id: 'weekly_1',
    type: 'weekly',
    title: '境界突破',
    description: '本周完成 1 次境界突破',
    condition: { type: 'weekly_breakthrough', target: 1 },
    rewards: [
      { type: 'spiritStones', quantity: 3000 },
      { type: 'item', name: '突破丹', quantity: 2 },
    ],
  },
  {
    id: 'weekly_2',
    type: 'weekly',
    title: '地图征服',
    description: '本周击败 5 个地图首领',
    condition: { type: 'weekly_boss_kill', target: 5 },
    rewards: [
      { type: 'spiritStones', quantity: 3000 },
      { type: 'item', name: '功法残卷', quantity: 5 },
    ],
  },
  {
    id: 'weekly_3',
    type: 'weekly',
    title: '强化达人',
    description: '本周强化装备 10 次',
    condition: { type: 'weekly_enhance', target: 10 },
    rewards: [
      { type: 'spiritStones', quantity: 3000 },
      { type: 'item', name: '灵铁', quantity: 500 },
    ],
  },
  {
    id: 'weekly_4',
    type: 'weekly',
    title: '通天高手',
    description: '本周通关通天塔累计 20 层',
    condition: { type: 'weekly_tower', target: 20 },
    rewards: [
      { type: 'spiritStones', quantity: 3000 },
      { type: 'item', name: '天机密令', quantity: 5 },
    ],
  },
  {
    id: 'weekly_5',
    type: 'weekly',
    title: '宗门柱石',
    description: '本周获得 2000 点宗门贡献',
    condition: { type: 'weekly_sect_contribute', target: 2000 },
    rewards: [
      { type: 'spiritStones', quantity: 3000 },
      { type: 'exp', quantity: 15000 },
    ],
  },
  {
    id: 'weekly_6',
    type: 'weekly',
    title: '炼丹大师',
    description: '本周炼制 5 颗丹药',
    condition: { type: 'weekly_refine', target: 5 },
    rewards: [
      { type: 'spiritStones', quantity: 3000 },
      { type: 'item', name: '灵泉', quantity: 2 },
    ],
  },
]

// 快速索引
export const QUEST_MAP = new Map<string, QuestDef>()
for (const q of [...MAIN_QUESTS, ...DAILY_QUESTS, ...WEEKLY_QUESTS]) {
  QUEST_MAP.set(q.id, q)
}
