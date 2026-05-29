<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { getBag, expandBag, equipItem, unequipItem, decomposeItems, useItem, enhanceEquipment, decomposePill, getSetBonuses, decomposeAllByQuality, getSkills, equipSkill, unequipSkill, decomposeSkills } from '../services/gameApi'
import { QUALITY_HEX, qualityTextStyle, affixTextStyle, SLOT_PIECE_NAMES, EQUIPMENT_SLOTS, QUALITIES, PILL_QUALITIES, ITEM_QUALITIES, MATERIAL_QUALITIES } from '../utils/constants'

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
const totalItems = computed(() => bagData.value?.usedCount ?? ((bagData.value?.equipment?.length || 0) + (bagData.value?.skills?.length || 0)))

const MATERIAL_NAMES = ['灵铁']
const ITEM_NAMES = ['功法残卷', '天机密令', '仙界令牌', '挑战书']

const pillMaterials = computed(() => {
  const mats: Record<string, number> = {}
  if (char.value?.carbon > 0) {
    mats['灵铁'] = char.value.carbon
  }
  return mats
})

const itemItems = computed(() => {
  const inv = bagData.value?.pillInventory || {}
  const matInv = bagData.value?.materialInventory || {}
  const items: Record<string, number> = {}
  for (const [name, qty] of Object.entries(inv)) {
    if (ITEM_NAMES.includes(name) && (qty as number) > 0) {
      items[name] = qty as number
    }
  }
  for (const [name, qty] of Object.entries(matInv)) {
    if (ITEM_NAMES.includes(name) && (qty as number) > 0) {
      items[name] = (items[name] || 0) + (qty as number)
    }
  }
  // 仙界令牌 uses dedicated heavenTokens field, not pillInventory
  if (char.value?.heavenTokens > 0) {
    items['仙界令牌'] = char.value.heavenTokens
  }
  return items
})

const MATERIAL_DESCRIPTIONS: Record<string, string> = {
  '灵铁': '用于装备强化，通过分解装备获得',
}

const ITEM_DESCRIPTIONS: Record<string, string> = {
  '功法残卷': '用于在宝库中付费抽取功法，通过分解功法或击败妖兽获得',
  '天机密令': '用于炼制丹药',
  '仙界令牌': '挑战圣墟团本所需',
  '挑战书': '用于在斩仙台挑战其他修士，挑战失败不消耗',
}

const MATERIAL_ICONS: Record<string, string> = {
  '灵铁': '●',
}

const ITEM_ICONS: Record<string, string> = {
  '功法残卷': '📜',
  '天机密令': '◇',
  '仙界令牌': '◇',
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
  '活血丹': '战斗中每秒恢复0.2%最大气血，持续1小时（可叠加时长）',
  '攻法丹': '增加10%普攻伤害和技能伤害，持续1小时（可叠加时长）',
  '防法丹': '受到的所有伤害减少10%，持续1小时（可叠加时长）',
  '龙涎丹': '在血量掉到10%自动恢复30%最大气血，持续1小时（可叠加时长）',
  '浩元丹': '在血量掉到10%自动恢复100%最大气血，持续1小时（可叠加时长）',
  '云虚丹': '获得10000经验值',
  '玄清丹': '获得升至下一级所需的全部经验',
  '金鼎丹': '战斗中获得护盾，护盾值为最大气血的20%，持续1小时（可叠加时长）',
  '辟邪丹': '开局损失30%当前气血，增加20%普攻伤害，持续1小时（可叠加时长）',
  '体力丹': '恢复10体力（每日限10颗）',
}

const SLOT_ICONS: Record<number, string> = {
  0: '⚔️', 1: '🛡️', 2: '⛑️', 3: '👕', 4: '🧤', 5: '👖', 6: '👢',
}

const setBonuses = ref<any[]>([])
const skillsList = ref<any[]>([])
const showDecomposeMenu = ref(false)
const showDecomposeConfirm = ref(false)
const decomposeTargetQuality = ref('')
const decomposeTargetCount = ref(0)
const decomposeTargetCarbon = ref(0)

