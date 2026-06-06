<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { getBag, expandBag, equipItem, unequipItem, useItem, getSetBonuses, getSkills, equipSkill, unequipSkill, getEquipment, toggleEquipmentLock, toggleSkillLock } from '../services/gameApi'
import ConfirmDialog from './ConfirmDialog.vue'
import { QUALITY_HEX, qualityTextStyle, affixTextStyle, getEquipImage, SLOT_PIECE_NAMES, EQUIPMENT_SLOTS, QUALITIES, PILL_QUALITIES, ITEM_QUALITIES, MATERIAL_QUALITIES, computeEquipPower, qBorder, getTierFromSet, tierBadgeStyle } from '../utils/constants'
import { formatNumber } from '../utils/format'

const characterStore = useCharacterStore()
const char = computed(() => characterStore.character)
const ui = useUiStore()

const props = withDefaults(defineProps<{
  compact?: boolean
}>(), {
  compact: false,
})

const activeTab = ref('全部')
const bagData = ref<any>(null)
const loading = ref(false)
const tabs = ['全部', '装备', '功法', '丹药', '材料', '道具']
const selectedItem = ref<any>(null)

const allEquipment = ref<any[]>([])

// Equipped equipment map for power comparison
const equippedMap = computed(() => {
  const map: Record<number, any> = {}
  for (const eq of allEquipment.value) {
    if (eq.isEquipped) map[eq.equipSlot] = eq
  }
  return map
})

function getEquipPowerDiff(item: any): number | null {
  if (item.isEquipped) return null
  const equipped = equippedMap.value[item.equipSlot]
  if (!equipped) return null
  return computeEquipPower(item) - computeEquipPower(equipped)
}

const equipmentList = computed(() => {
  const list = bagData.value?.equipment || []
  return [...list].sort((a: any, b: any) => {
    const qA = QUALITIES.indexOf(a.quality)
    const qB = QUALITIES.indexOf(b.quality)
    return qB - qA
  })
})
const pillInventory = computed(() => {
  const inv = bagData.value?.pillInventory || {}
  return Object.entries(inv)
    .filter(([name]) => !MATERIAL_NAMES.includes(name) && !ITEM_NAMES.includes(name))
    .map(([name, qty]) => ({ name, qty: qty as number }))
})
const totalItems = computed(() => bagData.value?.usedCount ?? (
  (bagData.value?.equipment?.length || 0)
  + (bagData.value?.skills?.length || 0)
  + Object.keys(bagData.value?.pillInventory || {}).length
  + Object.keys(bagData.value?.materialInventory || {}).length
))

const MATERIAL_NAMES = Object.keys(MATERIAL_QUALITIES)
const ITEM_NAMES = ['功法残卷', '天机密令', '仙界令牌', '挑战书', '灵泉', '异火']

const pillMaterials = computed(() => {
  const mats: Record<string, number> = {}
  if (char.value?.carbon > 0) {
    mats['灵铁'] = char.value.carbon
  }
  // 收获的草药（materialInventory）
  if (bagData.value?.materialInventory) {
    for (const [name, qty] of Object.entries(bagData.value.materialInventory)) {
      if ((qty as number) > 0 && !ITEM_NAMES.includes(name)) {
        mats[name] = (mats[name] || 0) + (qty as number)
      }
    }
  }
  return mats
})

const itemItems = computed(() => {
  const inv = bagData.value?.pillInventory || {}
  const matInv = bagData.value?.materialInventory || {}
  const items: Record<string, number> = {}
  for (const [name, qty] of Object.entries(inv)) {
    if (ITEM_NAMES.includes(name) && name !== '仙界令牌' && (qty as number) > 0) {
      items[name] = qty as number
    }
  }
  for (const [name, qty] of Object.entries(matInv)) {
    if (ITEM_NAMES.includes(name) && name !== '仙界令牌' && (qty as number) > 0) {
      items[name] = (items[name] || 0) + (qty as number)
    }
  }
  // 仙界令牌 uses dedicated heavenTokens field exclusively
  const tokenCount = char.value?.heavenTokens || bagData.value?.heavenTokens || 0
  if (tokenCount > 0) {
    items['仙界令牌'] = tokenCount
  }
  return items
})

/** 过滤掉附魔词条，避免旧数据中的 enchant_ 混入随机词条显示 */
const normalAffixes = computed(() => {
  return (selectedItem.value?.affixes || []).filter((a: any) => a.type && !a.type.startsWith('enchant_'))
})

const MATERIAL_DESCRIPTIONS: Record<string, string> = {
  '灵铁': '用于装备强化，通过分解装备获得',
  '凝露草': '灵田种植获得的草药，可用于炼丹',
  '青铜叶': '灵田种植获得的草药，可用于炼丹',
  '血玉参': '灵田种植获得的草药，可用于炼丹',
  '青灵藤': '灵田种植获得的草药，可用于炼丹',
  '紫纹花': '灵田种植获得的草药，可用于炼丹',
  '冰晶草': '灵田种植获得的草药，可用于炼丹',
  '千年灵芝': '灵田种植获得的草药，可用于炼丹',
  '龙须藤': '灵田种植获得的草药，可用于炼丹',
  '金纹果': '灵田种植获得的草药，可用于炼丹',
  '天元花': '灵田种植获得的草药，可用于炼丹',
  '龙血芝': '灵田种植获得的草药，可用于炼丹',
  '九阳草': '灵田种植获得的草药，可用于炼丹',
  '七彩莲': '灵田种植获得的草药，可用于炼丹',
  '仙灵果': '灵田种植获得的草药，可用于炼丹',
}

const ITEM_DESCRIPTIONS: Record<string, string> = {
  '功法残卷': '用于在宝库中抽取功法，通过击败妖兽获得',
  '天机密令': '用于在宝库中抽取丹药，通过击败妖兽获得',
  '仙界令牌': '挑战圣墟团本所需',
  // '天界令牌': '圣墟中掉落的终极令牌，可在未来兑换稀有物品',
  '挑战书': '用于在斩仙台挑战其他修士，挑战失败不消耗',
  '灵泉': '浇灌灵田可缩减草药生长时间10分钟（在灵田界面使用）',
  '异火': '释放后可缩减丹药炼制时间5分钟（在炼丹界面使用）',
}

const MATERIAL_ICONS: Record<string, string> = {
  '灵铁': '●',
}

const ITEM_ICONS: Record<string, string> = {
  '功法残卷': '📜',
  '天机密令': '◇',
  '仙界令牌': '◇',
  // '天界令牌': '◆',
  '挑战书': '📜',
}

const selectedMaterial = ref('')
const selectedBagItem = ref('')

