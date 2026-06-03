export interface CheckinReward {
  day: number;
  type: 'spiritStones' | 'pill' | 'material' | 'item' | 'equipment' | 'skill';
  name: string;
  quantity: number;
  quality?: string;
  description: string;
}

/**
 * 30天签到奖励配置
 * 每天只能获得一种奖励
 * Day 1: 彩色木剑（特殊装备）
 * Day 30: 随机彩色功法
 */
export const DAILY_CHECKIN_REWARDS: CheckinReward[] = [
  { day: 1,  type: 'equipment',    name: '木剑',    quantity: 1, quality: '彩色', description: '彩色木剑' },
  { day: 2,  type: 'spiritStones', name: '灵石',    quantity: 500,               description: '灵石×500' },
  { day: 3,  type: 'pill',         name: '体力丹',  quantity: 1,                 description: '体力丹×1' },
  { day: 4,  type: 'spiritStones', name: '灵石',    quantity: 800,               description: '灵石×800' },
  { day: 5,  type: 'material',     name: '灵铁',    quantity: 500,               description: '灵铁×500' },
  { day: 6,  type: 'spiritStones', name: '灵石',    quantity: 1000,              description: '灵石×1000' },
  { day: 7,  type: 'pill',         name: '忘尘丹',   quantity: 1,                description: '忘尘丹×1' },
  { day: 8,  type: 'spiritStones', name: '灵石',    quantity: 1200,              description: '灵石×1200' },
  { day: 9,  type: 'pill',         name: '突破丹',  quantity: 1,                 description: '突破丹×1' },
  { day: 10, type: 'spiritStones', name: '灵石',    quantity: 1500,              description: '灵石×1500' },
  { day: 11, type: 'item',         name: '功法残卷', quantity: 3,                description: '功法残卷×3' },
  { day: 12, type: 'spiritStones', name: '灵石',    quantity: 1800,              description: '灵石×1800' },
  { day: 13, type: 'item',         name: '天界令牌', quantity: 1,                description: '天界令牌×1' },
  { day: 14, type: 'spiritStones', name: '灵石',    quantity: 2000,              description: '灵石×2000' },
  { day: 15, type: 'item',         name: '功法残卷', quantity: 5,                description: '功法残卷×5' },
  { day: 16, type: 'spiritStones', name: '灵石',    quantity: 2200,              description: '灵石×2200' },
  { day: 17, type: 'pill',         name: '体力丹',  quantity: 2,                 description: '体力丹×2' },
  { day: 18, type: 'spiritStones', name: '灵石',    quantity: 2500,              description: '灵石×2500' },
  { day: 19, type: 'material',     name: '灵铁',    quantity: 500,               description: '灵铁×500' },
  { day: 20, type: 'spiritStones', name: '灵石',    quantity: 2800,              description: '灵石×2800' },
  { day: 21, type: 'item',         name: '天机密令', quantity: 5,                description: '天机密令×5' },
  { day: 22, type: 'spiritStones', name: '灵石',    quantity: 3000,              description: '灵石×3000' },
  { day: 23, type: 'pill',         name: '突破丹',  quantity: 2,                 description: '突破丹×2' },
  { day: 24, type: 'spiritStones', name: '灵石',    quantity: 3500,              description: '灵石×3500' },
  { day: 25, type: 'item',         name: '仙界令牌', quantity: 2,                description: '仙界令牌×2' },
  { day: 26, type: 'spiritStones', name: '灵石',    quantity: 4000,              description: '灵石×4000' },
  { day: 27, type: 'item',         name: '功法残卷', quantity: 10,               description: '功法残卷×10' },
  { day: 28, type: 'spiritStones', name: '灵石',    quantity: 4500,              description: '灵石×4500' },
  { day: 29, type: 'item',         name: '挑战书',  quantity: 5,                 description: '挑战书×5' },
  { day: 30, type: 'skill',        name: '',        quantity: 1, quality: '彩色', description: '随机彩色功法' },
];

export const CHECKIN_TOTAL_DAYS = 30;
export const MAX_MAKEUP_PER_MONTH = 5;
export const BASE_MAKEUP_COST = 50; // 补签基础灵石消耗
export const MAKEUP_COST_INCREMENT = 50; // 每次递增

export function getRewardByDay(day: number): CheckinReward | undefined {
  return DAILY_CHECKIN_REWARDS.find(r => r.day === day);
}

export function calculateMakeupCost(makeupCount: number): number {
  return BASE_MAKEUP_COST + makeupCount * MAKEUP_COST_INCREMENT;
}