// Single decompose confirmation
const showSingleDecomposeConfirm = ref(false)
const pendingDecompose = ref<{ type: string; name: string; id: string } | null>(null)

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
    const r: any = await getBag()
    bagData.value = r.data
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
    if (r.code === 0 && r.data) {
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
  const map: Record<string, string> = {
    'attack': '普攻伤害', 'skill': '技能伤害', 'defense': '防御',
    'hp': '气血上限', 'dodge': '闪避',
    'critRate': '暴击率', 'critDmg': '暴击伤害',
    'crit_rate': '暴击率', 'crit_dmg': '暴击伤害',
    '气血': '气血上限', '防御力': '防御', '攻速': '攻击速度',
  }
  return map[type] || type
}

function enhanceMultiplier(level: number): number {
  return 1 + level * 0.10
}

function enhancedBaseAttr(item: any, attr: string): number {
  const base = item.baseAttr?.[attr] || 0
  if (base <= 0) return 0
  const level = item.enhanceLevel || 0
  return Math.floor(base * enhanceMultiplier(level))
}

function formatBaseAttrValue(key: string, value: number): string {
  if (key === 'dodge') return Math.round(value * 100) + '%'
  return String(value)
}

async function hEquip(id: string) {
  try {
    await equipItem(id)
    ui.showToast('装备成功', 'success')
    await Promise.all([loadBag(), characterStore.fetchCharacter()])
    if (selectedItem.value && selectedItem.value._id === id) {
      selectedItem.value.isEquipped = true
    }
    emit('dataChange')
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '装备失败', 'error')
  }
}
async function hUnequip(id: string) {
  try {
    await unequipItem(id)
    ui.showToast('卸下成功', 'success')
    await Promise.all([loadBag(), characterStore.fetchCharacter()])
    if (selectedItem.value && selectedItem.value._id === id) {
      selectedItem.value.isEquipped = false
    }
    emit('dataChange')
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '卸下失败', 'error')
  }
}
async function hDecompose(id: string) {
  const item = selectedItem.value
  if (!item) return
  pendingDecompose.value = { type: 'equipment', name: item.itemName || item.slotName || item.setName?.replace('套装', '') || '装备', id }
  showSingleDecomposeConfirm.value = true
}
async function hExpand() {
  try {
    const r: any = await expandBag()
    ui.showToast(`扩容至 ${r.data.newCapacity} 格`, 'success')
    characterStore.fetchCharacter()
    loadBag()
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '扩容失败', 'error')
  }
}

async function hUsePill(pillName: string) {
  try {
    const r: any = await useItem('pill', pillName, 1)
    if (r.code === 0) {
      ui.showToast(`使用 ${pillName} 成功`, 'success')
      characterStore.fetchCharacter()
      loadBag()
      clearSelection()
      emit('dataChange')
    } else {
      ui.showToast(r.message || '使用失败', 'error')
    }
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '使用失败', 'error')
  }
}

function enhanceCost(level: number): number {
  return level * 5 + 5
}

async function hEnhance(equipmentId: string) {
  try {
    const r: any = await enhanceEquipment(equipmentId)
    if (r.code === 0) {
      ui.showToast(r.message || '强化成功', 'success')
      // Update enhanceLevel on selected item immediately so the detail dialog shows enhanced values
      if (selectedItem.value && selectedItem.value._id === equipmentId) {
        selectedItem.value.enhanceLevel = r.data?.enhanceLevel || selectedItem.value.enhanceLevel + 1
      }
      characterStore.fetchCharacter()
      loadBag()
      emit('dataChange')
    } else {
      ui.showToast(r.message || '强化失败', 'error')
    }
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '强化失败', 'error')
  }
}

