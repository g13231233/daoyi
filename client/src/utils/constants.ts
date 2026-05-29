// Game constants matching the server config
// IMPORTANT: Keep in sync with server/src/types/game.ts and server/src/config/index.ts.
// These values may drift from server config and cause discrepancies.

export const REALMS = [
  '练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '仙尊', '圣尊', '道尊',
]

export const QUALITIES = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色']

export const QUALITY_COLORS: Record<string, string> = {
  '白色': 'quality-white',
  '绿色': 'quality-green',
  '蓝色': 'quality-blue',
  '紫色': 'quality-purple',
  '金色': 'quality-gold',
  '红色': 'quality-red',
  '彩色': 'quality-colorful',
}

export const QUALITY_HEX: Record<string, string> = {
  '白色': '#d1d5db',
  '绿色': '#4ade80',
  '蓝色': '#60a5fa',
  '紫色': '#c084fc',
  '金色': '#facc15',
  '红色': '#f87171',
  '彩色': '#f472b6',
}

export const QUALITY_GRADIENT = 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)'

export function qualityTextStyle(quality: string, fallbackColor = '#fff'): Record<string, string> {
  if (quality === '彩色') {
    return {
      background: QUALITY_GRADIENT,
      '-webkit-background-clip': 'text',
      '-webkit-text-fill-color': 'transparent',
    }
  }
  return { color: QUALITY_HEX[quality] || fallbackColor }
}

// Internal slot names matching server EQUIPMENT_SLOTS
export const EQUIPMENT_SLOTS = ['武器', '头部', '胸部', '手部', '腿部', '脚部', '法器', '披风']

// Slot icon display names (for item detail)
export const SLOT_PIECE_NAMES: Record<number, string> = {
  0: '武器', 1: '头冠', 2: '胸甲',
  3: '手套', 4: '护腿', 5: '战靴',
  6: '法器', 7: '披风',
}

/**
 * Get affix display color based on value magnitude.
 * 7 tiers matching the 7 quality levels.
 */
export function getAffixColor(value: number): string {
  if (value <= 2) return '白色'
  if (value <= 7) return '绿色'
  if (value <= 15) return '蓝色'
  if (value <= 30) return '紫色'
  if (value <= 55) return '金色'
  if (value <= 100) return '红色'
  return '彩色'
}

export function affixTextStyle(value: number): Record<string, string> {
  return qualityTextStyle(getAffixColor(value))
}

export const MAP_NAMES: Record<number, string> = {
  1: '灵雾林',
  2: '聚灵药谷',
  3: '玄铁矿洞',
  4: '百草仙园',
  5: '碧波涧',
  6: '丹霞峰',
  7: '玄冥谷',
  8: '药神秘境',
  9: '天雷台',
  10: '金阙药宫',
  11: '太古遗迹',
  12: '混沌药墟',
}

// Realm config: baseExp for experience curve, cultivationRate for idle exp/s
export const REALM_CONFIG = [
  { name: '练气', baseExp: 2000, breakthroughRate: 1.00, cultivationRate: 20 },
  { name: '筑基', baseExp: 5000, breakthroughRate: 0.90, cultivationRate: 22 },
  { name: '金丹', baseExp: 20000, breakthroughRate: 0.80, cultivationRate: 25 },
  { name: '元婴', baseExp: 60000, breakthroughRate: 0.70, cultivationRate: 27 },
  { name: '化神', baseExp: 200000, breakthroughRate: 0.60, cultivationRate: 30 },
  { name: '炼虚', baseExp: 600000, breakthroughRate: 0.50, cultivationRate: 33 },
  { name: '合体', baseExp: 1500000, breakthroughRate: 0.40, cultivationRate: 36 },
  { name: '大乘', baseExp: 3000000, breakthroughRate: 0.30, cultivationRate: 39 },
  { name: '渡劫', baseExp: 6000000, breakthroughRate: 0.20, cultivationRate: 42 },
  { name: '仙尊', baseExp: 10000000, breakthroughRate: 0.15, cultivationRate: 45 },
  { name: '圣尊', baseExp: 15000000, breakthroughRate: 0.10, cultivationRate: 48 },
  { name: '道尊', baseExp: 20000000, breakthroughRate: 0.05, cultivationRate: 50 },
]

/**
 * Calculate exp required for a given sub-level within a realm.
 * Each sub-level costs progressively more.
 * Formula: baseExp × (0.4 + 0.2 × realmLevel)
 *   Level 1: 0.6x, Level 9: 2.2x
 */
export function getExpRequired(baseExp: number, realmLevel: number): number {
  const multiplier = 0.4 + 0.2 * realmLevel
  return Math.floor(baseExp * multiplier)
}

export const NAV_ITEMS = [
  { id: 'cave', label: '洞府', icon: '🏠', path: '/' },
  { id: 'character', label: '角色', icon: '👤', path: '/character' },
  { id: 'bag', label: '包裹', icon: '🎒', path: '/bag' },
  { id: 'map', label: '地图', icon: '🗺️', path: '/map' },
  { id: 'tower', label: '通天塔', icon: '🗼', path: '/tower' },
  { id: 'adventure', label: '历练', icon: '🌄', path: '/adventure' },
  { id: 'sect', label: '宗门', icon: '🏛️', path: '/sect' },
  { id: 'treasure', label: '灵宝阁', icon: '💎', path: '/treasure' },
  { id: 'arena', label: '斩仙台', icon: '⚔️', path: '/arena' },
  { id: 'title', label: '称号', icon: '🏅', path: '/titles' },
  { id: 'shop', label: '宝库', icon: '🏪', path: '/shop' },
  { id: 'market', label: '坊市', icon: '🏮', path: '/market' },
  { id: 'leaderboard', label: '排行榜', icon: '🏆', path: '/leaderboard' },
  { id: 'mail', label: '邮箱', icon: '✉️', path: '/mail' },
]

// Maps notification types to nav item IDs for red dot display
export const NAV_NOTIFICATION_MAP: Record<string, string> = {
  mail: 'mail',
}

export const API_BASE = '/api'

export const STAMINA_MAX = 1000
export const BAG_MAX = 200
export const BAG_INITIAL = 100

export const ITEM_QUALITIES: Record<string, string> = {
  '功法残卷': '金色',
  '天机密令': '金色',
  '仙界令牌': '金色',
  '挑战书': '金色',
}

export const MATERIAL_QUALITIES: Record<string, string> = {
  '灵铁': '紫色',
}

export const PILL_QUALITIES: Record<string, string> = {
  '疏经丹': '白色',
  '活血丹': '白色',
  '攻法丹': '绿色',
  '防法丹': '绿色',
  '金鼎丹': '绿色',
  '辟邪丹': '蓝色',
  '体力丹': '蓝色',
  '龙涎丹': '紫色',
  '突破丹': '紫色',
  '云虚丹': '金色',
  '浩元丹': '金色',
  '玄清丹': '红色',
  '混元丹': '彩色',
}

// Title color mapping
export const TITLE_COLORS: Record<string, string> = {
  white: '#d1d5db',
  green: '#4ade80',
  blue: '#60a5fa',
  purple: '#c084fc',
  gold: '#facc15',
  red: '#f87171',
  colorful: '#f472b6',
}

export const TITLE_GRADIENT = 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)'

export function titleTextStyle(color: string): Record<string, string> {
  if (color === 'colorful') {
    return {
      background: TITLE_GRADIENT,
      '-webkit-background-clip': 'text',
      '-webkit-text-fill-color': 'transparent',
      backgroundClip: 'text',
    }
  }
  return { color: TITLE_COLORS[color] || '#d1d5db' }
}