function selectMaterial(name: string) {
  selectedMaterial.value = selectedMaterial.value === name ? '' : name
}
function clearMaterial() {
  selectedMaterial.value = ''
}
function selectBagItem(name: string) {
  selectedBagItem.value = selectedBagItem.value === name ? '' : name
}
function clearBagItem() {
  selectedBagItem.value = ''
}

const PILL_DESCRIPTIONS: Record<string, string> = {
  '突破丹': '提高突破概率，每颗+5%成功率（在突破界面自动消耗）',
  '疏经丹': '增加20%修为获取速度，持续1小时（可叠加时长）',
  '活血丹': '战斗中每秒恢复1%最大气血，持续1小时（可叠加时长）',
  '攻法丹': '增加10%普攻伤害和技能伤害，持续1小时（可叠加时长）',
  '防法丹': '受到的所有伤害减少10%，持续1小时（可叠加时长）',
  '龙涎丹': '在血量掉到10%自动恢复30%最大气血，持续1小时（可叠加时长）',
  '浩元丹': '在血量掉到10%自动恢复100%最大气血，持续1小时（可叠加时长）',
  '云虚丹': '获得10000经验值',
  '玄清丹': '获得升至下一级所需的50%经验',
  '金鼎丹': '战斗中获得护盾，护盾值为最大气血的20%，持续1小时（可叠加时长）',
  '辟邪丹': '开局损失30%当前气血，增加20%普攻伤害，持续1小时（可叠加时长）',
  '体力丹': '恢复10体力（每日限10颗）',
  '混元丹': '永久提升10%最大气血',
  '涅槃丹': '战斗中被击败时以100%气血复活（每场限一次），持续1小时',
  '鸿蒙丹': '战斗中获得25%全属性加成，持续1小时',
  '忘尘丹': '重置悟道图，返还所有悟道点',
}

const setBonuses = ref<any[]>([])
const skillsList = ref<any[]>([])

const emit = defineEmits<{
  dataChange: []
}>()

onMounted(() => {
  loadBag()
  document.addEventListener('keydown', handleKeydown)
})
onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown)
})

// 角色数据变化时刷新背包（如在其他页面装备/卸下功法）
watch(() => characterStore.character, () => {
  if (!characterStore.character) return
  loadBag()
}, { deep: false })

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') clearSelection()
}

async function loadBag() {
  loading.value = true
  try {
    const [bagRes, equipRes] = await Promise.all([
      getBag(),
      getEquipment().catch(() => ({ data: [] }))
    ])
    bagData.value = bagRes.data
    allEquipment.value = equipRes.data || []
    await loadSetBonuses()
    await loadSkills()
  } catch (e) { console.error(e) }
  finally { loading.value = false }
}

async function loadSkills() {
  try {
    const r: any = await getSkills()
    // 背包只显示有剩余数量的功法
    const raw = (r.data?.skills || []).filter((sk: any) => sk.quantity > 0)
    raw.sort((a: any, b: any) => {
      const qA = QUALITIES.indexOf(a.rarity)
      const qB = QUALITIES.indexOf(b.rarity)
      return qB - qA
    })
    skillsList.value = raw
  } catch { /* ignore */ }
}

async function loadSetBonuses() {
  try {
    const r: any = await getSetBonuses()
    if (r.data) {
      setBonuses.value = r.data
    }
  } catch { /* ignore */ }
}

function getSetForItem(item: any): { tiers: Array<{ tier: number; desc: string; unlocked: boolean }> } | null {
  const set = setBonuses.value.find((s: any) => s.setName === item.setName)
  if (!set || !set.bonuses) return null
  const tiers = Object.entries(set.bonuses).map(([tier, info]: [string, any]) => ({
    tier: parseInt(tier),
    desc: info.desc || info,
    unlocked: info.unlocked ?? (set.count >= parseInt(tier)),
  })).sort((a, b) => a.tier - b.tier)
  return { tiers }
}

function formatAffixName(type: string): string {
  if (!type) return ''
  // 兼容旧数据中的 enchant_ 前缀附魔词条
  const raw = type.replace(/^enchant_/, '')
  const map: Record<string, string> = {
    'attack': '普攻伤害', 'skill': '技能伤害', 'defense': '防御',
    'hp': '气血上限', 'dodge': '闪避',
    'critRate': '暴击率', 'critDmg': '暴击伤害',
    'crit_rate': '暴击率', 'crit_dmg': '暴击伤害',
    'lifeSteal': '生命偷取', 'controlImmune': '免疫控制',
    'block': '格挡', 'thorns': '反震', 'penetrate': '穿透', 'healAmplify': '治疗加深',
    '气血': '气血上限', '防御力': '防御', '攻速': '攻击速度',
  }
  return map[raw] || type
}


async function hEquip(id: string) {
  try {
    await equipItem(id)
    ui.showToast('装备成功', 'success')
    await Promise.all([loadBag(), characterStore.fetchCharacter()])
    await nextTick()
    if (selectedItem.value && selectedItem.value._id === id) {
      const fresh = bagData.value?.equipment?.find((e: any) => e._id === id)
      if (fresh) selectedItem.value = { ...fresh }
    }
    emit('dataChange')
  } catch (e: any) {
    ui.showToast(e?.message || '装备失败', 'error')
  }
}
async function hUnequip(id: string) {
  try {
    await unequipItem(id)
    ui.showToast('卸下成功', 'success')
    await Promise.all([loadBag(), characterStore.fetchCharacter()])
    await nextTick()
    if (selectedItem.value && selectedItem.value._id === id) {
      const fresh = bagData.value?.equipment?.find((e: any) => e._id === id)
      if (fresh) selectedItem.value = { ...fresh }
    }
    emit('dataChange')
  } catch (e: any) {
    ui.showToast(e?.message || '卸下失败', 'error')
  }
}
async function hExpand() {
  showExpandConfirm.value = true
}
async function confirmExpand() {
  expandConfirmLoading.value = true
  try {
    const r: any = await expandBag()
    showExpandConfirm.value = false
    ui.showToast(`扩容至 ${r.data.newCapacity} 格`, 'success')
    await Promise.all([characterStore.fetchCharacter(), loadBag()])
  } catch (e: any) {
    ui.showToast(e?.message || '扩容失败', 'error')
  } finally {
    expandConfirmLoading.value = false
  }
}

async function hUsePill(pillName: string) {
  try {
    const r: any = await useItem('pill', pillName, 1)
    ui.showToast(`使用 ${pillName} 成功`, 'success')
    await Promise.all([characterStore.fetchCharacter(), loadBag()])
    clearSelection()
    emit('dataChange')
  } catch (e: any) {
    ui.showToast(e?.message || '使用失败', 'error')
  }
}