async function hDecomposePill(pillName: string) {
  pendingDecompose.value = { type: 'pill', name: pillName, id: pillName }
  showSingleDecomposeConfirm.value = true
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
    ui.showToast(e?.response?.data?.message || '装备失败', 'error')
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
    ui.showToast(e?.response?.data?.message || '卸下失败', 'error')
  }
}
async function hDecomposeSkill(id: string) {
  const item = selectedItem.value
  pendingDecompose.value = { type: 'skill', name: item?.skillName || '功法', id }
  showSingleDecomposeConfirm.value = true
}

async function confirmSingleDecompose() {
  const pending = pendingDecompose.value
  if (!pending) return
  showSingleDecomposeConfirm.value = false
  pendingDecompose.value = null

  try {
    if (pending.type === 'equipment') {
      const r: any = await decomposeItems([pending.id])
      ui.showToast(`分解成功，获得 ${r.data?.obtainedCarbon || 0} 灵铁`, 'success')
      clearSelection()
      loadBag()
    } else if (pending.type === 'pill') {
      const r: any = await decomposePill(pending.id)
      if (r.code === 0) {
        ui.showToast(r.message || '分解成功', 'success')
      } else {
        ui.showToast(r.message || '分解失败', 'error')
      }
      loadBag()
    } else if (pending.type === 'skill') {
      const r: any = await decomposeSkills([pending.id])
      const d = r.data || {}
      const parts: string[] = []
      if (d.obtainedScrolls > 0) parts.push(`获得 ${d.obtainedScrolls} 功法残卷`)
      if (d.failed > 0) parts.push(`${d.failed} 本失败`)
      ui.showToast(parts.length ? parts.join('，') : '分解成功', 'success')
      clearSelection()
      loadSkills()
    }
    characterStore.fetchCharacter()
    emit('dataChange')
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '分解失败', 'error')
  }
}

function cancelSingleDecompose() {
  showSingleDecomposeConfirm.value = false
  pendingDecompose.value = null
}

const CARBON_BY_QUALITY: Record<string, number> = {
  '白色': 1, '绿色': 3, '蓝色': 8, '紫色': 20,
  '金色': 50, '红色': 120, '彩色': 300,
}

function openDecomposeConfirm(quality: string) {
  const items = equipmentList.value.filter((eq: any) => eq.quality === quality && !eq.isEquipped)
  if (items.length === 0) {
    ui.showToast(`没有可分解的${quality}装备`, 'info')
    return
  }
  decomposeTargetQuality.value = quality
  decomposeTargetCount.value = items.length
  decomposeTargetCarbon.value = items.reduce((sum: number, eq: any) => sum + (CARBON_BY_QUALITY[eq.quality] || 0), 0)
  showDecomposeConfirm.value = true
}

