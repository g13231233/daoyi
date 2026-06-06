<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { useNotificationStore } from '../stores/notification'
import {
  getMySect,
  getSectWorkshopInfo,
  setWorkshopPrice,
  upgradeWorkshopFacility,
  workshopDecompose,
  workshopSynthesize,
  workshopBatchSynthesize,
  workshopEnhance,
  getEnchantMaterials,
  workshopEnchant,
  getEquipment,
  getSkills,
} from '../services/gameApi'
import { ENCHANT_MATERIALS, qualityTextStyle } from '../utils/constants'
import { formatNumber } from '../utils/format'

const router = useRouter()
const characterStore = useCharacterStore()
const ui = useUiStore()

const loading = ref(true)
const sect: any = ref(null)
const myRole = ref('')
const workshop: any = ref(null)
const sectLevel = ref(1)
const isLeader = ref(false)

// Tab
const activeTab = ref<'decomposition' | 'synthesis' | 'enhance' | 'enchant'>('decomposition')

const TABS = [
  { key: 'decomposition', label: '化灵台', desc: '分解得灵铁' },
  { key: 'synthesis', label: '凝宝坛', desc: '功法合成' },
  { key: 'enhance', label: '淬灵鼎', desc: '强化装备' },
  { key: 'enchant', label: '绘符案', desc: 'BOSS附魔' },
]

function switchTab(key: string) {
  activeTab.value = key as any
  decomposeResult.value = null
  synthesizeResult.value = null
  batchSynthResult.value = null
  enhanceResult.value = null
  enchantResult.value = null
  enhanceTargetId.value = ''
  enchantTargetId.value = ''
  enchantMaterialName.value = ''
  if (key === 'enchant') {
    loadEnchantMaterials()
  }
}

const FACILITY_NAMES: Record<string, string> = {
  decomposition: '化灵台',
  synthesis: '凝宝坛',
  enhance: '淬灵鼎',
  enchant: '绘符案',
}

// Equipment bag (for decompose & enhance & enchant)
const equipmentList = ref<any[]>([])
const loadingEquip = ref(false)

// ═══ 化灵台 ═══
const selectedEquipIds = ref<string[]>([])
const decomposeResult = ref<any>(null)

// ═══ 凝宝坛 ═══
const skillList = ref<any[]>([])
const selectedSkillIds = ref<string[]>([])
const synthesizeResult = ref<any>(null)
const batchSynthResult = ref<any>(null)
const loadingSkills = ref(false)

// ═══ 淬灵鼎 ═══
const enhanceTargetId = ref('')
const enhanceResult = ref<any>(null)

// ═══ 绘符案 ═══
const enchantTargetId = ref('')
const enchantMaterialName = ref('')
const enchantMaterials = ref<any[]>([])
const enchantResult = ref<any>(null)

// ═══ 价格设置（仅宗主） ═══
const editingPrice = ref<{ facility: string; price: number } | null>(null)

const facilityPrice = computed(() => {
  if (!workshop.value) return {}
  return {
    decomposition: workshop.value.decomposition.price,
    synthesis: workshop.value.synthesis.price,
    enhance: workshop.value.enhance.price,
    enchant: workshop.value.enchant.price,
  }
})

const facilityLevel = computed(() => {
  if (!workshop.value) return {}
  return {
    decomposition: workshop.value.decomposition.level,
    synthesis: workshop.value.synthesis.level,
    enhance: workshop.value.enhance.level,
    enchant: workshop.value.enchant.level,
  }
})

// 合成成功率
const synthesisRate = computed(() => {
  const lvl = facilityLevel.value.synthesis || 1
  return Math.min(40 + (lvl - 1) * 3, 70)
})

// 淬灵鼎强化成功率：根据装备当前强化等级 + 工坊等级计算
function getEnhanceRateForLevel(currentLevel: number, wsLevel: number): number {
  if (currentLevel < 5) return 100
  const base = Math.max(1, 55 - (currentLevel - 5) * 5)
  return Math.min(base + (wsLevel - 1) * 3, 100)
}
// 淬灵鼎灵铁消耗倍率（品质越高消耗越大）
const ENHANCE_COST_MULT: Record<string, number> = {
  '白色': 5, '绿色': 10, '蓝色': 20, '紫色': 40,
  '金色': 80, '红色': 150, '彩色': 300,
}
function getEnhanceIronCost(equip: any): number {
  if (!equip) return 0
  const mult = ENHANCE_COST_MULT[equip.quality] || 10
  return ((equip.enhanceLevel || 0) + 1) * mult
}

// 当前选中装备的成功率
const enhanceRate = computed(() => {
  const wsLvl = facilityLevel.value.enhance || 1
  const eq = equipmentList.value.find(e => e._id === enhanceTargetId.value)
  if (!eq) return getEnhanceRateForLevel(0, wsLvl)
  return getEnhanceRateForLevel(eq.enhanceLevel || 0, wsLvl)
})

onMounted(async () => {
  useNotificationStore().setCount('sect', 0)
  await loadData()
})

async function loadData() {
  loading.value = true
  try {
    const res: any = await getMySect()
    if (!res.data?.inSect) {
      router.push('/sect')
      return
    }
    sect.value = res.data.sect
    myRole.value = res.data.sect.role
    isLeader.value = myRole.value === 'leader'
    sectLevel.value = res.data.sect.level

    if (!sect.value) { router.push('/sect'); return }

    const wsRes: any = await getSectWorkshopInfo(sect.value._id)
    workshop.value = wsRes.data?.workshop

    await Promise.all([
      loadEquipment(),
      loadSkills(),
    ])
  } catch (e: any) {
    ui.showToast('加载失败', 'error')
    router.push('/sect')
  } finally {
    loading.value = false
  }
}