function isSkillEquipped(skillId: string): boolean {
  return char.value?.equippedSkills?.includes(skillId) || false
}

async function hEquipSkill(id: string) {
  try {
    await equipSkill(id)
    ui.showToast('装备成功', 'success')
    // Refresh character first so equippedSkills is current, then filter skills list
    await characterStore.fetchCharacter()
    await loadSkills()
    emit('dataChange')
  } catch (e: any) {
    ui.showToast(e?.message || '装备失败', 'error')
  }
}
async function hUnequipSkill(id: string) {
  try {
    await unequipSkill(id)
    ui.showToast('卸下成功', 'success')
    await characterStore.fetchCharacter()
    await loadSkills()
    emit('dataChange')
  } catch (e: any) {
    ui.showToast(e?.message || '卸下失败', 'error')
  }
}

// --- Lock Toggle ---
async function handleToggleEquipLock(e: any, id: string) {
  e.stopPropagation()
  try {
    await toggleEquipmentLock(id)
    // 刷新背包数据中的锁定状态
    const eq = bagData.value?.equipment?.find((x: any) => x._id === id)
    if (eq) eq.locked = !eq.locked
    if (selectedItem.value?._id === id) selectedItem.value.locked = !selectedItem.value.locked
  } catch { /* ignore */ }
}

async function handleToggleSkillLock(e: any, id: string) {
  e.stopPropagation()
  try {
    await toggleSkillLock(id)
    const sk = bagData.value?.skills?.find((x: any) => x._id === id)
    if (sk) sk.locked = !sk.locked
    if (selectedItem.value?._id === id) selectedItem.value.locked = !selectedItem.value.locked
  } catch { /* ignore */ }
}

// --- Selection ---
function selectItem(item: any) {
  if (selectedItem.value?._id === item._id && !selectedItem.value.type) {
    clearSelection()
    return
  }
  selectedItem.value = { ...item }
}

function selectPill(pill: { name: string; qty: number }) {
  if (selectedItem.value?.type === 'pill' && selectedItem.value?.name === pill.name) {
    clearSelection()
    return
  }
  selectedItem.value = { type: 'pill', ...pill }
}

function selectSkill(sk: any) {
  const skillData = { ...(sk._doc || sk), type: 'skill' }
  if (selectedItem.value?._id === sk._id) {
    clearSelection()
    return
  }
  selectedItem.value = skillData
}

function clearSelection() {
  selectedItem.value = null
  selectedMaterial.value = ''
  selectedBagItem.value = ''
}

const searchQuery = ref('')
const showExpandConfirm = ref(false)
const expandConfirmLoading = ref(false)

const filteredEquipment = computed(() => {
  if (!searchQuery.value) return equipmentList.value
  const q = searchQuery.value.toLowerCase()
  return equipmentList.value.filter((item: any) =>
    (item.itemName || item.slotName || item.setName || '').toLowerCase().includes(q)
  )
})

const filteredPills = computed(() => {
  if (!searchQuery.value) return pillInventory.value
  const q = searchQuery.value.toLowerCase()
  return pillInventory.value.filter(pill => pill.name.toLowerCase().includes(q))
})

const filteredMaterials = computed(() => {
  if (!searchQuery.value) return pillMaterials.value
  const q = searchQuery.value.toLowerCase()
  const result: Record<string, number> = {}
  for (const [name, qty] of Object.entries(pillMaterials.value)) {
    if (name.toLowerCase().includes(q)) result[name] = qty
  }
  return result
})

const filteredItems = computed(() => {
  if (!searchQuery.value) return itemItems.value
  const q = searchQuery.value.toLowerCase()
  const result: Record<string, number> = {}
  for (const [name, qty] of Object.entries(itemItems.value)) {
    if (name.toLowerCase().includes(q)) result[name] = qty
  }
  return result
})

const filteredSkills = computed(() => {
  if (!searchQuery.value) return skillsList.value
  const q = searchQuery.value.toLowerCase()
  return skillsList.value.filter((sk: any) =>
    (sk.skillName || '').toLowerCase().includes(q)
  )
})

const showEmptyAll = computed(() =>
  filteredEquipment.value.length === 0 &&
  filteredPills.value.length === 0 &&
  Object.keys(filteredMaterials.value).length === 0 &&
  Object.keys(filteredItems.value).length === 0 &&
  filteredSkills.value.length === 0
)
</script>

