// Game constants matching the server config
// IMPORTANT: Keep in sync with server/src/types/game.ts and server/src/config/index.ts.
// These values may drift from server config and cause discrepancies.

export const REALMS = [
  '练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '仙尊', '圣尊', '道尊',
]

// ══════════════════════════════════════════════
// 技能树配置
// ══════════════════════════════════════════════

export interface SkillTreeNode {
  level: number
  label: string
  bonus: string
}

export interface SkillTreeBranch {
  id: string
  name: string
  description: string
  maxLevel: number
  nodes: SkillTreeNode[]
}

export const SKILL_TREE_BRANCHES: SkillTreeBranch[] = [
  {
    id: 'combat',
    name: '斗战',
    description: '攻伐之能，逐级递增',
    maxLevel: 12,
    nodes: [
      { level: 1, label: '斗战', bonus: '普攻伤害+1% 技能伤害+1% 暴击率+0.5% 暴击伤害+2%' },
      { level: 2, label: '斗战', bonus: '普攻伤害+1.5% 技能伤害+1.5% 暴击率+0.5% 暴击伤害+3%' },
      { level: 3, label: '斗战', bonus: '普攻伤害+2% 技能伤害+2% 暴击率+0.5% 暴击伤害+3%' },
      { level: 4, label: '斗战', bonus: '普攻伤害+2.5% 技能伤害+2.5% 暴击率+1% 暴击伤害+4%' },
      { level: 5, label: '斗战', bonus: '普攻伤害+3% 技能伤害+3% 暴击率+1% 暴击伤害+4%' },
      { level: 6, label: '斗战', bonus: '普攻伤害+3.5% 技能伤害+3.5% 暴击率+1% 暴击伤害+5%' },
      { level: 7, label: '斗战', bonus: '普攻伤害+4% 技能伤害+4% 暴击率+1% 暴击伤害+5%' },
      { level: 8, label: '斗战', bonus: '普攻伤害+4.5% 技能伤害+4.5% 暴击率+1% 暴击伤害+6%' },
      { level: 9, label: '斗战', bonus: '普攻伤害+5% 技能伤害+5% 暴击率+1.5% 暴击伤害+6%' },
      { level: 10, label: '斗战', bonus: '普攻伤害+5.5% 技能伤害+5.5% 暴击率+1.5% 暴击伤害+7%' },
      { level: 11, label: '斗战', bonus: '普攻伤害+6% 技能伤害+6% 暴击率+1.5% 暴击伤害+7%' },
      { level: 12, label: '斗战', bonus: '普攻伤害+7% 技能伤害+7% 暴击率+2% 暴击伤害+8%' },
    ],
  },
  {
    id: 'farm',
    name: '灵植',
    description: '灵田产出，逐级递增',
    maxLevel: 12,
    nodes: [
      { level: 1, label: '灵植', bonus: '灵田产出+3%' },
      { level: 2, label: '灵植', bonus: '灵田产出+4%' },
      { level: 3, label: '灵植', bonus: '灵田产出+5%' },
      { level: 4, label: '灵植', bonus: '灵田产出+6%' },
      { level: 5, label: '灵植', bonus: '灵田产出+7%' },
      { level: 6, label: '灵植', bonus: '灵田产出+8%' },
      { level: 7, label: '灵植', bonus: '灵田产出+9%' },
      { level: 8, label: '灵植', bonus: '灵田产出+10%' },
      { level: 9, label: '灵植', bonus: '灵田产出+11%' },
      { level: 10, label: '灵植', bonus: '灵田产出+12%' },
      { level: 11, label: '灵植', bonus: '灵田产出+14%' },
      { level: 12, label: '灵植', bonus: '灵田产出+16%' },
    ],
  },
  {
    id: 'alchemy',
    name: '丹道',
    description: '炼丹产出，逐级递增',
    maxLevel: 12,
    nodes: [
      { level: 1, label: '丹道', bonus: '炼丹产出+3%' },
      { level: 2, label: '丹道', bonus: '炼丹产出+4%' },
      { level: 3, label: '丹道', bonus: '炼丹产出+5%' },
      { level: 4, label: '丹道', bonus: '炼丹产出+6%' },
      { level: 5, label: '丹道', bonus: '炼丹产出+7%' },
      { level: 6, label: '丹道', bonus: '炼丹产出+8%' },
      { level: 7, label: '丹道', bonus: '炼丹产出+9%' },
      { level: 8, label: '丹道', bonus: '炼丹产出+10%' },
      { level: 9, label: '丹道', bonus: '炼丹产出+11%' },
      { level: 10, label: '丹道', bonus: '炼丹产出+12%' },
      { level: 11, label: '丹道', bonus: '炼丹产出+14%' },
      { level: 12, label: '丹道', bonus: '炼丹产出+16%' },
    ],
  },
  {
    id: 'cultivation',
    name: '修炼',
    description: '修炼速度，逐级递增',
    maxLevel: 12,
    nodes: [
      { level: 1, label: '修炼', bonus: '修炼速度+3%' },
      { level: 2, label: '修炼', bonus: '修炼速度+4%' },
      { level: 3, label: '修炼', bonus: '修炼速度+5%' },
      { level: 4, label: '修炼', bonus: '修炼速度+6%' },
      { level: 5, label: '修炼', bonus: '修炼速度+7%' },
      { level: 6, label: '修炼', bonus: '修炼速度+8%' },
      { level: 7, label: '修炼', bonus: '修炼速度+9%' },
      { level: 8, label: '修炼', bonus: '修炼速度+10%' },
      { level: 9, label: '修炼', bonus: '修炼速度+11%' },
      { level: 10, label: '修炼', bonus: '修炼速度+12%' },
      { level: 11, label: '修炼', bonus: '修炼速度+14%' },
      { level: 12, label: '修炼', bonus: '修炼速度+16%' },
    ],
  },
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

/**
 * 品质边框样式：普通品质返回全色边框，彩色品质返回渐变边框
 */
export function qBorder(quality: string, width = '2px'): Record<string, string> {
  if (quality === '彩色') {
    return {
      border: `${width} solid transparent`,
      borderImage: 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc) 1',
    }
  }
  return { border: `${width} solid ${QUALITY_HEX[quality] || '#d1d5db'}` }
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

// Equipment piece → image URL mapping
export const EQUIPMENT_IMAGES: Record<string, string> = {
  // 剑类（武器）
  '木剑': '/img/equip/木剑.png',
  '青铜剑': '/img/equip/青铜剑.png',
  '精钢剑': '/img/equip/精钢剑.png',
  '玄铁剑': '/img/equip/玄铁剑.png',
  '灵玉剑': '/img/equip/灵玉剑.png',
  '天罡剑': '/img/equip/天罡剑.png',
  '混沌剑': '/img/equip/混沌剑.png',
  // 防具
  '粗布巾': '/img/equip/粗布巾.png',
  '粗布衣': '/img/equip/粗布衣.png',
  '粗布手套': '/img/equip/粗布手套.png',
  '粗布裤': '/img/equip/粗布裤.png',
  '粗布鞋': '/img/equip/粗布鞋.png',
  '粗布披风': '/img/equip/粗布披风.png',
  '青铜盔': '/img/equip/青铜盔.png',
  '青铜甲': '/img/equip/青铜甲.png',
  '青铜护手': '/img/equip/青铜护手.png',
  '青铜腿甲': '/img/equip/青铜腿甲.png',
  '青铜靴': '/img/equip/青铜靴.png',
  '青铜披风': '/img/equip/青铜披风.png',
  '精钢盔': '/img/equip/精钢盔.png',
  '精钢甲': '/img/equip/精钢甲.png',
  '精钢护手': '/img/equip/精钢护手.png',
  '精钢腿甲': '/img/equip/精钢腿甲.png',
  '精钢靴': '/img/equip/精钢靴.png',
  '精钢披风': '/img/equip/精钢披风.png',
  '玄铁盔': '/img/equip/玄铁盔.png',
  '玄铁甲': '/img/equip/玄铁甲.png',
  '玄铁护手': '/img/equip/玄铁护手.png',
  '玄铁腿甲': '/img/equip/玄铁腿甲.png',
  '玄铁靴': '/img/equip/玄铁靴.png',
  '玄铁披风': '/img/equip/玄铁披风.png',
  '灵玉冠': '/img/equip/灵玉冠.png',
  '灵玉袍': '/img/equip/灵玉袍.png',
  '灵玉护手': '/img/equip/灵玉护手.png',
  '灵玉裤': '/img/equip/灵玉裤.png',
  '灵玉靴': '/img/equip/灵玉靴.png',
  '灵玉披风': '/img/equip/灵玉披风.png',
  '天罡盔': '/img/equip/天罡盔.png',
  '天罡甲': '/img/equip/天罡甲.png',
  '天罡护手': '/img/equip/天罡护手.png',
  '天罡腿甲': '/img/equip/天罡腿甲.png',
  '天罡靴': '/img/equip/天罡靴.png',
  '天罡披风': '/img/equip/天罡披风.png',
  '混沌冠': '/img/equip/混沌冠.png',
  '混沌袍': '/img/equip/混沌袍.png',
  '混沌护手': '/img/equip/混沌护手.png',
  '混沌裤': '/img/equip/混沌裤.png',
  '混沌靴': '/img/equip/混沌靴.png',
  '混沌披风': '/img/equip/混沌披风.png',
  // 法器
  '桃木符': '/img/equip/桃木符.png',
  '青铜铃': '/img/equip/青铜铃.png',
  '镇魂环': '/img/equip/镇魂环.png',
  '玄铁印': '/img/equip/玄铁印.png',
  '灵玉珠': '/img/equip/灵玉珠.png',
  '天罡镜': '/img/equip/天罡镜.png',
  '混沌钟': '/img/equip/混沌钟.png',
  // 道具
  '挑战书': '/img/tiaozhanshu.png',
  '天机密令': '/img/tianjimiling.png',
  '功法残卷': '/img/gongfacanjuan.png',
  '仙界令牌': '/img/xianjielingpai.png',
  '灵铁': '/img/lingtie.png',
  '灵泉': '/img/lingquan.png',
  '异火': '/img/yihuo.png',
}

export function getEquipImage(itemName: string): string {
  return EQUIPMENT_IMAGES[itemName] || '/img/danyao.png'
}

/**
 * 计算单件装备的战力值，与服务端 AttributeService.computePower 权重一致
 * 公式：气血*0.5 + 攻击*5 + 技能*5 + 防御*5 + 暴击率*10 + 暴击伤害*0.5 + 闪避*10 + 速度*100
 * 基础属性受强化等级加成（每级+10%），词条属性不受强化加成
 */
export function computeEquipPower(item: any): number {
  if (!item) return 0
  const enhanceMult = 1 + (item.enhanceLevel || 0) * 0.10

  // 基础属性（受强化加成）
  const baseHp = (item.baseAttr?.hp || 0) * enhanceMult
  const baseAttack = (item.baseAttr?.attack || 0) * enhanceMult
  const baseSkill = (item.baseAttr?.skill || 0) * enhanceMult
  const baseDefense = (item.baseAttr?.defense || 0) * enhanceMult
  const baseDodge = (item.baseAttr?.dodge || 0) * enhanceMult

  // 词条属性（不受强化加成）
  let affixHp = 0, affixAttack = 0, affixSkill = 0, affixDefense = 0
  let affixCritRate = 0, affixCritDmg = 0, affixDodge = 0, affixSpeed = 0
  let affixLifeSteal = 0, affixControlImmune = 0
  let affixBlock = 0, affixThorns = 0, affixPenetrate = 0, affixHealAmplify = 0

  for (const affix of (item.affixes || [])) {
    const v = affix.value || 0
    switch (affix.type) {
      case '气血上限': case 'hp': affixHp += v; break
      case '普攻伤害': case 'attack': affixAttack += v; break
      case '技能伤害': case 'skill': affixSkill += v; break
      case '防御': case 'defense': affixDefense += v; break
      case '暴击率': case 'critRate': case 'crit_rate': affixCritRate += v; break
      case '暴击伤害': case 'critDmg': case 'crit_dmg': affixCritDmg += v; break
      case '闪避': case 'dodge': affixDodge += v; break
      case '攻击速度': case 'speed': affixSpeed += v; break
      case '生命偷取': case 'lifeSteal': affixLifeSteal += v; break
      case '免疫控制': case 'controlImmune': affixControlImmune += v; break
      case '格挡': case 'block': affixBlock += v; break
      case '反震': case 'thorns': affixThorns += v; break
      case '穿透': case 'penetrate': affixPenetrate += v; break
      case '治疗加深': case 'healAmplify': affixHealAmplify += v; break
    }
  }

  // 附魔属性（不受强化加成）
  let enchantHp = 0, enchantAttack = 0, enchantSkill = 0, enchantDefense = 0
  let enchantCritRate = 0, enchantCritDmg = 0
  if (item.enchant) {
    const v = item.enchant.value || 0
    switch (item.enchant.type) {
      case 'hp': enchantHp += v; break
      case 'attack': enchantAttack += v; break
      case 'skill': enchantSkill += v; break
      case 'defense': enchantDefense += v; break
      case 'critRate': enchantCritRate += v; break
      case 'critDmg': enchantCritDmg += v; break
      // allStats 是全属性加成，简化为四项主属性各加 value
      case 'allStats': enchantHp += v; enchantAttack += v; enchantSkill += v; enchantDefense += v; break
    }
  }

  const totalHp = baseHp + affixHp + enchantHp
  const totalAttack = baseAttack + affixAttack + enchantAttack
  const totalSkill = baseSkill + affixSkill + enchantSkill
  const totalDefense = baseDefense + affixDefense + enchantDefense
  const totalDodge = baseDodge + affixDodge

  const totalCritRate = affixCritRate + enchantCritRate
  const totalCritDmg = affixCritDmg + enchantCritDmg

  return Math.floor(
    totalHp * 0.5 +
    totalAttack * 5 +
    totalSkill * 5 +
    totalDefense * 5 +
    totalCritRate * 10 +
    totalCritDmg * 0.5 +
    totalDodge * 10 +
    affixSpeed * 100 +
    affixLifeSteal * 10 +
    affixControlImmune * 20 +
    affixBlock * 10 +
    affixThorns * 15 +
    affixPenetrate * 10 +
    affixHealAmplify * 15
  )
}

// ══════════════════════════════════════════════
// 装备套装主题（按 T1-T7 排序，索引对应 tier）
// 与 server/src/types/game.ts 的 SET_THEMES 一致
// ══════════════════════════════════════════════
export const SET_THEMES = ['粗布套装', '青铜套装', '精钢套装', '玄铁套装', '灵玉套装', '天罡套装', '混沌套装']

/** 根据装备 setName 返回 tier 编号 (1-7)，如 '粗布套装·白色' → 1 */
export function getTierFromSet(setName: string): number | null {
  if (!setName) return null
  const theme = setName.split('·')[0]
  const idx = SET_THEMES.indexOf(theme as typeof SET_THEMES[number])
  return idx >= 0 ? idx + 1 : null
}

const TIER_BADGE_COLORS = ['#9ca3af', '#4ade80', '#60a5fa', '#c084fc', '#d4a574', '#f87171', '#f472b6']

/** T1-T7 标签样式，颜色随 tier 递增 */
export function tierBadgeStyle(tier: number): Record<string, string> {
  const c = TIER_BADGE_COLORS[Math.min(tier, 7) - 1]
  return { background: `${c}30`, color: c, border: `1px solid ${c}50` }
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
  14: '混沌深渊',
}

// Realm config: baseExp for experience curve, cultivationRate for idle exp/s
export const REALM_CONFIG = [
  { name: '练气', baseExp: 2000, breakthroughRate: 1.00, cultivationRate: 20 },
  { name: '筑基', baseExp: 5000, breakthroughRate: 0.90, cultivationRate: 28 },
  { name: '金丹', baseExp: 20000, breakthroughRate: 0.80, cultivationRate: 40 },
  { name: '元婴', baseExp: 60000, breakthroughRate: 0.70, cultivationRate: 55 },
  { name: '化神', baseExp: 200000, breakthroughRate: 0.60, cultivationRate: 75 },
  { name: '炼虚', baseExp: 600000, breakthroughRate: 0.50, cultivationRate: 100 },
  { name: '合体', baseExp: 1000000, breakthroughRate: 0.40, cultivationRate: 135 },
  { name: '大乘', baseExp: 2000000, breakthroughRate: 0.30, cultivationRate: 180 },
  { name: '渡劫', baseExp: 3500000, breakthroughRate: 0.30, cultivationRate: 240 },
  { name: '仙尊', baseExp: 5000000, breakthroughRate: 0.25, cultivationRate: 320 },
  { name: '圣尊', baseExp: 7500000, breakthroughRate: 0.20, cultivationRate: 420 },
  { name: '道尊', baseExp: 12000000, breakthroughRate: 0.15, cultivationRate: 550 },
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
  { id: 'quest', label: '任务', icon: '📜', path: '/quest' },
  { id: 'map', label: '地图', icon: '🗺️', path: '/map' },
  { id: 'sect', label: '宗门', icon: '🏛️', path: '/sect' },
  { id: 'skill-tree', label: '悟道图', icon: '🌳', path: '/skill-tree' },
  { id: 'tower', label: '通天塔', icon: '🗼', path: '/tower' },
  { id: 'treasure', label: '灵宝阁', icon: '💎', path: '/treasure' },
  { id: 'arena', label: '斩仙台', icon: '⚔️', path: '/arena' },
  { id: 'leaderboard', label: '排行榜', icon: '🏆', path: '/leaderboard' },
  { id: 'farm', label: '灵田', icon: '🌿', path: '/farm' },
  { id: 'alchemy', label: '炼丹', icon: '⚗️', path: '/alchemy' },
  { id: 'shop', label: '宝库', icon: '🏪', path: '/shop' },
  { id: 'market', label: '坊市', icon: '🏮', path: '/market' },
  { id: 'title', label: '称号', icon: '🏅', path: '/titles' },
  { id: 'achievement', label: '成就', icon: '🎯', path: '/achievements' },
  { id: 'mail', label: '邮箱', icon: '✉️', path: '/mail' },
  { id: 'monthly-card', label: '月卡', icon: '💫', path: '/monthly-card' },
]

// Maps notification types to nav item IDs for red dot display
export const NAV_NOTIFICATION_MAP: Record<string, string> = {
  mail: 'mail',
  quest: 'quest',
  map: 'map',
  'skill-tree': 'skill-tree',
  treasure: 'treasure',
  farm: 'farm',
  alchemy: 'alchemy',
  shop: 'shop',
  title: 'title',
  achievement: 'achievement',
  checkin: 'checkin',
}

export const API_BASE = '/api'

export const STAMINA_MAX = 200
export const BAG_MAX = 200
export const BAG_INITIAL = 100

export const ITEM_QUALITIES: Record<string, string> = {
  '挑战书': '蓝色',
  '功法残卷': '紫色',
  '天机密令': '紫色',
  '仙界令牌': '金色',
  '天界令牌': '红色',
  '灵泉': '金色',
  '异火': '金色',
}

export const MATERIAL_QUALITIES: Record<string, string> = {
  '灵铁': '紫色',
  // 灵田草药
  '凝露草': '白色',
  '青铜叶': '白色',
  '血玉参': '绿色',
  '青灵藤': '绿色',
  '紫纹花': '蓝色',
  '冰晶草': '蓝色',
  '千年灵芝': '紫色',
  '龙须藤': '紫色',
  '金纹果': '金色',
  '天元花': '金色',
  '龙血芝': '红色',
  '九阳草': '红色',
  '七彩莲': '彩色',
  '仙灵果': '彩色',
  // BOSS附魔材料
  '树妖精魄': '绿色',
  '蟒王毒囊': '绿色',
  '玄铁精髓': '蓝色',
  '丹鹤灵羽': '蓝色',
  '蛟龙鳞片': '紫色',
  '火凤翎羽': '紫色',
  '玄冥鬼气': '紫色',
  '药神残念': '紫色',
  '雷公雷印': '金色',
  '药灵精华': '金色',
  '古兽精血': '红色',
  '道蕴灵核': '红色',
  '混元道种': '彩色',
  '混沌真炎': '彩色',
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
  '涅槃丹': '红色',
  '混元丹': '彩色',
  '鸿蒙丹': '彩色',
  '忘尘丹': '彩色',
}

// 灵田草药完整配置（与服务端保持一致）
export interface FarmHerb {
  id: string
  name: string
  rarity: number
  growthTime: number
  expReward: number
}

export const FARM_HERBS: FarmHerb[] = [
  { id: 'herb_ninglu',  name: '凝露草',  rarity: 0, growthTime: 3600,  expReward: 10 },
  { id: 'herb_qingtong', name: '青铜叶',  rarity: 0, growthTime: 3600,  expReward: 8 },
  { id: 'herb_xuecan',  name: '血玉参',  rarity: 1, growthTime: 7200,  expReward: 15 },
  { id: 'herb_qingling', name: '青灵藤',  rarity: 1, growthTime: 7200,  expReward: 12 },
  { id: 'herb_ziwen',   name: '紫纹花',  rarity: 2, growthTime: 10800, expReward: 20 },
  { id: 'herb_bingjing', name: '冰晶草',  rarity: 2, growthTime: 10800, expReward: 18 },
  { id: 'herb_qiannian', name: '千年灵芝', rarity: 3, growthTime: 14400, expReward: 30 },
  { id: 'herb_longxu',  name: '龙须藤',  rarity: 3, growthTime: 14400, expReward: 27 },
  { id: 'herb_jinwen',  name: '金纹果',  rarity: 4, growthTime: 18000, expReward: 40 },
  { id: 'herb_tianyuan', name: '天元花',  rarity: 4, growthTime: 18000, expReward: 36 },
  { id: 'herb_longxue', name: '龙血芝',  rarity: 5, growthTime: 21600, expReward: 50 },
  { id: 'herb_jiuyang', name: '九阳草',  rarity: 5, growthTime: 21600, expReward: 45 },
  { id: 'herb_qicai',   name: '七彩莲',  rarity: 6, growthTime: 25200, expReward: 60 },
  { id: 'herb_xianling', name: '仙灵果',  rarity: 6, growthTime: 25200, expReward: 55 },
]

// 所有草药统一使用灵草图片
FARM_HERBS.forEach(h => { EQUIPMENT_IMAGES[h.name] = '/img/lingcao.png' })

// 灵田草药品质映射（名称 -> 品质）
export const FARM_HERB_QUALITIES: Record<string, string> = {
  '凝露草': '白色',
  '青铜叶': '白色',
  '血玉参': '绿色',
  '青灵藤': '绿色',
  '紫纹花': '蓝色',
  '冰晶草': '蓝色',
  '千年灵芝': '紫色',
  '龙须藤': '紫色',
  '金纹果': '金色',
  '天元花': '金色',
  '龙血芝': '红色',
  '九阳草': '红色',
  '七彩莲': '彩色',
  '仙灵果': '彩色',
}

// 灵田草药稀有度索引 -> 品质名称
export const FARM_RARITY_QUALITIES = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色']

// 灵田草药稀有度解锁等级
export const FARM_RARITY_UNLOCK_LEVELS = [
  { rarity: 0, level: 1, name: '白色' },
  { rarity: 1, level: 5, name: '绿色' },
  { rarity: 2, level: 10, name: '蓝色' },
  { rarity: 3, level: 15, name: '紫色' },
  { rarity: 4, level: 20, name: '金色' },
  { rarity: 5, level: 25, name: '红色' },
  { rarity: 6, level: 30, name: '彩色' },
]

// 炼丹系统
export interface PillRecipe {
  pillName: string
  herbName: string
  quantity: number
  unlockLevel: number
}

export const PILL_RECIPES: PillRecipe[] = [
  { pillName: '疏经丹', herbName: '凝露草', quantity: 2, unlockLevel: 1 },
  { pillName: '活血丹', herbName: '青铜叶', quantity: 2, unlockLevel: 1 },
  { pillName: '攻法丹', herbName: '血玉参', quantity: 2, unlockLevel: 5 },
  { pillName: '防法丹', herbName: '青灵藤', quantity: 2, unlockLevel: 5 },
  { pillName: '金鼎丹', herbName: '紫纹花', quantity: 2, unlockLevel: 5 },
  { pillName: '辟邪丹', herbName: '冰晶草', quantity: 2, unlockLevel: 10 },
  { pillName: '体力丹', herbName: '千年灵芝', quantity: 2, unlockLevel: 10 },
  { pillName: '龙涎丹', herbName: '龙须藤', quantity: 2, unlockLevel: 15 },
  { pillName: '突破丹', herbName: '金纹果', quantity: 2, unlockLevel: 15 },
  { pillName: '云虚丹', herbName: '天元花', quantity: 2, unlockLevel: 20 },
  { pillName: '浩元丹', herbName: '龙血芝', quantity: 2, unlockLevel: 20 },
  { pillName: '玄清丹', herbName: '九阳草', quantity: 2, unlockLevel: 25 },
  { pillName: '涅槃丹', herbName: '九阳草', quantity: 2, unlockLevel: 25 },
  { pillName: '混元丹', herbName: '七彩莲', quantity: 2, unlockLevel: 30 },
  { pillName: '鸿蒙丹', herbName: '仙灵果', quantity: 2, unlockLevel: 30 },
  { pillName: '忘尘丹', herbName: '七彩莲', quantity: 3, unlockLevel: 30 },
]

export const ALCHEMY_QUALITY_NAMES = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色']
export const ALCHEMY_REFINE_TIMES = [600, 1200, 1800, 2400, 3000, 3600, 4200]

export const ALCHEMY_UNLOCK_LEVELS = [
  { rarity: 0, level: 1, name: '白色' },
  { rarity: 1, level: 5, name: '绿色' },
  { rarity: 2, level: 10, name: '蓝色' },
  { rarity: 3, level: 15, name: '紫色' },
  { rarity: 4, level: 20, name: '金色' },
  { rarity: 5, level: 25, name: '红色' },
  { rarity: 6, level: 30, name: '彩色' },
]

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

// ══════════════════════════════════════════════
// 宗门工坊 - BOSS附魔材料
// ══════════════════════════════════════════════

export interface EnchantMaterial {
  bossId: number
  bossName: string
  mapId: number
  mapName: string
  materialName: string
  description: string
  effectType: string
  effectValue: number
  effectLabel: string
}

export const ENCHANT_MATERIALS: EnchantMaterial[] = [
  { bossId: 6, bossName: '千年树妖', mapId: 1, mapName: '灵雾林', materialName: '树妖精魄', description: '千年树妖的精魄，可附魔给装备增加暴击伤害', effectType: 'critDmg', effectValue: 5, effectLabel: '暴击伤害+5%' },
  { bossId: 12, bossName: '药谷蟒王', mapId: 2, mapName: '聚灵药谷', materialName: '蟒王毒囊', description: '药谷蟒王的毒囊，可附魔给装备增加普攻伤害', effectType: 'attack', effectValue: 3, effectLabel: '普攻伤害+3%' },
  { bossId: 18, bossName: '玄铁巨人', mapId: 3, mapName: '玄铁矿洞', materialName: '玄铁精髓', description: '玄铁巨人的核心精髓，可附魔给装备增加防御', effectType: 'defense', effectValue: 40, effectLabel: '防御+40' },
  { bossId: 24, bossName: '药园丹鹤', mapId: 4, mapName: '百草仙园', materialName: '丹鹤灵羽', description: '药园丹鹤的灵羽，可附魔给装备增加技能伤害', effectType: 'skill', effectValue: 3, effectLabel: '技能伤害+3%' },
  { bossId: 30, bossName: '碧波蛟龙', mapId: 5, mapName: '碧波涧', materialName: '蛟龙鳞片', description: '碧波蛟龙的鳞片，可附魔给装备增加气血上限', effectType: 'hp', effectValue: 5, effectLabel: '气血+5%' },
  { bossId: 36, bossName: '丹霞火凤', mapId: 6, mapName: '丹霞峰', materialName: '火凤翎羽', description: '丹霞火凤的翎羽，可附魔给装备增加暴击率', effectType: 'critRate', effectValue: 3, effectLabel: '暴击率+3%' },
  { bossId: 42, bossName: '玄冥鬼王', mapId: 7, mapName: '玄冥谷', materialName: '玄冥鬼气', description: '玄冥鬼王的鬼气精华，可附魔给装备增加技能伤害', effectType: 'skill', effectValue: 5, effectLabel: '技能伤害+5%' },
  { bossId: 48, bossName: '药神残影', mapId: 8, mapName: '药神秘境', materialName: '药神残念', description: '药神残影的残留意念，可附魔给装备增加气血恢复', effectType: 'hp', effectValue: 8, effectLabel: '气血+8%' },
  { bossId: 54, bossName: '雷公残灵', mapId: 9, mapName: '天雷台', materialName: '雷公雷印', description: '雷公残灵的雷印之力，可附魔给装备增加暴击伤害', effectType: 'critDmg', effectValue: 10, effectLabel: '暴击伤害+10%' },
  { bossId: 60, bossName: '丹药化灵', mapId: 10, mapName: '金阙药宫', materialName: '药灵精华', description: '丹药化灵的精华，可附魔给装备增加全属性', effectType: 'allStats', effectValue: 2, effectLabel: '全属性+2%' },
  { bossId: 66, bossName: '古兽残魂王', mapId: 11, mapName: '太古遗迹', materialName: '古兽精血', description: '古兽残魂王的精血，可附魔给装备增加攻击', effectType: 'attack', effectValue: 5, effectLabel: '普攻伤害+5%' },
  { bossId: 72, bossName: '道蕴药兽', mapId: 12, mapName: '混沌药墟', materialName: '道蕴灵核', description: '道蕴药兽的灵核，可附魔给装备增加全属性', effectType: 'allStats', effectValue: 3, effectLabel: '全属性+3%' },
  // 圣墟（终局团本）
  { bossId: 78, bossName: '圣墟之主·混', mapId: 14, mapName: '混沌深渊', materialName: '混元道种', description: '圣墟之主的道种精华，可附魔给装备增加全属性', effectType: 'allStats', effectValue: 5, effectLabel: '全属性+5%' },
  { bossId: 84, bossName: '深渊之主·沌', mapId: 14, mapName: '混沌深渊', materialName: '混沌真炎', description: '深渊之主的本源真炎，可附魔给装备增加暴击伤害', effectType: 'critDmg', effectValue: 15, effectLabel: '暴击伤害+15%' },
]

// 所有附魔材料统一使用附魔材料图片
ENCHANT_MATERIALS.forEach(m => { EQUIPMENT_IMAGES[m.materialName] = '/img/fumocailiao.png' })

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

// ══════════════════════════════════════════════
// 每日签到
// ══════════════════════════════════════════════

export interface CheckinReward {
  day: number
  type: 'spiritStones' | 'pill' | 'material' | 'item' | 'equipment' | 'skill'
  name: string
  quantity: number
  quality?: string
  description: string
}

export const CHECKIN_TOTAL_DAYS = 30
export const MAX_MAKEUP_PER_MONTH = 5

export const DAILY_CHECKIN_REWARDS: CheckinReward[] = [
  { day: 1,  type: 'equipment',    name: '木剑',    quantity: 1, quality: '白色', description: '木剑' },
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
]