async function confirmDecomposeAll() {
  try {
    const r: any = await decomposeAllByQuality(decomposeTargetQuality.value)
    if (r.code === 0) {
      ui.showToast(`分解成功，获得 ${r.data?.obtainedCarbon || 0} 灵铁`, 'success')
      showDecomposeConfirm.value = false
      await loadBag()
      await characterStore.fetchCharacter()
      emit('dataChange')
    } else {
      ui.showToast(r.message || '分解失败', 'error')
    }
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '分解失败', 'error')
  }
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
        <button v-if="!compact && (bagData?.capacity || 100) < 200" class="btn-secondary btn-sm" @click="hExpand">扩容</button>
        <div v-if="activeTab === '装备'" class="relative">
          <button class="btn-secondary btn-sm" @click="showDecomposeMenu = !showDecomposeMenu">
            批量分解 ▾
          </button>
          <div v-if="showDecomposeMenu"
               class="absolute right-0 top-full mt-1.5 z-40 bg-depth-800 border border-white/10 rounded-lg shadow-2xl py-1.5 min-w-[110px]"
               @mouseleave="showDecomposeMenu = false">
            <div class="px-3 py-1 text-[10px] text-depth-400 font-medium tracking-wider">按品质分解</div>
            <button v-for="q in QUALITIES" :key="q"
                    class="block w-full text-left px-3 py-1.5 text-xs text-depth-200 hover:bg-white/5 transition-colors"
                    @click="showDecomposeMenu = false; openDecomposeConfirm(q)">
              <span class="inline-block w-2 h-2 rounded-full mr-2" :style="{ background: QUALITY_HEX[q] || '#666' }"></span>
              {{ q }}
            </button>
          </div>
        </div>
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
              <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectItem(item)" :style="{ borderColor: QUALITY_HEX[item.quality] + '88', backgroundImage: 'url(/img/daoyi.png)' }">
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
              <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectPill(pill)" :style="{ borderColor: QUALITY_HEX[PILL_QUALITIES[pill.name] || '白色'] + '88', backgroundImage: 'url(/img/daoyi.png)' }">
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
                <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectMaterial(name)" :style="{ borderColor: QUALITY_HEX[MATERIAL_QUALITIES[name]] + '88', backgroundImage: 'url(/img/daoyi.png)' }">
                  <span class="absolute top-0 right-0 text-[9px] font-bold text-depth-200 z-10">{{ qty }}</span>
                  <span class="absolute bottom-0 left-0 right-0 text-center text-[11px] font-medium leading-snug truncate px-1 pb-0.5" :style="qualityTextStyle(MATERIAL_QUALITIES[name])">{{ name }}</span>
                </div>
              </div>
            </div>
          </div>
          <div v-if="selectedMaterial && filteredMaterials[selectedMaterial]"
               class="rounded-lg p-4 animate-fade-in"
               style="background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.06)">
            <div class="flex items-center gap-3 mb-2">
              <div class="w-10 h-10 rounded overflow-hidden border-2 border-solid border-white/[0.10] flex items-center justify-center bg-white/[0.02] shrink-0 relative">
                <img src="/img/daoyi.png" class="absolute inset-0 w-full h-full object-cover" alt="" />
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
                <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectBagItem(name)" :style="{ borderColor: QUALITY_HEX[ITEM_QUALITIES[name]] + '88', backgroundImage: 'url(/img/daoyi.png)' }">
                  <span class="absolute top-0 right-0 text-[9px] font-bold text-depth-200 z-10">{{ qty }}</span>
                  <span class="absolute bottom-0 left-0 right-0 text-center text-[11px] font-medium leading-snug truncate px-1 pb-0.5" :style="qualityTextStyle(ITEM_QUALITIES[name])">{{ name }}</span>
                </div>
              </div>
            </div>
          </div>
          <div v-if="selectedBagItem && filteredItems[selectedBagItem]"
               class="rounded-lg p-4 animate-fade-in"
               style="background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.06)">
            <div class="flex items-center gap-3 mb-2">
              <div class="w-10 h-10 rounded overflow-hidden border-2 border-solid border-white/[0.10] flex items-center justify-center bg-white/[0.02] shrink-0 relative">
                <img src="/img/daoyi.png" class="absolute inset-0 w-full h-full object-cover" alt="" />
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
              <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectSkill(sk)" :style="{ borderColor: QUALITY_HEX[sk.rarity] + '88', backgroundImage: 'url(/img/daoyi.png)' }">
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
              <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectItem(item)" :style="{ borderColor: QUALITY_HEX[item.quality] + '88', backgroundImage: 'url(/img/daoyi.png)' }">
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
              <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectSkill(sk)" :style="{ borderColor: QUALITY_HEX[sk.rarity] + '88', backgroundImage: 'url(/img/daoyi.png)' }">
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
              <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectPill(pill)" :style="{ borderColor: QUALITY_HEX[PILL_QUALITIES[pill.name] || '白色'] + '88', backgroundImage: 'url(/img/daoyi.png)' }">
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
                <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectMaterial(name)" :style="{ borderColor: QUALITY_HEX[MATERIAL_QUALITIES[name]] + '88', backgroundImage: 'url(/img/daoyi.png)' }">
                  <span class="absolute top-0 right-0 text-[9px] font-bold text-depth-200 z-10">{{ qty }}</span>
                  <span class="absolute bottom-0 left-0 right-0 text-center text-[11px] font-medium leading-snug truncate px-1 pb-0.5" :style="qualityTextStyle(MATERIAL_QUALITIES[name])">{{ name }}</span>
                </div>
              </div>
            </div>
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
                <div class="w-full aspect-square rounded overflow-hidden border-2 border-solid flex items-center justify-center bg-white/[0.02] bg-cover bg-center relative cursor-pointer" @click="selectBagItem(name)" :style="{ borderColor: QUALITY_HEX[ITEM_QUALITIES[name]] + '88', backgroundImage: 'url(/img/daoyi.png)' }">
                  <span class="absolute top-0 right-0 text-[9px] font-bold text-depth-200 z-10">{{ qty }}</span>
                  <span class="absolute bottom-0 left-0 right-0 text-center text-[11px] font-medium leading-snug truncate px-1 pb-0.5" :style="qualityTextStyle(ITEM_QUALITIES[name])">{{ name }}</span>
                </div>
              </div>
            </div>
            </div>
          </div>

        </div>
      </template>
    </div>

    <!-- Equipment Detail Dialog -->
    <Teleport to="body">
      <div v-if="selectedItem && !selectedItem.type" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: rgba(5,5,8,0.85)"
           @click.self="clearSelection">
        <div class="w-full max-w-lg animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
             :style="{ background: 'linear-gradient(160deg, rgba(17,17,24,0.98) 0%, rgba(10,10,15,0.99) 100%)' }" @click.stop>
          <div class="p-5">
            <!-- Header -->
            <div class="flex items-start justify-between mb-3">
              <div class="flex items-center gap-3">
                <div class="w-[52px] h-[52px] rounded overflow-hidden border border-dashed border-white/[0.12] flex items-center justify-center bg-white/[0.02] relative">
                  <img src="/img/daoyi.png" class="absolute inset-0 w-full h-full object-cover" alt="" />
                </div>
                <div>
                  <div class="text-sm font-bold" :style="qualityTextStyle(selectedItem.quality)">
                    {{ selectedItem.itemName || selectedItem.setName?.replace('套装', '') }}
                    <span v-if="selectedItem.enhanceLevel > 0" class="text-[11px] font-bold text-gold-400 bg-depth-800/90 px-1.5 rounded border border-gold-400/20 ml-1.5">+{{ selectedItem.enhanceLevel }}</span>
                  </div>
                  <div class="text-[10px] text-depth-400 mt-0.5">{{ SLOT_PIECE_NAMES[selectedItem.equipSlot] || EQUIPMENT_SLOTS[selectedItem.equipSlot] || '未知部位' }}</div>
                </div>
              </div>
              <button class="w-6 h-6 flex items-center justify-center text-depth-400 hover:text-depth-200" @click="clearSelection">✕</button>
            </div>

            <!-- Base Attributes -->
            <div class="mb-3 p-3 rounded-lg" style="background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.04)">
              <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-2">基础属性</div>
              <div class="space-y-1">
                <div v-for="attr in [{ key:'attack', label:'普攻伤害', val: selectedItem.baseAttr?.attack },{ key:'skill', label:'技能伤害', val: selectedItem.baseAttr?.skill },{ key:'defense', label:'防御', val: selectedItem.baseAttr?.defense },{ key:'hp', label:'气血上限', val: selectedItem.baseAttr?.hp },{ key:'dodge', label:'闪避', val: selectedItem.baseAttr?.dodge }]" :key="attr.key">
                  <div v-if="attr.val" class="flex items-center justify-between text-xs"><span class="text-depth-400">{{ attr.label }}</span><span class="font-bold text-depth-100">+{{ attr.key === 'dodge' ? Math.round(attr.val * 100) + '%' : attr.val }}</span></div>
                </div>
              </div>
            </div>

            <!-- Random Affixes -->
            <div v-if="selectedItem.affixes?.length" class="mb-3 p-3 rounded-lg" style="background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.04)">
              <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-1.5">随机词条</div>
              <div v-for="affix in selectedItem.affixes" :key="affix._id || affix.type" class="flex items-center justify-between text-xs"><span class="text-depth-400">{{ formatAffixName(affix.type) }}</span><span class="font-bold" :style="affixTextStyle(affix.value)">+{{ affix.value }}{{ affix.type === '暴击率' || affix.type === '暴击伤害' || affix.type === '攻击速度' || affix.type === '闪避' ? '%' : '' }}</span></div>
            </div>

            <!-- Set Bonuses -->
            <div v-if="getSetForItem(selectedItem)" class="mb-3 p-3 rounded-lg" style="background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.04)">
              <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-1.5">套装属性</div>
              <div class="text-[10px] text-depth-400 mb-1">{{ selectedItem.setName?.replace('套装', '') }} {{ setBonuses.find((s: any) => s.setName === selectedItem.setName)?.count || 0 }}/8</div>
              <div v-for="b in getSetForItem(selectedItem)?.tiers || []" :key="b.tier" class="flex items-center gap-2 text-xs" :class="b.unlocked ? 'text-jade-400' : 'text-depth-500'">
                <span class="w-4 h-4 rounded-full flex items-center justify-center text-[9px]" :class="b.unlocked ? 'bg-jade-400/15' : 'bg-white/[0.04]'">{{ b.unlocked ? '✓' : '' }}</span>
                <span>{{ b.tier }}件：{{ b.desc }}</span>
              </div>
            </div>

            <!-- Actions -->
            <div class="flex gap-1.5 pt-3" style="border-top: 1px solid rgba(255,255,255,0.06)">
              <button v-if="!selectedItem.isEquipped" class="btn-primary text-xs px-4 py-2" @click="hEquip(selectedItem._id)">装备</button>
              <button v-else class="btn-secondary text-xs px-4 py-2" @click="hUnequip(selectedItem._id)">卸下</button>
              <button class="btn-danger text-xs px-4 py-2" @click="hDecompose(selectedItem._id)">分解</button>
              <button v-if="selectedItem.enhanceLevel < 10" class="btn-gold text-xs px-4 py-2" @click="hEnhance(selectedItem._id)">强化</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
    <!-- Pill Detail Dialog -->
    <Teleport to="body">
      <div v-if="selectedItem?.type === 'pill'" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: rgba(5,5,8,0.88)"
           @click.self="clearSelection">
        <div class="relative w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border"
             :style="{ borderColor: (QUALITY_HEX[PILL_QUALITIES[selectedItem.name] || '白色'] || '#6ee7b7') + '44', background: 'linear-gradient(160deg, rgba(17,17,24,0.98) 0%, rgba(10,10,15,0.99) 100%)' }">
          <div class="p-5">
            <div class="flex items-start justify-between mb-3">
              <div class="flex items-center gap-3">
                <div class="w-[52px] h-[52px] rounded overflow-hidden border-2 border-solid border-white/[0.12] flex items-center justify-center bg-white/[0.02] relative">
                  <img src="/img/daoyi.png" class="absolute inset-0 w-full h-full object-cover" alt="" />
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

            <div class="mb-3 p-3 rounded-lg" style="background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.04)">
              <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-2">效果说明</div>
              <div class="text-xs text-depth-200 leading-relaxed">{{ PILL_DESCRIPTIONS[selectedItem.name] || '暂无描述' }}</div>
            </div>


            <div class="flex gap-1.5 pt-3" style="border-top: 1px solid rgba(255,255,255,0.06)">
              <button class="btn-primary text-xs px-4 py-2" @click="hUsePill(selectedItem.name)">使用</button>
              <button v-if="selectedItem.name !== '突破丹'"
                      class="btn-danger text-xs px-4 py-2" @click="hDecomposePill(selectedItem.name)">分解</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Skill Detail Dialog -->
    <Teleport to="body">
      <div v-if="selectedItem?.type === 'skill'" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: rgba(5,5,8,0.88)"
           @click.self="clearSelection">
        <div class="relative w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border"
             :style="{ borderColor: QUALITY_HEX[selectedItem.rarity] + '44', background: 'linear-gradient(160deg, rgba(17,17,24,0.98) 0%, rgba(10,10,15,0.99) 100%)' }">
          <div class="p-5">
            <div class="flex items-start justify-between mb-3">
              <div class="flex items-center gap-3">
                <div class="w-[52px] h-[52px] rounded overflow-hidden border-2 border-solid border-white/[0.12] flex items-center justify-center bg-white/[0.02] relative">
                  <img src="/img/daoyi.png" class="absolute inset-0 w-full h-full object-cover" alt="" />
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

            <div v-if="selectedItem.description" class="mb-3 p-3 rounded-lg" style="background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.04)">
              <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-2">功法描述</div>
              <div class="text-xs text-depth-200 leading-relaxed">{{ selectedItem.description }}</div>
            </div>

            <div class="flex gap-1.5 pt-3" style="border-top: 1px solid rgba(255,255,255,0.06)">
              <button v-if="!isSkillEquipped(selectedItem._id)"
                      class="btn-primary text-xs px-4 py-2" @click="hEquipSkill(selectedItem._id)">装备</button>
              <button v-else
                      class="btn-secondary text-xs px-4 py-2" @click="hUnequipSkill(selectedItem._id)">卸下</button>
              <button class="btn-danger text-xs px-4 py-2" @click="hDecomposeSkill(selectedItem._id)">分解</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Bulk decompose confirmation -->
    <Teleport to="body">
      <div v-if="showDecomposeConfirm" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: rgba(5,5,8,0.85)"
           @click.self="showDecomposeConfirm = false">
        <div class="relative w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border p-6"
             style="border-color: rgba(255,255,255,0.06); background: linear-gradient(160deg, rgba(17,17,24,0.98) 0%, rgba(10,10,15,0.99) 100%);">
          <h2 class="text-lg font-ink font-bold text-depth-100 mb-4 text-center">确认分解</h2>
          <div class="divider mb-5"></div>
          <p class="text-sm text-depth-200 text-center mb-5 leading-relaxed">
            确定分解全部
            <span class="text-gold-400 font-bold">{{ decomposeTargetCount }}</span> 件
            <span :style="qualityTextStyle(decomposeTargetQuality, '#ccc')">{{ decomposeTargetQuality }}</span> 装备？
            <br />
            <span class="text-xs text-depth-400">预计获得 <span class="text-jade-400 font-medium">{{ decomposeTargetCarbon }}</span> 灵铁</span>
          </p>
          <div class="flex gap-3">
            <button class="btn-secondary flex-1 py-2.5" @click="showDecomposeConfirm = false">取消</button>
            <button class="btn-danger flex-1 py-2.5" @click="confirmDecomposeAll">确认分解</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Single decompose confirmation -->
    <Teleport to="body">
      <div v-if="showSingleDecomposeConfirm" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: rgba(5,5,8,0.85)"
           @click.self="cancelSingleDecompose">
        <div class="relative w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border p-6"
             style="border-color: rgba(255,255,255,0.06); background: linear-gradient(160deg, rgba(17,17,24,0.98) 0%, rgba(10,10,15,0.99) 100%);">
          <h2 class="text-lg font-ink font-bold text-depth-100 mb-4 text-center">确认分解</h2>
          <div class="divider mb-5"></div>
          <p class="text-sm text-depth-200 text-center mb-5 leading-relaxed">
            确定分解<span v-if="pendingDecompose?.type === 'equipment'">装备</span>
            <span v-else-if="pendingDecompose?.type === 'pill'">丹药</span>
            <span v-else-if="pendingDecompose?.type === 'skill'">功法</span>
            「<span class="text-gold-400 font-bold">{{ pendingDecompose?.name }}</span>」？
            <br />
            <span class="text-xs text-depth-400">此操作不可撤销</span>
          </p>
          <div class="flex gap-3">
            <button class="btn-secondary flex-1 py-2.5" @click="cancelSingleDecompose">取消</button>
            <button class="btn-danger flex-1 py-2.5" @click="confirmSingleDecompose">确认分解</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