<template>
  <div :class="compact ? 'h-full flex flex-col' : ''">
    <!-- Header -->
    <div class="flex items-center justify-between shrink-0">
      <div class="flex items-center gap-3">
        <h2 v-if="compact" class="card-title flex items-center gap-1.5">
          <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M20 6h-4V4c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2z"/>
          </svg>
          包裹
        </h2>
        <h1 v-else class="text-xl font-ink font-bold text-gold-400">包 裹</h1>
        <span class="text-xs text-depth-400 bg-white/[0.03] px-2.5 py-1 rounded border border-white/[0.05]">
          {{ totalItems }} / {{ bagData?.capacity || 100 }}
        </span>
      </div>
      <div class="flex items-center gap-1.5">
        <button v-if="!compact && (bagData?.capacity || 100) < 200" class="btn-secondary btn-sm" @click="hExpand">
          扩容
          <span class="text-[10px] text-depth-400 ml-1">
            {{ formatNumber(bagData?.nextExpandCost ?? 0) }}灵石 + {{ bagData?.nextExpandCarbonCost ?? 0 }}灵铁
          </span>
        </button>
      </div>
    </div>

    <!-- Tabs -->
    <div class="flex border-b border-white/[0.04] pb-3 mt-4 shrink-0 overflow-x-auto flex-nowrap gap-[2px]"
         style="-webkit-overflow-scrolling: touch; scrollbar-width: thin;">
      <button v-for="tab in tabs" :key="tab"
              class="tab !px-2.5" :class="activeTab === tab ? 'active' : ''"
              @click="activeTab = tab; clearSelection()">{{ tab }}</button>
    </div>

    <!-- Loading -->
    <div v-if="loading" :class="compact ? 'flex-1 flex items-center justify-center' : 'flex items-center justify-center py-16 shrink-0'">
      <span class="text-depth-400 text-sm animate-breathe">加载中...</span>
    </div>

    <!-- Tab Content -->
    <div v-if="!loading" :class="compact ? 'flex-1 overflow-y-auto min-h-0' : ''">

      <!-- Search -->
      <div class="relative mb-3" :class="activeTab === '全部' ? '' : 'mt-1'">
        <span class="absolute left-3 top-1/2 -translate-y-1/2 text-depth-400 text-sm pointer-events-none">⌕</span>
        <input v-model="searchQuery"
               type="text"
               placeholder="搜索物品名称..."
               class="w-full bg-white/[0.03] border border-white/[0.08] rounded py-2 pl-8 pr-8 text-xs text-depth-200 placeholder-depth-500 focus:outline-none focus:border-jade-400/30 focus:bg-white/[0.05] transition-all" />
        <button v-if="searchQuery"
                class="absolute right-2 top-1/2 -translate-y-1/2 text-depth-500 hover:text-depth-300 text-xs leading-none"
                @click="searchQuery = ''">✕</button>
      </div>

      <!-- ======== EQUIPMENT ======== -->
      <template v-if="activeTab === '装备'">
        <div v-if="filteredEquipment.length === 0"
             class="flex flex-col items-center justify-center py-16 text-depth-400">
          <span class="text-3xl mb-3 opacity-30">📦</span>
          <span class="text-sm">{{ searchQuery && equipmentList.length > 0 ? '未找到匹配的装备' : '暂无装备' }}</span>
        </div>
        <div v-else class="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-7 lg:grid-cols-8 gap-1 mt-4">
          <div v-for="item in filteredEquipment" :key="item._id"
               class="relative group">
            <div class="w-full rounded flex flex-col items-center justify-center transition-all duration-200 relative overflow-hidden">
              <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectItem(item)" :style="{ ...qBorder(item.quality), backgroundImage: 'url(' + getEquipImage(item.itemName || item.slotName || item.setName) + ')' }">
                <span v-if="getTierFromSet(item.setName)"
                      class="absolute top-0 left-0 text-[10px] font-bold px-1.5 py-[1px] rounded-br z-10 leading-none"
                      :style="tierBadgeStyle(getTierFromSet(item.setName)!)">T{{ getTierFromSet(item.setName) }}</span>
                <span v-if="item.enhanceLevel > 0"
                      class="absolute top-0 right-0 text-[9px] font-bold text-gold-400 bg-depth-800/90 px-1 rounded border border-gold-400/20 leading-tight z-10">+{{ item.enhanceLevel }}</span>
                <span class="absolute bottom-0 left-0 right-0 text-center text-[11px] font-medium leading-snug truncate px-1 pb-0.5"
                      :style="qualityTextStyle(item.quality)">
                  {{ item.itemName || item.slotName || item.setName }}
                </span>
                <div v-if="item.isEquipped"
                     class="absolute bottom-4 left-0 right-0 flex items-center justify-center">
                  <span class="text-[9px] px-1.5 py-0.5 rounded-full text-jade-400 font-medium border border-jade-400/20"
                        style="background: rgba(110,231,183,0.1)">已装备</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>

      <!-- ======== PILLS ======== -->
      <template v-if="activeTab === '丹药'">
        <div v-if="filteredPills.length === 0"
             class="flex flex-col items-center justify-center py-16 text-depth-400">
          <span class="text-3xl mb-3 opacity-30">💊</span>
          <span class="text-sm">{{ searchQuery && pillInventory.length > 0 ? '未找到匹配的丹药' : '暂无丹药' }}</span>
        </div>
        <div v-else class="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-7 lg:grid-cols-8 gap-1 mt-4">
          <div v-for="pill in filteredPills" :key="pill.name"
               class="relative group">
            <div class="w-full rounded flex flex-col items-center justify-center transition-all duration-200 relative overflow-hidden">
              <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectPill(pill)" :style="{ ...qBorder(PILL_QUALITIES[pill.name] || '白色'), backgroundImage: 'url(/img/danyao.png)' }">
                <span class="absolute top-0 right-0 text-[9px] font-bold text-depth-200 z-10">{{ pill.qty }}</span>
                <span class="absolute bottom-0 left-0 right-0 text-center text-[11px] font-medium leading-snug truncate px-1 pb-0.5"
                      :style="qualityTextStyle(PILL_QUALITIES[pill.name] || '白色')">
                  {{ pill.name }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </template>

      <!-- ======== MATERIALS ======== -->
      <template v-if="activeTab === '材料'">
        <div v-if="Object.keys(filteredMaterials).length === 0"
             class="flex flex-col items-center justify-center py-16 text-depth-400">
          <span class="text-3xl mb-3 opacity-30">📦</span>
          <span class="text-sm">{{ searchQuery && Object.keys(pillMaterials).length > 0 ? '未找到匹配的材料' : '暂无材料' }}</span>
        </div>
        <div v-else class="space-y-3 mt-4">
          <div class="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-7 lg:grid-cols-8 gap-1">
            <div v-for="(qty, name) in filteredMaterials" :key="name"
                 class="relative group">
              <div class="w-full rounded flex flex-col items-center justify-center transition-all duration-200 relative overflow-hidden">
                <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectMaterial(name)" :style="{ ...qBorder(MATERIAL_QUALITIES[name]), backgroundImage: 'url(' + getEquipImage(name) + ')' }">
                  <span class="absolute top-0 right-0 text-[9px] font-bold text-depth-200 z-10">{{ qty }}</span>
                  <span class="absolute bottom-0 left-0 right-0 text-center text-[11px] font-medium leading-snug truncate px-1 pb-0.5" :style="qualityTextStyle(MATERIAL_QUALITIES[name])">{{ name }}</span>
                </div>
              </div>
            </div>
          </div>
          <div v-if="selectedMaterial && filteredMaterials[selectedMaterial]"
               class="rounded-lg p-4 animate-fade-in"
               style="background: var(--bg-section); border: var(--border-section-strong)">
            <div class="flex items-center gap-3 mb-2">
              <div class="w-10 h-10 rounded overflow-hidden border-2 border-solid border-white/[0.10] flex items-center justify-center bg-white/[0.02] shrink-0 relative">
                <img :src="getEquipImage(selectedMaterial)" class="absolute inset-0 w-full h-full object-cover" alt="" />
              </div>
              <div class="flex items-center justify-between flex-1">
                <span class="text-sm font-bold text-depth-100">{{ selectedMaterial }}</span>
                <span class="text-xs text-depth-400">× {{ filteredMaterials[selectedMaterial] }}</span>
              </div>
            </div>
            <div class="divider mb-2"></div>
            <p class="text-xs text-depth-300 leading-relaxed">{{ MATERIAL_DESCRIPTIONS[selectedMaterial] || '' }}</p>
          </div>
        </div>
      </template>

      <!-- ======== ITEMS ======== -->
      <template v-if="activeTab === '道具'">
        <div v-if="Object.keys(filteredItems).length === 0"
             class="flex flex-col items-center justify-center py-16 text-depth-400">
          <span class="text-3xl mb-3 opacity-30">📦</span>
          <span class="text-sm">{{ searchQuery && Object.keys(itemItems).length > 0 ? '未找到匹配的道具' : '暂无道具' }}</span>
        </div>
        <div v-else class="space-y-3 mt-4">
          <div class="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-7 lg:grid-cols-8 gap-1">
            <div v-for="(qty, name) in filteredItems" :key="name"
                 class="relative group">
              <div class="w-full rounded flex flex-col items-center justify-center transition-all duration-200 relative overflow-hidden">
                <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectBagItem(name)" :style="{ ...qBorder(ITEM_QUALITIES[name]), backgroundImage: 'url(' + getEquipImage(name) + ')' }">
                  <span class="absolute top-0 right-0 text-[9px] font-bold text-depth-200 z-10">{{ qty }}</span>
                  <span class="absolute bottom-0 left-0 right-0 text-center text-[11px] font-medium leading-snug truncate px-1 pb-0.5" :style="qualityTextStyle(ITEM_QUALITIES[name])">{{ name }}</span>
                </div>
              </div>
            </div>
          </div>
          <div v-if="selectedBagItem && filteredItems[selectedBagItem]"
               class="rounded-lg p-4 animate-fade-in"
               style="background: var(--bg-section); border: var(--border-section-strong)">
            <div class="flex items-center gap-3 mb-2">
              <div class="w-10 h-10 rounded overflow-hidden border-2 border-solid border-white/[0.10] flex items-center justify-center bg-white/[0.02] shrink-0 relative">
                <img :src="getEquipImage(selectedBagItem)" class="absolute inset-0 w-full h-full object-cover" alt="" />
              </div>
              <div class="flex items-center justify-between flex-1">
                <span class="text-sm font-bold text-depth-100">{{ selectedBagItem }}</span>
                <span class="text-xs text-depth-400">× {{ filteredItems[selectedBagItem] }}</span>
              </div>
            </div>
            <div class="divider mb-2"></div>
            <p class="text-xs text-depth-300 leading-relaxed">{{ ITEM_DESCRIPTIONS[selectedBagItem] || '' }}</p>
          </div>
        </div>
      </template>

      <!-- ======== SKILLS ======== -->
      <template v-if="activeTab === '功法'">
        <div v-if="filteredSkills.length === 0"
             class="flex flex-col items-center justify-center py-16 text-depth-400">
          <span class="text-3xl mb-3 opacity-30">📜</span>
          <span class="text-sm">{{ searchQuery && skillsList.length > 0 ? '未找到匹配的功法' : '暂无功法' }}</span>
        </div>
        <div v-else class="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-7 lg:grid-cols-8 gap-1 mt-4">
          <div v-for="sk in filteredSkills" :key="sk._id"
               class="relative group">
            <div class="w-full rounded flex flex-col items-center justify-center transition-all duration-200 relative overflow-hidden">
              <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectSkill(sk)" :style="{ ...qBorder(sk.rarity), backgroundImage: 'url(/img/gongfa.png)' }">
                <span v-if="sk.quantity > 1"
                      class="absolute top-0 right-0 text-[9px] font-bold text-depth-200 z-10">{{ sk.quantity }}</span>
                <span class="absolute bottom-0 left-0 right-0 text-center text-[11px] font-medium leading-snug truncate px-1 pb-0.5"
                      :style="qualityTextStyle(sk.rarity)">
                  {{ sk.skillName }}
                </span>
                <div v-if="isSkillEquipped(sk._id)"
                     class="absolute bottom-4 left-0 right-0 flex items-center justify-center">
                  <span class="text-[9px] px-1.5 py-0.5 rounded-full text-jade-400 font-medium border border-jade-400/20"
                        style="background: rgba(110,231,183,0.1)">已装备</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>

      <!-- ======== ALL ======== -->
      <template v-if="activeTab === '全部'">
        <div v-if="showEmptyAll"
             class="flex flex-col items-center justify-center py-16 text-depth-400">
          <span class="text-3xl mb-3 opacity-30">📦</span>
          <span class="text-sm">{{ searchQuery ? '未找到匹配的物品' : '背包空空如也' }}</span>
        </div>
        <div v-else class="space-y-5">

          <!-- Equipment -->
          <div v-if="filteredEquipment.length > 0">
            <div class="text-xs text-depth-400 font-bold tracking-wider mb-2 flex items-center gap-1.5">
              <span class="w-1 h-3 bg-jade-400/50 rounded"></span>
              装备 <span class="text-depth-500 font-normal">({{ filteredEquipment.length }})</span>
            </div>
            <div class="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-7 lg:grid-cols-8 gap-1">
<div v-for="item in filteredEquipment" :key="item._id"
               class="relative group">
            <div class="w-full rounded flex flex-col items-center justify-center transition-all duration-200 relative overflow-hidden">
              <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectItem(item)" :style="{ ...qBorder(item.quality), backgroundImage: 'url(' + getEquipImage(item.itemName || item.slotName || item.setName) + ')' }">
                <span v-if="getTierFromSet(item.setName)"
                      class="absolute top-0 left-0 text-[10px] font-bold px-1.5 py-[1px] rounded-br z-10 leading-none"
                      :style="tierBadgeStyle(getTierFromSet(item.setName)!)">T{{ getTierFromSet(item.setName) }}</span>
                <span v-if="item.enhanceLevel > 0"
                      class="absolute top-0 right-0 text-[9px] font-bold text-gold-400 bg-depth-800/90 px-1 rounded border border-gold-400/20 leading-tight z-10">+{{ item.enhanceLevel }}</span>
                <span class="absolute bottom-0 left-0 right-0 text-center text-[11px] font-medium leading-snug truncate px-1 pb-0.5"
                      :style="qualityTextStyle(item.quality)">
                  {{ item.itemName || item.slotName || item.setName }}
                </span>
                <div v-if="item.isEquipped"
                     class="absolute bottom-4 left-0 right-0 flex items-center justify-center">
                  <span class="text-[9px] px-1.5 py-0.5 rounded-full text-jade-400 font-medium border border-jade-400/20"
                        style="background: rgba(110,231,183,0.1)">已装备</span>
                </div>
              </div>
            </div>
          </div>
            </div>
          </div>

          <!-- Skills -->
          <div v-if="filteredSkills.length > 0">
            <div class="text-xs text-depth-400 font-bold tracking-wider mb-2 flex items-center gap-1.5">
              <span class="w-1 h-3 bg-jade-400/50 rounded"></span>
              功法 <span class="text-depth-500 font-normal">({{ filteredSkills.length }})</span>
            </div>
            <div class="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-7 lg:grid-cols-8 gap-1">
<div v-for="sk in filteredSkills" :key="sk._id"
               class="relative group">
            <div class="w-full rounded flex flex-col items-center justify-center transition-all duration-200 relative overflow-hidden">
              <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectSkill(sk)" :style="{ ...qBorder(sk.rarity), backgroundImage: 'url(/img/gongfa.png)' }">
                <span v-if="sk.quantity > 1"
                      class="absolute top-0 right-0 text-[9px] font-bold text-depth-200 z-10">{{ sk.quantity }}</span>
                <span class="absolute bottom-0 left-0 right-0 text-center text-[11px] font-medium leading-snug truncate px-1 pb-0.5"
                      :style="qualityTextStyle(sk.rarity)">
                  {{ sk.skillName }}
                </span>
                <div v-if="isSkillEquipped(sk._id)"
                     class="absolute bottom-4 left-0 right-0 flex items-center justify-center">
                  <span class="text-[9px] px-1.5 py-0.5 rounded-full text-jade-400 font-medium border border-jade-400/20"
                        style="background: rgba(110,231,183,0.1)">已装备</span>
                </div>
              </div>
            </div>
          </div>
            </div>
          </div>

          <!-- Pills -->
          <div v-if="filteredPills.length > 0">
            <div class="text-xs text-depth-400 font-bold tracking-wider mb-2 flex items-center gap-1.5">
              <span class="w-1 h-3 bg-jade-400/50 rounded"></span>
              丹药 <span class="text-depth-500 font-normal">({{ filteredPills.length }})</span>
            </div>
            <div class="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-7 lg:grid-cols-8 gap-1">
<div v-for="pill in filteredPills" :key="pill.name"
               class="relative group">
            <div class="w-full rounded flex flex-col items-center justify-center transition-all duration-200 relative overflow-hidden">
              <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectPill(pill)" :style="{ ...qBorder(PILL_QUALITIES[pill.name] || '白色'), backgroundImage: 'url(/img/danyao.png)' }">
                <span class="absolute top-0 right-0 text-[9px] font-bold text-depth-200 z-10">{{ pill.qty }}</span>
                <span class="absolute bottom-0 left-0 right-0 text-center text-[11px] font-medium leading-snug truncate px-1 pb-0.5"
                      :style="qualityTextStyle(PILL_QUALITIES[pill.name] || '白色')">
                  {{ pill.name }}
                </span>
              </div>
            </div>
          </div>
            </div>
          </div>

          <!-- Materials -->
          <div v-if="Object.keys(filteredMaterials).length > 0">
            <div class="text-xs text-depth-400 font-bold tracking-wider mb-2 flex items-center gap-1.5">
              <span class="w-1 h-3 bg-jade-400/50 rounded"></span>
              材料 <span class="text-depth-500 font-normal">({{ Object.keys(filteredMaterials).length }})</span>
            </div>
            <div class="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-7 lg:grid-cols-8 gap-1">
<div v-for="(qty, name) in filteredMaterials" :key="name"
                 class="relative group">
              <div class="w-full rounded flex flex-col items-center justify-center transition-all duration-200 relative overflow-hidden">
                <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectMaterial(name)" :style="{ ...qBorder(MATERIAL_QUALITIES[name]), backgroundImage: 'url(' + getEquipImage(name) + ')' }">
                  <span class="absolute top-0 right-0 text-[9px] font-bold text-depth-200 z-10">{{ qty }}</span>
                  <span class="absolute bottom-0 left-0 right-0 text-center text-[11px] font-medium leading-snug truncate px-1 pb-0.5" :style="qualityTextStyle(MATERIAL_QUALITIES[name])">{{ name }}</span>
                </div>
              </div>
            </div>
            </div>
            <!-- Material detail in "全部" tab -->
            <div v-if="selectedMaterial && filteredMaterials[selectedMaterial]"
                 class="rounded-lg p-4 animate-fade-in mt-3"
                 style="background: var(--bg-section); border: var(--border-section-strong)">
              <div class="flex items-center gap-3 mb-2">
                <div class="w-10 h-10 rounded overflow-hidden border-2 border-solid border-white/[0.10] flex items-center justify-center bg-white/[0.02] shrink-0 relative">
                  <img :src="getEquipImage(selectedMaterial)" class="absolute inset-0 w-full h-full object-cover" alt="" />
                </div>
                <div class="flex items-center justify-between flex-1">
                  <span class="text-sm font-bold text-depth-100">{{ selectedMaterial }}</span>
                  <span class="text-xs text-depth-400">× {{ filteredMaterials[selectedMaterial] }}</span>
                </div>
              </div>
              <div class="divider mb-2"></div>
              <p class="text-xs text-depth-300 leading-relaxed">{{ MATERIAL_DESCRIPTIONS[selectedMaterial] || '' }}</p>
            </div>
          </div>

          <!-- Items -->
          <div v-if="Object.keys(filteredItems).length > 0">
            <div class="text-xs text-depth-400 font-bold tracking-wider mb-2 flex items-center gap-1.5">
              <span class="w-1 h-3 bg-jade-400/50 rounded"></span>
              道具 <span class="text-depth-500 font-normal">({{ Object.keys(filteredItems).length }})</span>
            </div>
            <div class="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-7 lg:grid-cols-8 gap-1">
<div v-for="(qty, name) in filteredItems" :key="name"
                 class="relative group">
              <div class="w-full rounded flex flex-col items-center justify-center transition-all duration-200 relative overflow-hidden">
                <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectBagItem(name)" :style="{ ...qBorder(ITEM_QUALITIES[name]), backgroundImage: 'url(' + getEquipImage(name) + ')' }">
                  <span class="absolute top-0 right-0 text-[9px] font-bold text-depth-200 z-10">{{ qty }}</span>
                  <span class="absolute bottom-0 left-0 right-0 text-center text-[11px] font-medium leading-snug truncate px-1 pb-0.5" :style="qualityTextStyle(ITEM_QUALITIES[name])">{{ name }}</span>
                </div>
              </div>
            </div>
            </div>
            <!-- Item detail in "全部" tab -->
            <div v-if="selectedBagItem && filteredItems[selectedBagItem]"
                 class="rounded-lg p-4 animate-fade-in mt-3"
                 style="background: var(--bg-section); border: var(--border-section-strong)">
              <div class="flex items-center gap-3 mb-2">
                <div class="w-10 h-10 rounded overflow-hidden border-2 border-solid border-white/[0.10] flex items-center justify-center bg-white/[0.02] shrink-0 relative">
                  <img :src="getEquipImage(selectedBagItem)" class="absolute inset-0 w-full h-full object-cover" alt="" />
                </div>
                <div class="flex items-center justify-between flex-1">
                  <span class="text-sm font-bold text-depth-100">{{ selectedBagItem }}</span>
                  <span class="text-xs text-depth-400">× {{ filteredItems[selectedBagItem] }}</span>
                </div>
              </div>
              <div class="divider mb-2"></div>
              <p class="text-xs text-depth-300 leading-relaxed">{{ ITEM_DESCRIPTIONS[selectedBagItem] || '' }}</p>
            </div>
          </div>

        </div>
      </template>
    </div>

    <!-- Equipment Detail Dialog -->
    <Teleport to="body">
      <div v-if="selectedItem && !selectedItem.type" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)"
           @click.self="clearSelection">
        <div class="w-full max-w-lg animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
             :style="{ background: 'var(--bg-modal-content)' }" @click.stop>
          <div class="p-5">
            <!-- Header -->
            <div class="flex items-start justify-between mb-3">
              <div class="flex items-center gap-3">
                <div class="w-[52px] h-[52px] rounded overflow-hidden border border-dashed border-white/[0.12] flex items-center justify-center bg-white/[0.02] relative">
                  <img :src="getEquipImage(selectedItem.itemName || selectedItem.setName?.replace('套装', ''))" class="absolute inset-0 w-full h-full object-cover" alt="" />
                  <span v-if="getTierFromSet(selectedItem.setName)"
                        class="absolute top-0 left-0 text-[8px] font-bold px-1 py-[1px] rounded-br z-10 leading-none"
                        :style="tierBadgeStyle(getTierFromSet(selectedItem.setName)!)">T{{ getTierFromSet(selectedItem.setName) }}</span>
                </div>
                <div>
                  <div class="text-sm font-bold" :style="qualityTextStyle(selectedItem.quality)">
                    {{ selectedItem.itemName || selectedItem.setName?.replace('套装', '') }}
                    <span v-if="selectedItem.enhanceLevel > 0" class="text-[11px] font-bold text-gold-400 bg-depth-800/90 px-1.5 rounded border border-gold-400/20 ml-1.5">+{{ selectedItem.enhanceLevel }}</span>
                  </div>
                  <div class="text-[10px] text-depth-400 mt-0.5">{{ SLOT_PIECE_NAMES[selectedItem.equipSlot] || EQUIPMENT_SLOTS[selectedItem.equipSlot] || '未知部位' }}</div>
                  <!-- Power display -->
                  <div class="flex items-center gap-1.5 mt-1">
                    <span class="text-[9px] text-depth-500">战力</span>
                    <span class="text-[11px] font-bold text-gold-400">{{ computeEquipPower(selectedItem) }}</span>
                    <span v-if="getEquipPowerDiff(selectedItem) !== null"
                          class="text-[10px] font-bold flex items-center gap-0.5"
                          :class="(getEquipPowerDiff(selectedItem) || 0) > 0 ? 'text-jade-400' : 'text-crimson-400'">
                      {{ (getEquipPowerDiff(selectedItem) || 0) > 0 ? '▲' : '▼' }}
                      {{ Math.abs(getEquipPowerDiff(selectedItem) || 0) }}
                    </span>
                  </div>
                </div>
              </div>
              <button class="w-6 h-6 flex items-center justify-center text-depth-400 hover:text-depth-200" @click="clearSelection">✕</button>
            </div>

            <!-- Base Attributes -->
            <div class="mb-3 p-3 rounded-lg" style="background: var(--bg-section); border: var(--border-section)">
              <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-2">基础属性</div>
              <div class="space-y-1">
                <div v-for="attr in [{ key:'attack', label:'普攻伤害', val: selectedItem.baseAttr?.attack },{ key:'skill', label:'技能伤害', val: selectedItem.baseAttr?.skill },{ key:'defense', label:'防御', val: selectedItem.baseAttr?.defense },{ key:'hp', label:'气血上限', val: selectedItem.baseAttr?.hp },{ key:'dodge', label:'闪避', val: selectedItem.baseAttr?.dodge }]" :key="attr.key">
                  <div v-if="attr.val" class="flex items-center justify-between text-xs"><span class="text-depth-400">{{ attr.label }}</span><span class="font-bold text-depth-100">+{{ attr.key === 'dodge' ? Math.round(attr.val * 100) + '%' : attr.val }}</span></div>
                </div>
              </div>
            </div>

            <!-- 附魔属性 -->
            <div v-if="selectedItem.enchant" class="mb-3 p-3 rounded-lg" style="background: var(--bg-section); border: var(--border-section)">
              <div class="text-[10px] font-bold tracking-wider text-jade-400 mb-1.5">附魔</div>
              <div class="flex items-center justify-between text-xs">
                <span class="text-jade-400">{{ selectedItem.enchant.label }}</span>
              </div>
            </div>

            <!-- Random Affixes -->
            <div v-if="normalAffixes.length" class="mb-3 p-3 rounded-lg" style="background: var(--bg-section); border: var(--border-section)">
              <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-1.5">随机词条</div>
              <div v-for="affix in normalAffixes" :key="affix._id || affix.type" class="flex items-center justify-between text-xs"><span class="text-depth-400">{{ formatAffixName(affix.type) }}</span><span class="font-bold" :style="affixTextStyle(affix.value)">+{{ affix.value }}{{ affix.type === '暴击率' || affix.type === '暴击伤害' || affix.type === '攻击速度' || affix.type === '闪避' || affix.type === '生命偷取' || affix.type === '免疫控制' || affix.type === '格挡' || affix.type === '反震' || affix.type === '穿透' || affix.type === '治疗加深' ? '%' : '' }}</span></div>
            </div>

            <!-- Set Bonuses -->
            <div v-if="getSetForItem(selectedItem)" class="mb-3 p-3 rounded-lg" style="background: var(--bg-section); border: var(--border-section)">
              <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-1.5">套装属性</div>
              <div class="text-[10px] text-depth-400 mb-1">{{ selectedItem.setName?.replace('套装', '') }} {{ setBonuses.find((s: any) => s.setName === selectedItem.setName)?.count || 0 }}/8</div>
              <div v-for="b in getSetForItem(selectedItem)?.tiers || []" :key="b.tier" class="flex items-center gap-2 text-xs" :class="b.unlocked ? 'text-jade-400' : 'text-depth-500'">
                <span class="w-4 h-4 rounded-full flex items-center justify-center text-[9px]" :class="b.unlocked ? 'bg-jade-400/15' : 'bg-white/[0.04]'">{{ b.unlocked ? '✓' : '' }}</span>
                <span>{{ b.tier }}件：{{ b.desc }}</span>
              </div>
            </div>

            <!-- Actions -->
            <div class="flex gap-1.5 pt-3" style="border-top: var(--border-section-strong)">
              <button v-if="!selectedItem.isEquipped" class="btn-primary text-xs px-4 py-2" @click="hEquip(selectedItem._id)">装备</button>
              <button v-else class="btn-secondary text-xs px-4 py-2" @click="hUnequip(selectedItem._id)">卸下</button>
              <button class="text-xs px-3 py-2 rounded-lg border transition-all"
                      :class="selectedItem.locked ? 'border-gold-400/30 text-gold-400 bg-gold-400/5' : 'border-white/[0.06] text-depth-400 hover:border-white/[0.12]'"
                      @click="handleToggleEquipLock($event, selectedItem._id)">
                {{ selectedItem.locked ? '已锁定' : '锁定' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
    <!-- Pill Detail Dialog -->
    <Teleport to="body">
      <div v-if="selectedItem?.type === 'pill'" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)"
           @click.self="clearSelection">
        <div class="relative w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border"
             :style="{ borderColor: (QUALITY_HEX[PILL_QUALITIES[selectedItem.name] || '白色'] || '#6ee7b7') + '44', background: 'var(--bg-modal-content)' }">
          <div class="p-5">
            <div class="flex items-start justify-between mb-3">
              <div class="flex items-center gap-3">
                <div class="w-[52px] h-[52px] rounded overflow-hidden border-2 border-solid border-white/[0.12] flex items-center justify-center bg-white/[0.02] relative">
                  <img src="/img/danyao.png" class="absolute inset-0 w-full h-full object-cover" alt="" />
                </div>
                <div>
                  <div class="text-sm font-bold" :style="qualityTextStyle(PILL_QUALITIES[selectedItem.name] || '白色')">{{ selectedItem.name }}</div>
                  <span class="text-[10px] px-2 py-0.5 rounded border mt-1 inline-block"
                        :style="{
                          color: QUALITY_HEX[PILL_QUALITIES[selectedItem.name] || '白色'] || '#6ee7b7',
                          background: (QUALITY_HEX[PILL_QUALITIES[selectedItem.name] || '白色'] || '#6ee7b7') + '15',
                          borderColor: (QUALITY_HEX[PILL_QUALITIES[selectedItem.name] || '白色'] || '#6ee7b7') + '25',
                        }">丹药</span>
                </div>
              </div>
              <button class="w-6 h-6 rounded flex items-center justify-center text-depth-400 hover:text-depth-200 hover:bg-white/[0.05] transition-colors shrink-0 ml-2"
                      @click="clearSelection">
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>

            <div class="mb-3 p-3 rounded-lg" style="background: var(--bg-section); border: var(--border-section)">
              <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-2">效果说明</div>
              <div class="text-xs text-depth-200 leading-relaxed">{{ PILL_DESCRIPTIONS[selectedItem.name] || '暂无描述' }}</div>
            </div>


            <div class="flex gap-1.5 pt-3" style="border-top: var(--border-section-strong)">
              <button class="btn-primary text-xs px-4 py-2" @click="hUsePill(selectedItem.name)">使用</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Skill Detail Dialog -->
    <Teleport to="body">
      <div v-if="selectedItem?.type === 'skill'" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)"
           @click.self="clearSelection">
        <div class="relative w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border"
             :style="{ ...qBorder(selectedItem.rarity), background: 'var(--bg-modal-content)' }">
          <div class="p-5">
            <div class="flex items-start justify-between mb-3">
              <div class="flex items-center gap-3">
                <div class="w-[52px] h-[52px] rounded overflow-hidden border-2 border-solid border-white/[0.12] flex items-center justify-center bg-white/[0.02] relative">
                  <img src="/img/gongfa.png" class="absolute inset-0 w-full h-full object-cover" alt="" />
                </div>
                <div>
                  <div class="text-sm font-bold flex items-center gap-2" :style="qualityTextStyle(selectedItem.rarity)">
                    {{ selectedItem.skillName }}
                    <span v-if="selectedItem.skillType === 'active'"
                          class="text-[10px] px-1.5 py-[1px] rounded font-normal"
                          style="background: rgba(110,231,183,0.15); color: #6ee7b7; border: 1px solid rgba(110,231,183,0.25)">主动</span>
                    <span v-else-if="selectedItem.skillType === 'passive'"
                          class="text-[10px] px-1.5 py-[1px] rounded font-normal"
                          style="background: rgba(212,165,116,0.15); color: #d4a574; border: 1px solid rgba(212,165,116,0.25)">被动</span>
                  </div>
                  <span v-if="isSkillEquipped(selectedItem._id)"
                        class="text-[10px] text-jade-400 bg-jade-400/10 px-2 py-0.5 rounded border border-jade-400/15 mt-1 inline-block">已装备</span>
                  <span v-else class="w-2 h-2 rounded-full inline-block mt-1"
                        :style="{ background: QUALITY_HEX[selectedItem.rarity] }"></span>
                </div>
              </div>
              <button class="w-6 h-6 rounded flex items-center justify-center text-depth-400 hover:text-depth-200 hover:bg-white/[0.05] transition-colors shrink-0 ml-2"
                      @click="clearSelection">
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>

            <div v-if="selectedItem.description" class="mb-3 p-3 rounded-lg" style="background: var(--bg-section); border: var(--border-section)">
              <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-2">功法描述</div>
              <div class="text-xs text-depth-200 leading-relaxed">{{ selectedItem.description }}</div>
            </div>

            <div class="flex gap-1.5 pt-3" style="border-top: var(--border-section-strong)">
              <button v-if="!isSkillEquipped(selectedItem._id)"
                      class="btn-primary text-xs px-4 py-2" @click="hEquipSkill(selectedItem._id)">装备</button>
              <button v-else
                      class="btn-secondary text-xs px-4 py-2" @click="hUnequipSkill(selectedItem._id)">卸下</button>
              <button class="text-xs px-3 py-2 rounded-lg border transition-all"
                      :class="selectedItem.locked ? 'border-gold-400/30 text-gold-400 bg-gold-400/5' : 'border-white/[0.06] text-depth-400 hover:border-white/[0.12]'"
                      @click="handleToggleSkillLock($event, selectedItem._id)">
                {{ selectedItem.locked ? '已锁定' : '锁定' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- 扩容确认弹窗 -->
    <ConfirmDialog
      :show="showExpandConfirm"
      title="确认扩容"
      confirm-text="确认扩容"
      :loading="expandConfirmLoading"
      @confirm="confirmExpand"
      @cancel="showExpandConfirm = false"
    >
      <p>确认消耗 <span style="color: #d4a574">{{ formatNumber(bagData?.nextExpandCost ?? 0) }}灵石</span> + <span style="color: #d4a574">{{ bagData?.nextExpandCarbonCost ?? 0 }}灵铁</span> 将背包扩容至 <span style="color: #6ee7b7">{{ (bagData?.capacity || 100) + 10 }} 格</span>？</p>
    </ConfirmDialog>

  </div>
</template>