async function loadEquipment() {
  loadingEquip.value = true
  try {
    const res: any = await getEquipment()
    // Only show unequipped items
    equipmentList.value = (res.data?.equipment || res.data || []).filter((e: any) => !e.isEquipped)
  } catch { /* ignore */ }
  finally { loadingEquip.value = false }
}

async function loadSkills() {
  loadingSkills.value = true
  try {
    const res: any = await getSkills()
    const allSkills = res.data?.skills || res.data || []
    const equipped = characterStore.character?.equippedSkills || []
    const equippedSet = new Set(equipped)
    skillList.value = allSkills.filter((s: any) => !equippedSet.has(s._id))
  } catch { /* ignore */ }
  finally { loadingSkills.value = false }
}

async function loadEnchantMaterials() {
  try {
    const res: any = await getEnchantMaterials()
    enchantMaterials.value = res.data?.materials || []
  } catch { /* ignore */ }
}

// ═══ 价格设置 ═══
function startEditPrice(facility: string) {
  editingPrice.value = { facility, price: facilityPrice.value[facility] || 0 }
}

async function savePrice() {
  if (!editingPrice.value || !sect.value) return
  try {
    await setWorkshopPrice(sect.value._id, editingPrice.value.facility, editingPrice.value.price)
    ui.showToast('价格已更新', 'success')
    const wsRes: any = await getSectWorkshopInfo(sect.value._id)
    workshop.value = wsRes.data?.workshop
    editingPrice.value = null
  } catch (e: any) { ui.showToast(e?.message || '设置失败', 'error') }
}

async function handleUpgrade(facility: string) {
  if (!sect.value) return
  try {
    const res: any = await upgradeWorkshopFacility(sect.value._id, facility)
    ui.showToast(`${FACILITY_NAMES[facility]}升级成功`, 'success')
    const wsRes: any = await getSectWorkshopInfo(sect.value._id)
    workshop.value = wsRes.data?.workshop
  } catch (e: any) { ui.showToast(e?.message || '升级失败', 'error') }
}

// ═══ 化灵台 ═══
function toggleEquip(id: string) {
  const idx = selectedEquipIds.value.indexOf(id)
  if (idx >= 0) selectedEquipIds.value.splice(idx, 1)
  else selectedEquipIds.value.push(id)
}

function selectAllEquip() {
  selectedEquipIds.value = equipmentList.value.filter((e: any) => !e.locked).map((e: any) => e._id)
}

function clearSelection() {
  selectedEquipIds.value = []
}

const equipByRarity = computed(() => {
  const groups: Record<string, any[]> = {}
  for (const eq of equipmentList.value) {
    if (!groups[eq.quality]) groups[eq.quality] = []
    groups[eq.quality].push(eq)
  }
  return RARITY_ORDER.filter(r => groups[r]).map(r => ({ rarity: r, items: groups[r] }))
})

function selectRarityEquip(rarity: string) {
  const group = equipByRarity.value.find(g => g.rarity === rarity)
  if (!group) return
  for (const eq of group.items) {
    if (!eq.locked && !selectedEquipIds.value.includes(eq._id)) {
      selectedEquipIds.value.push(eq._id)
    }
  }
}

async function handleDecompose() {
  if (!sect.value || selectedEquipIds.value.length === 0) {
    ui.showToast('请选择要分解的装备', 'error'); return
  }
  try {
    const res: any = await workshopDecompose(sect.value._id, selectedEquipIds.value)
    decomposeResult.value = res.data
    selectedEquipIds.value = []
    await loadEquipment()
    await characterStore.fetchCharacter()
  } catch (e: any) { ui.showToast(e?.message || '分解失败', 'error') }
}

// ═══ 凝宝坛 ═══
const RARITY_ORDER = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色']

const skillsByRarity = computed(() => {
  const groups: Record<string, any[]> = {}
  for (const s of skillList.value) {
    if (!groups[s.rarity]) groups[s.rarity] = []
    groups[s.rarity].push(s)
  }
  return RARITY_ORDER.filter(r => groups[r]).map(r => ({ rarity: r, skills: groups[r] }))
})

const selectedRarity = computed(() => {
  if (selectedSkillIds.value.length === 0) return null
  const first = skillList.value.find((s: any) => s._id === selectedSkillIds.value[0])
  return first?.rarity || null
})

function toggleSkill(id: string) {
  const skill = skillList.value.find((s: any) => s._id === id)
  if (!skill) return
  // 红色及以上稀有度不可合成
  if (RARITY_ORDER.indexOf(skill.rarity) >= 5) {
    ui.showToast('红色及以上稀有度无法合成', 'error')
    return
  }
  const idx = selectedSkillIds.value.indexOf(id)
  if (idx >= 0) selectedSkillIds.value.splice(idx, 1)
  else selectedSkillIds.value.push(id)
}

function selectAllSkills() {
  selectedSkillIds.value = skillList.value.filter((s: any) => !s.locked && RARITY_ORDER.indexOf(s.rarity) < 5).map((s: any) => s._id)
}

function selectRaritySkills(rarity: string) {
  if (RARITY_ORDER.indexOf(rarity) >= 5) return
  const group = skillsByRarity.value.find(g => g.rarity === rarity)
  if (!group) return
  for (const s of group.skills) {
    if (!s.locked && !selectedSkillIds.value.includes(s._id)) {
      selectedSkillIds.value.push(s._id)
    }
  }
}

async function handleSynthesize() {
  if (!sect.value || selectedSkillIds.value.length < 5) {
    ui.showToast('请选择至少5本功法', 'error'); return
  }
  // 检查选中功法中是否有红色及以上稀有度
  const hasRedOrAbove = selectedSkillIds.value.some((id: string) => {
    const s = skillList.value.find((sk: any) => sk._id === id)
    return s && RARITY_ORDER.indexOf(s.rarity) >= 5
  })
  if (hasRedOrAbove) {
    ui.showToast('红色及以上稀有度无法合成', 'error')
    selectedSkillIds.value = []
    return
  }
  try {
    // 检查是否同一稀有度且正好5本 → 单次合成
    const first = skillList.value.find((s: any) => s._id === selectedSkillIds.value[0])
    const allSameRarity = selectedSkillIds.value.every((id: string) => {
      const s = skillList.value.find((sk: any) => sk._id === id)
      return s && s.rarity === first?.rarity
    })
    if (selectedSkillIds.value.length === 5 && allSameRarity) {
      const res: any = await workshopSynthesize(sect.value._id, selectedSkillIds.value)
      synthesizeResult.value = res.data
    } else {
      const res: any = await workshopBatchSynthesize(sect.value._id, selectedSkillIds.value)
      batchSynthResult.value = res.data
    }
    selectedSkillIds.value = []
    await loadSkills()
  } catch (e: any) { ui.showToast(e?.message || '合成失败', 'error') }
}

// ═══ 淬灵鼎 ═══
async function handleEnhance() {
  if (!sect.value || !enhanceTargetId.value) {
    ui.showToast('请选择要强化的装备', 'error'); return
  }
  try {
    const res: any = await workshopEnhance(sect.value._id, enhanceTargetId.value)
    enhanceResult.value = res.data
    if (res.data?.success) {
      ui.showToast('强化成功', 'success')
    } else {
      ui.showToast('强化失败', 'error')
    }
    await loadEquipment()
    await characterStore.fetchCharacter()
  } catch (e: any) { ui.showToast(e?.message || '强化失败', 'error') }
}

// ═══ 绘符案 ═══
async function handleEnchant() {
  if (!sect.value || !enchantTargetId.value || !enchantMaterialName.value) {
    ui.showToast('请选择装备和附魔材料', 'error'); return
  }
  try {
    const res: any = await workshopEnchant(sect.value._id, enchantTargetId.value, enchantMaterialName.value)
    enchantResult.value = res.data
    ui.showToast('附魔成功', 'success')
    await loadEquipment()
    await loadEnchantMaterials()
  } catch (e: any) { ui.showToast(e?.message || '附魔失败', 'error') }
}

// 获取装备的附魔信息
function getEnchantInfo(equip: any) {
  if (equip.enchant) {
    return equip.enchant
  }
  // 兼容旧数据：附魔存在 affixes 中的 enchant_ 前缀词条
  const enchantAffix = (equip.affixes || []).find((a: any) => a.type.startsWith('enchant_'))
  if (enchantAffix) {
    return { type: enchantAffix.type.replace('enchant_', ''), value: enchantAffix.value, label: null }
  }
  return null
}

function getEquipPower(equip: any): number {
  if (!equip) return 0
  const enhanceMult = 1 + (equip.enhanceLevel || 0) * 0.10
  return Math.floor(
    ((equip.baseAttr?.hp || 0) * 0.5 + (equip.baseAttr?.attack || 0) * 5 +
     (equip.baseAttr?.skill || 0) * 5 + (equip.baseAttr?.defense || 0) * 5) * enhanceMult
  )
}
</script>

<template>
  <div class="max-w-3xl mx-auto h-full flex flex-col">
    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center h-full">
      <div class="text-depth-400 text-sm tracking-wider animate-pulse">加载中...</div>
    </div>

    <template v-else>
      <!-- ═══ Header ═══ -->
      <div class="flex items-center gap-3 px-4 pt-4 pb-2 shrink-0">
        <button class="text-depth-500 hover:text-depth-300 text-sm tracking-wider" @click="router.push('/sect')">
          ← 返回宗门
        </button>
        <div class="h-3 w-px bg-white/[0.06]"></div>
        <h1 class="text-lg font-ink font-bold text-gold-400 tracking-[0.08em]">宗门工坊</h1>
      </div>

      <!-- ═══ Facility Status Bar ═══ -->
      <div class="shrink-0 mx-4 mb-2">
        <div class="card px-3 py-2">
          <div class="flex items-center justify-between gap-2 text-[11px]">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-depth-500">化灵</span>
              <span class="text-jade-400/80 font-medium">{{ facilityLevel.decomposition || 1 }}</span>
              <span class="text-depth-700">|</span>
              <span class="text-depth-500">凝宝</span>
              <span class="text-jade-400/80 font-medium">{{ facilityLevel.synthesis || 1 }}</span>
              <span class="text-depth-700">|</span>
              <span class="text-depth-500">淬灵</span>
              <span class="text-jade-400/80 font-medium">{{ facilityLevel.enhance || 1 }}</span>
              <span class="text-depth-700">|</span>
              <span class="text-depth-500">绘符</span>
              <span class="text-jade-400/80 font-medium">{{ facilityLevel.enchant || 1 }}</span>
            </div>
            <span class="text-jade-400 font-medium shrink-0 ml-2">灵铁: {{ characterStore.character?.carbon || 0 }}</span>
          </div>
        </div>
      </div>

      <!-- ═══ Tab Navigation ═══ -->
      <div class="shrink-0 mx-4 mb-3 grid grid-cols-4 gap-1">
        <button v-for="tab in TABS" :key="tab.key"
                class="py-2.5 rounded-md transition-all text-xs tracking-wider"
                :class="activeTab === tab.key
                  ? 'bg-jade-400/12 text-jade-400 border border-jade-400/20 shadow-[0_0_10px_rgba(110,231,183,0.03)]'
                  : 'text-depth-500 hover:text-depth-300 bg-depth-800/40 border border-transparent'"
                @click="switchTab(tab.key)">
          <div class="font-medium leading-tight">{{ tab.label }}</div>
          <div class="text-[9px] mt-0.5 opacity-60">{{ tab.desc }}</div>
        </button>
      </div>

      <!-- ═══ Scrollable Content Area ═══ -->
      <div class="flex-1 overflow-y-auto px-4 pb-6 space-y-4">

        <!-- ============================================ -->
        <!-- 化灵台 - 分解装备 -->
        <!-- ============================================ -->
        <div v-if="activeTab === 'decomposition'" class="card card-jade overflow-hidden">
          <!-- header -->
          <div class="px-4 pt-3.5 pb-3 border-b border-white/[0.04]">
            <div class="flex items-center justify-between">
              <div>
                <h2 class="text-sm font-ink font-bold text-jade-400 tracking-wider">化灵台</h2>
                <p class="text-[11px] text-depth-500 mt-0.5">分解装备为灵铁，设施等级越高产出越多</p>
              </div>
              <div class="flex items-center gap-1">
                <span class="text-[10px] text-depth-500">Lv.</span>
                <span class="text-base font-bold text-jade-400">{{ facilityLevel.decomposition || 1 }}</span>
              </div>
            </div>
          </div>
          <!-- toolbar -->
          <div class="flex items-center justify-between px-4 py-2 bg-white/[0.01] border-b border-white/[0.04]">
            <span class="text-[11px] text-depth-500">
              使用费: <span class="text-gold-400">{{ facilityPrice.decomposition || 0 }}</span> 灵石
            </span>
            <div v-if="isLeader" class="flex gap-1.5">
              <button class="btn-sm text-gold-400 border border-gold-400/15 hover:bg-gold-400/10"
                      @click="startEditPrice('decomposition')">调价</button>
              <button class="btn-sm text-jade-400 border border-jade-400/15 hover:bg-jade-400/10"
                      @click="handleUpgrade('decomposition')">升级</button>
            </div>
          </div>
          <!-- equipment list (grouped by rarity) -->
          <div class="px-4 py-3">
            <div v-if="loadingEquip" class="text-center text-xs text-depth-500 py-6">加载中...</div>
            <div v-else-if="equipmentList.length === 0" class="text-center text-xs text-depth-500 py-6">背包中无可分解的装备</div>
            <div v-else class="space-y-3 max-h-[300px] overflow-y-auto">
              <div v-for="group in equipByRarity" :key="group.rarity">
                <div class="flex items-center gap-2 mb-1.5">
                  <span class="text-xs font-medium" :style="qualityTextStyle(group.rarity)">{{ group.rarity }}</span>
                  <span class="text-[10px] text-depth-500">x{{ group.items.length }}</span>
                  <button v-if="group.items.length > 0"
                          class="text-[10px] px-2 py-0.5 rounded bg-jade-400/10 text-jade-400 border border-jade-400/20 ml-auto hover:bg-jade-400/20"
                          @click="selectRarityEquip(group.rarity)">
                    全选
                  </button>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-1">
                  <div v-for="eq in group.items" :key="eq._id"
                       class="flex items-center gap-2 px-2 py-1.5 rounded transition-all text-xs"
                       :class="eq.locked
                         ? 'opacity-30 bg-depth-800/10'
                         : (selectedEquipIds.includes(eq._id)
                           ? 'bg-jade-400/10 border border-jade-400/20 cursor-pointer'
                           : 'bg-depth-800/30 border border-transparent hover:bg-depth-800/50 cursor-pointer')"
                       @click="!eq.locked && toggleEquip(eq._id)">
                    <div v-if="!eq.locked"
                         class="w-3.5 h-3.5 rounded border shrink-0 flex items-center justify-center"
                         :class="selectedEquipIds.includes(eq._id) ? 'bg-jade-400 border-jade-400' : 'border-depth-500'">
                      <span v-if="selectedEquipIds.includes(eq._id)" class="text-[7px] text-white leading-none">&#10003;</span>
                    </div>
                    <div v-else class="w-3.5 h-3.5 shrink-0 flex items-center justify-center">
                      <span class="text-[8px] text-depth-600">锁</span>
                    </div>
                    <span :style="qualityTextStyle(eq.quality)" class="truncate font-medium">{{ eq.itemName || eq.slotName }}</span>
                    <span class="text-depth-500 shrink-0 ml-auto">+{{ eq.enhanceLevel || 0 }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <!-- actions -->
          <div class="px-4 py-3 border-t border-white/[0.04] bg-white/[0.01]">
            <div class="flex items-center justify-between">
              <div class="flex gap-2">
                <button class="btn-sm btn-secondary" @click="selectAllEquip">全选</button>
                <button class="btn-sm btn-secondary" @click="clearSelection">清空</button>
              </div>
              <div class="flex items-center gap-3">
                <span class="text-[11px] text-depth-500">已选 {{ selectedEquipIds.length }} 件</span>
                <button class="btn-gold text-xs px-5 py-2"
                        :disabled="selectedEquipIds.length === 0"
                        :class="selectedEquipIds.length === 0 ? 'opacity-40 cursor-not-allowed' : ''"
                        @click="handleDecompose">
                  分解
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- ============================================ -->
        <!-- 凝宝坛 - 合成功法 -->
        <!-- ============================================ -->
        <div v-if="activeTab === 'synthesis'" class="card card-jade overflow-hidden">
          <!-- header -->
          <div class="px-4 pt-3.5 pb-3 border-b border-white/[0.04]">
            <div class="flex items-center justify-between">
              <div>
                <h2 class="text-sm font-ink font-bold text-jade-400 tracking-wider">凝宝坛</h2>
                <p class="text-[11px] text-depth-500 mt-0.5">5本同稀有度功法和成更高稀有度</p>
              </div>
              <div class="flex items-center gap-2">
                <span class="text-[10px] text-depth-500">Lv.</span>
                <span class="text-base font-bold text-jade-400">{{ facilityLevel.synthesis || 1 }}</span>
                <span class="text-[10px] text-depth-500 ml-1.5">成功率</span>
                <span class="text-xs font-bold text-jade-400">{{ synthesisRate }}%</span>
              </div>
            </div>
          </div>
          <!-- toolbar -->
          <div class="flex items-center justify-between px-4 py-2 bg-white/[0.01] border-b border-white/[0.04]">
            <span class="text-[11px] text-depth-500">
              使用费: <span class="text-gold-400">{{ facilityPrice.synthesis || 0 }}</span> 灵石
            </span>
            <div v-if="isLeader" class="flex gap-1.5">
              <button class="btn-sm text-gold-400 border border-gold-400/15 hover:bg-gold-400/10"
                      @click="startEditPrice('synthesis')">调价</button>
              <button class="btn-sm text-jade-400 border border-jade-400/15 hover:bg-jade-400/10"
                      @click="handleUpgrade('synthesis')">升级</button>
            </div>
          </div>
          <!-- skills list -->
          <div class="px-4 py-3">
            <div v-if="loadingSkills" class="text-center text-xs text-depth-500 py-6">加载中...</div>
            <div v-else-if="skillsByRarity.length === 0" class="text-center text-xs text-depth-500 py-6">背包中无功法</div>
            <div v-else class="space-y-3 max-h-[300px] overflow-y-auto">
              <div v-for="group in skillsByRarity" :key="group.rarity">
                <div class="flex items-center gap-2 mb-1.5">
                  <span class="text-xs font-medium" :style="qualityTextStyle(group.rarity)">{{ group.rarity }}</span>
                  <span class="text-[10px] text-depth-500">x{{ group.skills.length }}</span>
                  <span v-if="RARITY_ORDER.indexOf(group.rarity) < 5" class="text-[10px] text-depth-600">可合成 {{ Math.floor(group.skills.length / 5) }} 次</span>
                  <span v-else class="text-[10px] text-crimson-400">不可合成</span>
                  <button v-if="group.skills.length >= 5 && RARITY_ORDER.indexOf(group.rarity) < 5"
                          class="text-[10px] px-2 py-0.5 rounded bg-jade-400/10 text-jade-400 border border-jade-400/20 ml-auto hover:bg-jade-400/20"
                          @click="selectRaritySkills(group.rarity)">
                    全选
                  </button>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-1">
                  <div v-for="s in group.skills" :key="s._id"
                       class="flex items-center gap-2 px-2 py-1.5 rounded transition-all text-xs"
                       :class="s.locked
                         ? 'opacity-30 bg-depth-800/10'
                         : (selectedSkillIds.includes(s._id)
                           ? 'bg-jade-400/10 border border-jade-400/20'
                           : 'bg-depth-800/30 border border-transparent hover:bg-depth-800/50 cursor-pointer')"
                       @click="!s.locked && toggleSkill(s._id)">
                    <div v-if="!s.locked"
                         class="w-3.5 h-3.5 rounded border shrink-0 flex items-center justify-center"
                         :class="selectedSkillIds.includes(s._id) ? 'bg-jade-400 border-jade-400' : 'border-depth-500'">
                      <span v-if="selectedSkillIds.includes(s._id)" class="text-[7px] text-white leading-none">&#10003;</span>
                    </div>
                    <div v-else class="w-3.5 h-3.5 shrink-0 flex items-center justify-center">
                      <span class="text-[8px] text-depth-600">锁</span>
                    </div>
                    <span :style="qualityTextStyle(s.rarity)" class="truncate">{{ s.skillName }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <!-- actions -->
          <div class="px-4 py-3 border-t border-white/[0.04] bg-white/[0.01]">
            <div class="flex items-center justify-between">
              <div class="flex gap-2">
                <button class="btn-sm btn-secondary" @click="selectAllSkills">全选</button>
                <button class="btn-sm btn-secondary" @click="selectedSkillIds = []">清空</button>
              </div>
              <div class="flex items-center gap-3">
                <span class="text-[11px] text-depth-500">已选 {{ selectedSkillIds.length }} 本</span>
                <button class="btn-gold text-xs px-5 py-2"
                        :disabled="selectedSkillIds.length < 5"
                        :class="selectedSkillIds.length < 5 ? 'opacity-40 cursor-not-allowed' : ''"
                        @click="handleSynthesize">
                  合成
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- ============================================ -->
        <!-- 淬灵鼎 - 强化装备 -->
        <!-- ============================================ -->
        <div v-if="activeTab === 'enhance'" class="card card-jade overflow-hidden">
          <!-- header -->
          <div class="px-4 pt-3.5 pb-3 border-b border-white/[0.04]">
            <div class="flex items-center justify-between">
              <div>
                <h2 class="text-sm font-ink font-bold text-jade-400 tracking-wider">淬灵鼎</h2>
                <p class="text-[11px] text-depth-500 mt-0.5">强化装备不掉级，消耗灵铁</p>
              </div>
              <div class="flex items-center gap-2">
                <span class="text-[10px] text-depth-500">Lv.</span>
                <span class="text-base font-bold text-jade-400">{{ facilityLevel.enhance || 1 }}</span>
                <span class="text-[10px] text-depth-500 ml-1.5">当前成功率</span>
                <span class="text-xs font-bold text-jade-400">{{ enhanceRate }}%</span>
              </div>
            </div>
          </div>
          <!-- toolbar -->
          <div class="flex items-center justify-between px-4 py-2 bg-white/[0.01] border-b border-white/[0.04]">
            <span class="text-[11px] text-depth-500">
              使用费: <span class="text-gold-400">{{ facilityPrice.enhance || 0 }}</span> 灵石
            </span>
            <div v-if="isLeader" class="flex gap-1.5">
              <button class="btn-sm text-gold-400 border border-gold-400/15 hover:bg-gold-400/10"
                      @click="startEditPrice('enhance')">调价</button>
              <button class="btn-sm text-jade-400 border border-jade-400/15 hover:bg-jade-400/10"
                      @click="handleUpgrade('enhance')">升级</button>
            </div>
          </div>
          <!-- equipment list (grouped by rarity) -->
          <div class="px-4 py-3">
            <div v-if="loadingEquip" class="text-center text-xs text-depth-500 py-6">加载中...</div>
            <div v-else-if="equipmentList.length === 0" class="text-center text-xs text-depth-500 py-6">背包中无装备</div>
            <div v-else class="space-y-3 max-h-[260px] overflow-y-auto">
              <div v-for="group in equipByRarity" :key="group.rarity">
                <div class="flex items-center gap-2 mb-1.5">
                  <span class="text-xs font-medium" :style="qualityTextStyle(group.rarity)">{{ group.rarity }}</span>
                  <span class="text-[10px] text-depth-500">x{{ group.items.length }}</span>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-1">
                  <div v-for="eq in group.items" :key="eq._id"
                       class="flex items-center gap-2.5 px-3 py-2 rounded-lg transition-all text-xs"
                       :class="eq.locked
                         ? 'opacity-30 bg-depth-800/10'
                         : (enhanceTargetId === eq._id
                           ? 'bg-jade-400/10 border border-jade-400/20 cursor-pointer'
                           : 'bg-depth-800/30 border border-transparent hover:bg-depth-800/50 cursor-pointer')"
                       @click="!eq.locked && (enhanceTargetId = eq._id, enhanceResult = null)">
                    <!-- radio -->
                    <div v-if="!eq.locked"
                         class="w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center"
                         :class="enhanceTargetId === eq._id ? 'border-jade-400' : 'border-depth-500'">
                      <div v-if="enhanceTargetId === eq._id" class="w-2 h-2 rounded-full bg-jade-400"></div>
                    </div>
                    <div v-else class="w-4 h-4 shrink-0 flex items-center justify-center">
                      <span class="text-[9px] text-depth-600">锁</span>
                    </div>
                    <span :style="qualityTextStyle(eq.quality)" class="font-medium truncate">{{ eq.itemName || eq.slotName }}</span>
                    <span class="text-jade-400 shrink-0 ml-auto">+{{ eq.enhanceLevel || 0 }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <!-- actions -->
          <div class="px-4 py-3 border-t border-white/[0.04] bg-white/[0.01]">
            <div class="flex items-center justify-between">
              <div class="text-[11px] text-depth-500">
                消耗灵铁:
                <span class="text-jade-400">
                  {{ getEnhanceIronCost(equipmentList.find(e => e._id === enhanceTargetId)) }}
                </span>
              </div>
              <div class="flex items-center gap-3">
                <div v-if="enhanceResult" class="text-xs mr-1">
                  <span :class="enhanceResult.success ? 'text-jade-400' : 'text-crimson-400'">
                    {{ enhanceResult.success ? '成功' : '失败' }}
                  </span>
                  <span class="text-depth-500 ml-1 text-[11px]">({{ enhanceResult.rate }}%)</span>
                </div>
                <button class="btn-gold text-xs px-6 py-2"
                        :disabled="!enhanceTargetId"
                        :class="!enhanceTargetId ? 'opacity-40 cursor-not-allowed' : ''"
                        @click="handleEnhance">
                  强化
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- ============================================ -->
        <!-- 绘符案 - 附魔装备 -->
        <!-- ============================================ -->
        <div v-if="activeTab === 'enchant'" class="card card-jade overflow-hidden">
          <!-- header -->
          <div class="px-4 pt-3.5 pb-3 border-b border-white/[0.04]">
            <div class="flex items-center justify-between">
              <div>
                <h2 class="text-sm font-ink font-bold text-jade-400 tracking-wider">绘符案</h2>
                <p class="text-[11px] text-depth-500 mt-0.5">使用BOSS材料为装备附魔，新附魔顶替旧附魔</p>
              </div>
              <div class="flex items-center gap-1">
                <span class="text-[10px] text-depth-500">Lv.</span>
                <span class="text-base font-bold text-jade-400">{{ facilityLevel.enchant || 1 }}</span>
              </div>
            </div>
          </div>
          <!-- toolbar -->
          <div class="flex items-center justify-between px-4 py-2 bg-white/[0.01] border-b border-white/[0.04]">
            <span class="text-[11px] text-depth-500">
              使用费: <span class="text-gold-400">{{ facilityPrice.enchant || 0 }}</span> 灵石
            </span>
            <div v-if="isLeader" class="flex gap-1.5">
              <button class="btn-sm text-gold-400 border border-gold-400/15 hover:bg-gold-400/10"
                      @click="startEditPrice('enchant')">调价</button>
              <button class="btn-sm text-jade-400 border border-jade-400/15 hover:bg-jade-400/10"
                      @click="handleUpgrade('enchant')">升级</button>
            </div>
          </div>
          <!-- equipment + material selection -->
          <div class="px-4 py-3 space-y-4">
            <!-- 装备选择 -->
            <div>
              <h3 class="text-xs text-depth-300 tracking-wider mb-2">选择装备</h3>
              <div v-if="loadingEquip" class="text-center text-xs text-depth-500 py-4">加载中...</div>
              <div v-else-if="equipmentList.length === 0" class="text-center text-xs text-depth-500 py-4">无可用装备</div>
              <div v-else class="space-y-3 max-h-[240px] overflow-y-auto">
                <div v-for="group in equipByRarity" :key="group.rarity">
                  <div class="flex items-center gap-2 mb-1.5">
                    <span class="text-xs font-medium" :style="qualityTextStyle(group.rarity)">{{ group.rarity }}</span>
                    <span class="text-[10px] text-depth-500">x{{ group.items.length }}</span>
                  </div>
                  <div class="grid grid-cols-2 sm:grid-cols-3 gap-1">
                    <div v-for="eq in group.items" :key="eq._id"
                         class="flex items-center gap-2.5 px-2.5 py-2 rounded-lg transition-all text-xs"
                         :class="eq.locked
                           ? 'opacity-30 bg-depth-800/10'
                           : (enchantTargetId === eq._id
                             ? 'bg-jade-400/10 border border-jade-400/20 cursor-pointer'
                             : 'bg-depth-800/30 border border-transparent hover:bg-depth-800/50 cursor-pointer')"
                         @click="!eq.locked && (enchantTargetId = eq._id, enchantResult = null)">
                      <div v-if="!eq.locked"
                           class="w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center"
                           :class="enchantTargetId === eq._id ? 'border-jade-400' : 'border-depth-500'">
                        <div v-if="enchantTargetId === eq._id" class="w-2 h-2 rounded-full bg-jade-400"></div>
                      </div>
                      <div v-else class="w-4 h-4 shrink-0 flex items-center justify-center">
                        <span class="text-[9px] text-depth-600">锁</span>
                      </div>
                      <span :style="qualityTextStyle(eq.quality)" class="truncate">{{ eq.itemName || eq.slotName }}</span>
                      <span class="text-depth-600 text-[10px] shrink-0 ml-auto">+{{ eq.enhanceLevel || 0 }}</span>
                    </div>
                  </div>
                </div>
              </div>
              <!-- current enchant -->
              <div v-if="enchantTargetId" class="mt-2">
                <div v-for="eq in equipmentList.filter(e => e._id === enchantTargetId)" :key="eq._id">
                  <div v-if="getEnchantInfo(eq)" class="text-[10px] text-depth-400">
                    当前附魔：
                    <span class="text-jade-400">{{ getEnchantInfo(eq)?.label || '已附魔' }}</span>
                  </div>
                  <div v-else class="text-[10px] text-depth-600">未附魔</div>
                </div>
              </div>
            </div>

            <div class="h-px bg-white/[0.04]"></div>

            <!-- 材料选择 -->
            <div>
              <div class="flex items-center justify-between mb-2">
                <h3 class="text-xs text-depth-300 tracking-wider">选择附魔材料</h3>
                <button class="text-[10px] px-2 py-1 rounded bg-depth-700/60 text-depth-400 border border-white/[0.06] hover:bg-depth-700"
                        @click="loadEnchantMaterials()">刷新</button>
              </div>
              <div v-if="enchantMaterials.length === 0" class="text-center text-xs text-depth-500 py-4">背包中无附魔材料，击败各图BOSS可获得</div>
              <div v-else class="space-y-1 max-h-[180px] overflow-y-auto">
                <div v-for="mat in enchantMaterials" :key="mat.name"
                     class="flex items-center gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer transition-all text-xs"
                     :class="enchantMaterialName === mat.name
                       ? 'bg-jade-400/10 border border-jade-400/20'
                       : 'bg-depth-800/30 border border-transparent hover:bg-depth-800/50'"
                     @click="enchantMaterialName = mat.name; enchantResult = null">
                  <div class="w-6 h-6 rounded bg-gold-400/8 flex items-center justify-center text-[10px] shrink-0 text-gold-400/70">
                    &#9670;
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="text-depth-200 truncate">{{ mat.name }}</div>
                    <div v-if="mat.config" class="text-jade-400 text-[10px]">{{ mat.config.effectLabel }}</div>
                  </div>
                  <span class="text-depth-500 text-[10px] shrink-0">x{{ mat.quantity }}</span>
                </div>
              </div>
            </div>
          </div>
          <!-- actions -->
          <div class="px-4 py-3 border-t border-white/[0.04] bg-white/[0.01]">
            <div class="flex items-center justify-between">
              <div v-if="enchantResult" class="text-xs text-jade-400">
                附魔成功 · {{ enchantResult.effectLabel }}
              </div>
              <div v-else></div>
              <button class="btn-gold text-xs px-6 py-2"
                      :disabled="!enchantTargetId || !enchantMaterialName"
                      :class="(!enchantTargetId || !enchantMaterialName) ? 'opacity-40 cursor-not-allowed' : ''"
                      @click="handleEnchant">
                附魔
              </button>
            </div>
          </div>
        </div>

      </div>
      <!-- ═══ End Scrollable Content ═══ -->

      <!-- ═══ 调价弹窗 ═══ -->
      <Teleport to="body">
        <div v-if="editingPrice" class="fixed inset-0 z-50 flex items-center justify-center p-4"
             style="background: var(--bg-modal-overlay)" @click.self="editingPrice = null">
          <div class="card w-full max-w-sm mx-auto p-6 animate-fade-in">
            <h2 class="text-base font-ink font-bold text-gold-400 mb-1 text-center tracking-wider">设置使用费</h2>
            <div class="h-px bg-gold-400/20 my-4"></div>
            <p class="text-xs text-depth-400 text-center mb-4">
              {{ FACILITY_NAMES[editingPrice.facility] }} · 当前: {{ facilityPrice[editingPrice.facility as keyof typeof facilityPrice] || 0 }} 灵石
            </p>
            <div class="flex items-center gap-3 mb-4">
              <input v-model.number="editingPrice.price" type="number" min="0" max="100000"
                     class="flex-1 bg-depth-800 border border-white/[0.08] rounded-lg px-4 py-2.5 text-sm text-depth-200 text-center focus:outline-none focus:border-jade-400/30" />
              <span class="text-xs text-depth-500">灵石</span>
            </div>
            <div class="flex gap-3">
              <button class="btn-gold flex-1 py-2.5 text-sm tracking-wider" @click="savePrice">保存</button>
              <button class="btn-secondary flex-1 py-2.5" @click="editingPrice = null">取消</button>
            </div>
          </div>
        </div>
      </Teleport>

      <!-- ═══ 分解结果弹窗 ═══ -->
      <Teleport to="body">
        <div v-if="decomposeResult" class="fixed inset-0 z-50 flex items-center justify-center p-4"
             style="background: var(--bg-modal-overlay)" @click.self="decomposeResult = null">
          <div class="card w-full max-w-sm mx-auto p-6 animate-fade-in border-jade-400/20">
            <h2 class="text-base font-ink font-bold text-jade-400 mb-1 text-center tracking-wider">分解完成</h2>
            <div class="h-px bg-jade-400/20 my-4"></div>
            <div class="text-center mb-4">
              <div class="text-3xl font-ink text-jade-400 mb-2">+{{ decomposeResult.obtainedIron }} 灵铁</div>
              <div class="text-xs text-depth-400">分解 {{ decomposeResult.decomposed }} 件装备</div>
              <div v-if="decomposeResult.cost > 0" class="text-[11px] text-depth-500 mt-1">消耗 {{ decomposeResult.cost }} 灵石</div>
            </div>
            <div v-if="decomposeResult.details?.length" class="space-y-1 mb-4 max-h-[200px] overflow-y-auto">
              <div v-for="d in decomposeResult.details" :key="d.name"
                   class="flex justify-between text-xs text-depth-400 py-1 px-3 rounded bg-depth-800/30">
                <span>{{ d.name }}</span>
                <span class="text-jade-400">+{{ d.iron }} 灵铁</span>
              </div>
            </div>
            <button class="btn-gold w-full py-2.5 text-sm tracking-wider"
                    @click="decomposeResult = null">知道了</button>
          </div>
        </div>
      </Teleport>

      <!-- ═══ 合成结果弹窗 ═══ -->
      <Teleport to="body">
        <div v-if="synthesizeResult" class="fixed inset-0 z-50 flex items-center justify-center p-4"
             style="background: var(--bg-modal-overlay)" @click.self="synthesizeResult = null">
          <div class="card w-full max-w-sm mx-auto p-6 animate-fade-in"
               :class="synthesizeResult.success ? 'border-jade-400/20' : 'border-crimson-400/20'">
            <h2 class="text-base font-ink font-bold text-center tracking-wider mb-1"
                :class="synthesizeResult.success ? 'text-jade-400' : 'text-crimson-400'">
              {{ synthesizeResult.success ? '合成成功' : '合成失败' }}
            </h2>
            <div class="h-px my-4" :class="synthesizeResult.success ? 'bg-jade-400/20' : 'bg-crimson-400/20'"></div>
            <div class="text-center mb-4">
              <div v-if="synthesizeResult.success" class="text-sm font-ink mb-2">
                <span :style="qualityTextStyle(synthesizeResult.skillRarity)">{{ synthesizeResult.skillName }}</span>
              </div>
              <div v-else class="text-sm text-depth-400">所有功法在合成中消散了</div>
              <div class="text-[11px] text-depth-500 mt-2">消耗 {{ synthesizeResult.cost || 0 }} 灵石</div>
            </div>
            <button class="btn-gold w-full py-2.5 text-sm tracking-wider"
                    @click="synthesizeResult = null">知道了</button>
          </div>
        </div>
      </Teleport>

      <!-- ═══ 一键合成结果弹窗 ═══ -->
      <Teleport to="body">
        <div v-if="batchSynthResult" class="fixed inset-0 z-50 flex items-center justify-center p-4"
             style="background: var(--bg-modal-overlay)" @click.self="batchSynthResult = null">
          <div class="card w-full max-w-sm mx-auto p-6 animate-fade-in border-jade-400/20">
            <h2 class="text-base font-ink font-bold text-jade-400 text-center tracking-wider mb-1">一键合成完成</h2>
            <div class="h-px bg-jade-400/20 my-4"></div>
            <div class="text-center mb-4">
              <div class="flex justify-center gap-8 text-xs mb-3">
                <div>
                  <div class="text-jade-400 text-lg font-ink">{{ batchSynthResult.totalSuccess || 0 }}</div>
                  <div class="text-depth-500">成功</div>
                </div>
                <div>
                  <div class="text-crimson-400 text-lg font-ink">{{ batchSynthResult.totalFail || 0 }}</div>
                  <div class="text-depth-500">失败</div>
                </div>
              </div>
              <div v-if="batchSynthResult.results?.length" class="space-y-2 text-[11px]">
                <div v-for="r in batchSynthResult.results" :key="r.rarity"
                     class="px-3 py-2 rounded bg-depth-800/30">
                  <div class="flex justify-between text-depth-400 mb-1">
                    <span>{{ r.rarity }} → {{ r.targetRarity }}</span>
                    <span>{{ r.success }}成功 {{ r.fail }}失败</span>
                  </div>
                  <div v-if="r.skillNames?.length" class="flex flex-wrap gap-1">
                    <span v-for="(name, i) in r.skillNames" :key="i"
                          :style="qualityTextStyle(r.targetRarity)" class="text-[11px]">{{ name }}{{ i < r.skillNames.length - 1 ? '、' : '' }}</span>
                  </div>
                </div>
              </div>
              <div v-if="batchSynthResult.totalCost > 0" class="text-[11px] text-depth-500 mt-3">
                消耗 {{ batchSynthResult.totalCost }} 灵石
              </div>
            </div>
            <button class="btn-gold w-full py-2.5 text-sm tracking-wider"
                    @click="batchSynthResult = null">知道了</button>
          </div>
        </div>
      </Teleport>
    </template>
  </div>
</template>
