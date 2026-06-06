<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { getAlchemyInfo, startRefining, startSingleRefining, collectPills, buyAlchemyFurnace, releaseStrangeFire } from '../services/gameApi'
import { formatNumber } from '../utils/format'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import {
  PILL_RECIPES,
  ALCHEMY_QUALITY_NAMES,
  ALCHEMY_REFINE_TIMES,
  ALCHEMY_UNLOCK_LEVELS,
  FARM_HERBS,
  FARM_HERB_QUALITIES,
  PILL_QUALITIES,
  qualityTextStyle,
  getEquipImage,
} from '../utils/constants'

const characterStore = useCharacterStore()
const ui = useUiStore()

// 炼丹状态
const alchemyLevel = ref(1)
const alchemyExp = ref(0)
const nextLevelExp = ref(50)
const furnaceCount = ref(1)
const furnaces = ref<{ index: number; pillName: string | null; herbName: string | null; startedAt: string | null }[]>([])
const canExpand = ref(false)
const expandCost = ref(500)
const expandCarbonCost = ref(15)
const expandJadeCost = ref(0)
const showFurnaceConfirm = ref(false)
const furnaceConfirmLoading = ref(false)
const spiritStones = ref(0)
const carbon = ref(0)

// 配方选择
const showRecipeDropdown = ref(false)
const selectedPill = ref<string | null>(null)

// 收丹结果弹窗
const showCollectModal = ref(false)
const collectResults = ref<{ pillName: string; quality: string }[]>([])

// 单个炼制弹窗
const showSingleRefine = ref(false)
const singleRefineIndex = ref(-1)

// 轮询
let pollInterval: any = null
let tickInterval: any = null

// 倒计时
const timeRemaining = ref<Record<number, number>>({})

// 计算当前等级的已解锁稀有度
const unlockedRarities = computed(() => {
  const rarities: number[] = []
  for (const unlock of ALCHEMY_UNLOCK_LEVELS) {
    if (alchemyLevel.value >= unlock.level) {
      rarities.push(unlock.rarity)
    }
  }
  return rarities
})

// 所有配方（含锁定）
const allRecipes = computed(() => {
  return PILL_RECIPES.map(r => {
    const herb = FARM_HERBS.find(h => h.name === r.herbName)
    const rarity = herb?.rarity ?? 0
    return {
      ...r,
      rarity,
      unlocked: unlockedRarities.value.includes(rarity),
      quality: ALCHEMY_QUALITY_NAMES[rarity] || '白色',
    }
  })
})

// 选择的配方详情
const selectedRecipe = computed(() => {
  if (!selectedPill.value) return null
  return allRecipes.value.find(r => r.pillName === selectedPill.value) || null
})

// 材料是否充足
const hasEnoughMaterials = computed(() => {
  const recipe = selectedRecipe.value
  if (!recipe) return false
  const materialInventory = characterStore.character?.materialInventory || {}
  const qty = (materialInventory as Record<string, number>)[recipe.herbName] || 0
  return qty >= recipe.quantity
})

// 材料数量
const materialCount = computed(() => {
  const recipe = selectedRecipe.value
  if (!recipe) return 0
  const materialInventory = characterStore.character?.materialInventory || {}
  return (materialInventory as Record<string, number>)[recipe.herbName] || 0
})

// 经验百分比
const expPct = computed(() => {
  if (nextLevelExp.value <= 0) return 100
  return Math.min(100, (alchemyExp.value / nextLevelExp.value) * 100)
})

// 下一个解锁等级
const nextUnlock = computed(() => {
  for (const u of ALCHEMY_UNLOCK_LEVELS) {
    if (alchemyLevel.value < u.level) return u
  }
  return null
})

// 排序后的炉位
const sortedFurnaces = computed(() => {
  return [...furnaces.value].sort((a, b) => a.index - b.index)
})

// 是否有空闲炉位
const hasEmptyFurnace = computed(() => {
  return furnaces.value.some(f => f.pillName === null && f.startedAt === null)
})

// 是否有完成的丹炉
const hasCompletedFurnaces = computed(() => {
  return furnaces.value.some(f => isFurnaceDone(f))
})

// 是否有炼制中的丹炉
const hasRefiningFurnaces = computed(() => {
  return furnaces.value.some(f => isFurnaceRefining(f))
})

// 异火数量
const strangeFireCount = computed(() => {
  return characterStore.character?.pillInventory?.['异火'] || 0
})

// 倒计时格式化
function formatTime(seconds: number): string {
  if (seconds <= 0) return '炼制完成'
  if (seconds < 60) return `${Math.ceil(seconds)}秒`
  const m = Math.floor(seconds / 60)
  const h = Math.floor(m / 60)
  const leftM = m % 60
  if (h > 0) return `${h}时${leftM}分`
  return `${m}分`
}

// 简约版倒计时 MM:SS / H:MM:SS
function formatSimpleTime(seconds: number): string {
  if (seconds <= 0) return '00:00'
  const totalSec = Math.ceil(seconds)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  const h = Math.floor(m / 60)
  const leftM = m % 60
  if (h > 0) return `${h}:${String(leftM).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

// 获取丹药品质
function getPillQuality(pillName: string): string {
  return PILL_QUALITIES[pillName] || '白色'
}

// 获取草药品质
function getHerbQuality(herbName: string): string {
  return FARM_HERB_QUALITIES[herbName] || '白色'
}

// 获取炼制时间（秒）
function getRefineTime(recipe: { rarity: number }): number {
  return ALCHEMY_REFINE_TIMES[recipe.rarity] || 600
}

// 格式化炼制时长
function formatRefineTime(seconds: number): string {
  const m = seconds / 60
  return `${m}分钟`
}

// 判断丹炉是否完成
function isFurnaceDone(slot: { pillName: string | null; startedAt: string | null }): boolean {
  if (!slot.pillName || !slot.startedAt) return false
  const recipe = allRecipes.value.find(r => r.pillName === slot.pillName)
  if (!recipe) return false
  const refineTime = getRefineTime(recipe)
  const elapsed = (Date.now() - new Date(slot.startedAt).getTime()) / 1000
  return elapsed >= refineTime
}

// 判断炉子是否正在炼制中
function isFurnaceRefining(slot: { pillName: string | null; startedAt: string | null }): boolean {
  return slot.pillName !== null && slot.startedAt !== null && !isFurnaceDone(slot)
}

// 获取炉位剩余时间
function getSlotRemaining(slot: { pillName: string | null; startedAt: string | null }): number {
  if (!slot.pillName || !slot.startedAt) return 0
  const recipe = allRecipes.value.find(r => r.pillName === slot.pillName)
  if (!recipe) return 0
  const refineTime = getRefineTime(recipe)
  const elapsed = (Date.now() - new Date(slot.startedAt).getTime()) / 1000
  return Math.max(0, refineTime - elapsed)
}

// 获取炼丹信息
async function fetchAlchemyInfo() {
  try {
    const res = await getAlchemyInfo()
    const data = res.data
    alchemyLevel.value = data.level
    alchemyExp.value = data.exp
    nextLevelExp.value = data.nextLevelExp
    furnaceCount.value = data.furnaceCount
    furnaces.value = data.furnaces
    canExpand.value = data.canExpand
    expandCost.value = data.expandCost
    expandCarbonCost.value = data.expandCarbonCost || 0
    expandJadeCost.value = data.expandJadeCost || 0
    spiritStones.value = characterStore.character?.spiritStones || 0
    carbon.value = characterStore.character?.carbon || 0
  } catch (e: any) {
    ui.showToast(e.message || '获取炼丹信息失败')
  }
}

// 获取解锁等级
function getUnlockLevel(rarity: number): number {
  const unlock = ALCHEMY_UNLOCK_LEVELS.find(u => u.rarity === rarity)
  return unlock?.level ?? 1
}

// 选择丹药配方
function selectPill(pillName: string) {
  selectedPill.value = pillName
  showRecipeDropdown.value = false
}

// 切换下拉
function toggleDropdown() {
  showRecipeDropdown.value = !showRecipeDropdown.value
}

// 一键炼制
async function handleStartRefine() {
  if (!selectedPill.value) {
    ui.showToast('请先选择要炼制的丹药')
    return
  }
  if (!hasEnoughMaterials.value) {
    ui.showToast('材料不足')
    return
  }
  if (!hasEmptyFurnace.value) {
    ui.showToast('没有空闲的炼丹炉')
    return
  }
  try {
    const res = await startRefining(selectedPill.value)
    furnaces.value = res.data.furnaces
    const count: number = res.data.startedCount || 1
    selectedPill.value = null
    await characterStore.fetchCharacter()
    ui.showToast(`已开始炼制 ${count} 炉`)
  } catch (e: any) {
    ui.showToast(e.message || '炼制失败')
  }
}

// 打开单个炼制弹窗
function openSingleRefine(slotIndex: number) {
  singleRefineIndex.value = slotIndex
  showSingleRefine.value = true
}

// 单个炼制确认
async function confirmSingleRefine(pillName: string) {
  try {
    const res = await startSingleRefining(singleRefineIndex.value, pillName)
    furnaces.value = res.data.furnaces
    showSingleRefine.value = false
    await characterStore.fetchCharacter()
    ui.showToast('已开始炼制')
  } catch (e: any) {
    ui.showToast(e.message || '炼制失败')
  }
}

// 收丹（单个炉位）
async function collectSlot(slotIndex: number) {
  try {
    const res = await collectPills([slotIndex])
    const data = res.data
    furnaces.value = data.furnaces
    alchemyExp.value = data.alchemyExp
    alchemyLevel.value = data.newLevel || alchemyLevel.value
    nextLevelExp.value = data.nextLevelExp
    if (data.collected && data.collected.length > 0) {
      collectResults.value = data.collected
      showCollectModal.value = true
    }
    if (data.leveledUp) {
      ui.showToast(`炼丹等级提升！当前 Lv.${data.newLevel}`)
    }
  } catch (e: any) {
    ui.showToast(e.message || '收丹失败')
  }
}

// 一键收丹
async function collectAll() {
  try {
    const res = await collectPills([])
    const data = res.data
    furnaces.value = data.furnaces
    alchemyExp.value = data.alchemyExp
    alchemyLevel.value = data.newLevel || alchemyLevel.value
    nextLevelExp.value = data.nextLevelExp
    if (data.collected && data.collected.length > 0) {
      collectResults.value = data.collected
      showCollectModal.value = true
    } else {
      ui.showToast('没有可收取的丹药')
    }
    if (data.leveledUp) {
      ui.showToast(`炼丹等级提升！当前 Lv.${data.newLevel}`)
    }
  } catch (e: any) {
    ui.showToast(e.message || '收丹失败')
  }
}

// 释放异火
async function handleReleaseFire() {
  try {
    const res = await releaseStrangeFire()
    furnaces.value = res.data.furnaces
    await characterStore.fetchCharacter()
    ui.showToast('异火释放成功，丹药炼制时间缩减5分钟')
  } catch (e: any) {
    ui.showToast(e.message || '释放异火失败')
  }
}

// 购买炼丹炉
function handleBuyFurnace() {
  showFurnaceConfirm.value = true
}
async function confirmBuyFurnace() {
  furnaceConfirmLoading.value = true
  try {
    const res = await buyAlchemyFurnace()
    const data = res.data
    showFurnaceConfirm.value = false
    furnaceCount.value = data.furnaceCount
      if (data.expandType === 'jade') {
        if (characterStore.character) characterStore.character.jade = data.jade
      } else {
        spiritStones.value = data.spiritStones
        carbon.value = data.carbon ?? 0
        if (characterStore.character) {
          characterStore.character.spiritStones = data.spiritStones
          characterStore.character.carbon = data.carbon ?? characterStore.character.carbon
        }
      }
    await fetchAlchemyInfo()
    ui.showToast(`购买成功！当前 ${data.furnaceCount} 个炼丹炉`)
  } catch (e: any) {
    ui.showToast(e.message || '购买失败')
  } finally {
    furnaceConfirmLoading.value = false
  }
}

// 更新倒计时
function updateTimers() {
  for (const slot of furnaces.value) {
    if (slot.pillName && slot.startedAt) {
      const remaining = getSlotRemaining(slot)
      timeRemaining.value[slot.index] = remaining
    }
  }
}

// 轮询服务器
function startPolling() {
  pollInterval = setInterval(fetchAlchemyInfo, 10000)
}

onMounted(async () => {
  await characterStore.fetchCharacter()
  await fetchAlchemyInfo()
  tickInterval = setInterval(updateTimers, 1000)
  startPolling()
})

onUnmounted(() => {
  if (tickInterval) clearInterval(tickInterval)
  if (pollInterval) clearInterval(pollInterval)
})
</script>

<template>
  <div class="max-w-lg mx-auto h-full flex flex-col items-center gap-3 p-4 overflow-y-auto">
    <!-- 顶部信息栏 -->
    <div class="card card-gold w-full p-4 flex flex-col gap-2">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="text-lg font-bold" style="color: #6ee7b7">炼丹</span>
          <span class="text-sm" style="color: #d4a574">Lv.{{ alchemyLevel }}</span>
        </div>
        <div class="flex items-center gap-3">
          <button
            v-if="canExpand"
            class="px-3 py-1 text-xs rounded"
            style="background: #1a1a2e; color: #d4a574; border: 1px solid #d4a574"
            @click="handleBuyFurnace"
          >
            购买丹炉 <template v-if="expandJadeCost">({{ expandJadeCost }}仙玉)</template><template v-else>({{ formatNumber(expandCost) }}灵石 + {{ expandCarbonCost }}灵铁)</template>
          </button>
        </div>
      </div>
      <!-- 经验条 -->
      <div class="w-full h-2 rounded-full overflow-hidden" style="background: #1a1a2e">
        <div
          class="h-full rounded-full transition-all duration-500"
          :style="{ width: expPct + '%', background: 'linear-gradient(90deg, #6ee7b7, #d4a574)' }"
        />
      </div>
      <div class="flex justify-between text-xs" style="color: #888">
        <span>{{ formatNumber(alchemyExp) }} / {{ formatNumber(nextLevelExp) }}</span>
        <span v-if="nextUnlock">第{{ nextUnlock.level }}级解锁{{ nextUnlock.name }}丹药</span>
        <span v-else>已满级</span>
      </div>
    </div>

    <!-- 丹方选择 -->
    <div class="card card-gold w-full p-3">
      <div class="flex items-center justify-between mb-2">
        <span class="text-sm font-bold" style="color: #6ee7b7">丹药配方</span>
      </div>
      <!-- 下拉选择 -->
      <div class="relative">
        <button
          class="w-full flex items-center justify-between px-3 py-2 rounded text-sm"
          style="background: #1a1a2e; border: 1px solid #2a2a3e; color: #d1d5db"
          @click="toggleDropdown"
        >
          <span v-if="!selectedPill" style="color: #888">点击选择要炼制的丹药...</span>
          <span v-else :style="qualityTextStyle(getPillQuality(selectedPill), '#6ee7b7')">
            {{ selectedPill }}
          </span>
          <span :style="{ transform: showRecipeDropdown ? 'rotate(180deg)' : '', transition: 'transform 0.2s' }">▼</span>
        </button>
        <!-- 下拉选项 -->
        <div
          v-if="showRecipeDropdown"
          class="absolute z-10 w-full mt-1 rounded max-h-48 overflow-y-auto"
          style="background: #1a1a2e; border: 1px solid #2a2a3e"
          @click.stop
        >
          <div class="fixed inset-0 z-[-1]" @click="showRecipeDropdown = false" />
          <div
            v-for="recipe in allRecipes"
            :key="recipe.pillName"
            class="flex items-center gap-2 px-3 py-2 cursor-pointer text-sm"
            :style="{ opacity: recipe.unlocked ? 1 : 0.4, borderBottom: '1px solid var(--color-depth-900)' }"
            @click="recipe.unlocked && selectPill(recipe.pillName)"
          >
            <div class="w-5 h-5 rounded overflow-hidden border border-white/[0.10] flex items-center justify-center bg-white/[0.02] shrink-0 relative">
              <img src="/img/danyao.png" class="absolute inset-0 w-full h-full object-cover" alt="" />
            </div>
            <span :style="recipe.unlocked ? qualityTextStyle(recipe.quality, '#d1d5db') : { color: '#555' }">
              {{ recipe.pillName }}
            </span>
            <span class="text-xs ml-auto" style="color: #666">{{ formatRefineTime(getRefineTime(recipe)) }}</span>
            <span v-if="!recipe.unlocked" class="text-xs" style="color: #555">Lv.{{ getUnlockLevel(recipe.rarity) }}</span>
          </div>
        </div>
      </div>

      <!-- 配方详情 -->
      <div
        v-if="selectedRecipe"
        class="mt-3 p-3 rounded"
        style="background: var(--color-depth-900); border: 1px solid var(--color-depth-700)"
      >
        <div class="text-xs mb-2" style="color: #888">所需材料：</div>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
              <div class="w-5 h-5 rounded overflow-hidden border border-white/[0.10] flex items-center justify-center bg-white/[0.02] shrink-0 relative">
                <img :src="getEquipImage(selectedRecipe.herbName)" class="absolute inset-0 w-full h-full object-cover" alt="" />
              </div>
            <span :style="qualityTextStyle(getHerbQuality(selectedRecipe.herbName), '#d1d5db')">
              {{ selectedRecipe.herbName }}
            </span>
            <span style="color: #888">×{{ selectedRecipe.quantity }}</span>
          </div>
          <div class="flex items-center gap-1">
            <span style="color: #888">库存：</span>
            <span :style="{ color: hasEnoughMaterials ? '#6ee7b7' : '#f87171' }">
              {{ materialCount }}
            </span>
          </div>
        </div>
      </div>

      <!-- 操作按钮 -->
      <div class="w-full flex gap-2 mt-3">
        <button
          class="flex-1 py-2 rounded text-sm font-bold transition-all"
          :disabled="!hasEnoughMaterials || !hasEmptyFurnace"
          :style="{
            background: hasEnoughMaterials && hasEmptyFurnace ? '#6ee7b7' : '#1a1a2e',
            color: hasEnoughMaterials && hasEmptyFurnace ? '#000' : '#555',
            border: '1px solid ' + (hasEnoughMaterials && hasEmptyFurnace ? '#6ee7b7' : '#2a2a3e'),
          }"
          @click="handleStartRefine"
        >
          一键炼制
        </button>
        <button
          class="flex-1 py-2 rounded text-sm font-bold transition-all"
          :disabled="!hasRefiningFurnaces || strangeFireCount < 1"
          :style="{
            background: hasRefiningFurnaces && strangeFireCount >= 1 ? '#f97316' : '#1a1a2e',
            color: hasRefiningFurnaces && strangeFireCount >= 1 ? '#000' : '#555',
            border: '1px solid ' + (hasRefiningFurnaces && strangeFireCount >= 1 ? '#f97316' : '#2a2a3e'),
          }"
          @click="handleReleaseFire"
        >
          释放异火({{ strangeFireCount }})
        </button>
        <button
          class="flex-1 py-2 rounded text-sm font-bold transition-all"
          :disabled="!hasCompletedFurnaces"
          :style="{
            background: hasCompletedFurnaces ? '#facc15' : '#1a1a2e',
            color: hasCompletedFurnaces ? '#000' : '#555',
            border: '1px solid ' + (hasCompletedFurnaces ? '#facc15' : '#2a2a3e'),
          }"
          @click="collectAll"
        >
          一键收丹
        </button>
      </div>
    </div>

    <!-- 丹炉网格 -->
    <div class="card card-gold w-full p-3">
      <div class="flex items-center gap-2 mb-2">
        <span class="text-sm font-bold" style="color: #6ee7b7">丹炉 · {{ furnaceCount }}座</span>
        <span
          class="text-xs px-1.5 py-0.5 rounded"
          style="background: #1a1a2e; color: #888; border: 1px solid #2a2a3e"
        >
          空闲 {{ furnaces.filter(f => f.pillName === null).length }} 座
        </span>
      </div>
      <div class="grid grid-cols-4 gap-3">
        <div
          v-for="slot in sortedFurnaces"
          :key="slot.index"
          class="relative aspect-square rounded p-1 transition-all duration-200"
          :style="{
            border: '1px solid ' + (
              isFurnaceDone(slot) ? '#facc15' :
              slot.pillName ? '#2a2a3e' : '#1a1a2e'
            ),
            background: slot.pillName
              ? 'linear-gradient(rgba(15,15,26,0.55), rgba(15,15,26,0.55)), url(/img/danyao.png) center/cover no-repeat'
              : (isFurnaceDone(slot) ? '#1a1a0f' : '#0f0f1a'),
          }"
          :class="{ 'cursor-pointer hover:border-[#6ee7b7]': !slot.pillName }"
          @click="!slot.pillName ? openSingleRefine(slot.index) : undefined"
        >
          <!-- 空闲 -->
          <template v-if="!slot.pillName">
            <div class="w-full h-full flex flex-col items-center justify-center gap-1">
              <span class="text-xs" style="color: #555">空闲</span>
              <span class="text-xs" style="color: #444">#{{ slot.index + 1 }}</span>
            </div>
          </template>
          <!-- 炼制中 -->
          <template v-else-if="!isFurnaceDone(slot)">
            <span class="absolute top-0.5 left-0 right-0 text-center text-[10px] font-mono" style="color: #aaa">
              {{ formatSimpleTime(timeRemaining[slot.index] ?? getSlotRemaining(slot)) }}
            </span>
            <span class="absolute bottom-0.5 left-0 right-0 text-center text-[10px] font-bold truncate px-1 leading-tight"
                  :style="qualityTextStyle(getPillQuality(slot.pillName), '#d1d5db')">
              {{ slot.pillName }}
            </span>
          </template>
          <!-- 完成 -->
          <template v-else>
            <button class="absolute top-0.5 left-0.5 right-0.5 text-[10px] rounded py-0.5"
                    style="background: #facc15; color: #000"
                    @click.stop="collectSlot(slot.index)">
              收丹
            </button>
            <span class="absolute bottom-0.5 left-0 right-0 text-center text-[10px] font-bold truncate px-1 leading-tight"
                  :style="qualityTextStyle(getPillQuality(slot.pillName), '#d1d5db')">
              {{ slot.pillName }}
            </span>
          </template>
        </div>
      </div>
    </div>

    <!-- 单个炼制弹窗 -->
    <Teleport to="body">
      <div
        v-if="showSingleRefine"
        class="fixed inset-0 z-50 flex items-center justify-center"
        style="background: var(--bg-dark-overlay)"
        @click="showSingleRefine = false"
      >
        <div
          class="rounded-lg p-5 w-72 max-w-xs"
          style="background: #0f0f1a; border: 1px solid #2a2a3e"
          @click.stop
        >
          <div class="text-sm font-bold mb-3 text-center" style="color: #6ee7b7">
            选择丹药 - 丹炉 #{{ singleRefineIndex + 1 }}
          </div>
          <div class="flex flex-col gap-2 max-h-64 overflow-y-auto">
            <button
              v-for="recipe in allRecipes.filter(r => r.unlocked)"
              :key="recipe.pillName"
              class="w-full py-2 px-3 rounded text-sm text-left transition-all flex items-center gap-2"
              :style="{ background: '#1a1a2e', border: '1px solid #2a2a3e' }"
              @click="confirmSingleRefine(recipe.pillName)"
            >
              <div class="w-6 h-6 rounded overflow-hidden border border-white/[0.10] flex items-center justify-center bg-white/[0.02] shrink-0 relative">
                <img src="/img/danyao.png" class="absolute inset-0 w-full h-full object-cover" alt="" />
              </div>
              <span :style="qualityTextStyle(recipe.quality, '#d1d5db')">{{ recipe.pillName }}</span>
              <span class="text-xs ml-auto" style="color: #888">{{ formatRefineTime(getRefineTime(recipe)) }}</span>
            </button>
            <div v-if="allRecipes.filter(r => r.unlocked).length === 0" class="text-center text-xs py-4" style="color: #666">
              暂无已解锁的丹药
            </div>
          </div>
          <button
            class="w-full mt-3 py-2 rounded text-sm"
            style="background: #1a1a2e; color: #888; border: 1px solid #2a2a3e"
            @click="showSingleRefine = false"
          >
            取消
          </button>
        </div>
      </div>
    </Teleport>

    <!-- 收丹结果弹窗 -->
    <Teleport to="body">
      <div
        v-if="showCollectModal"
        class="fixed inset-0 z-50 flex items-center justify-center"
        style="background: var(--bg-dark-overlay)"
        @click="showCollectModal = false"
      >
        <div
          class="rounded-lg p-5 w-72 max-w-xs"
          style="background: #0f0f1a; border: 1px solid #2a2a3e"
          @click.stop
        >
          <div class="flex items-center gap-2 mb-4">
            <span class="text-lg" style="color: #facc15">✦</span>
            <span class="text-sm font-bold" style="color: #6ee7b7">收丹收获</span>
          </div>
          <div class="flex flex-col gap-3 max-h-48 overflow-y-auto">
            <div
              v-for="(item, idx) in collectResults"
              :key="item.pillName + '-' + idx"
              class="flex items-center justify-between py-2 px-3 rounded"
              style="background: #1a1a2e; border: 1px solid #2a2a3e"
            >
              <div class="flex items-center gap-2">
                <div class="w-6 h-6 rounded overflow-hidden border border-white/[0.10] flex items-center justify-center bg-white/[0.02] shrink-0 relative">
                  <img src="/img/danyao.png" class="absolute inset-0 w-full h-full object-cover" alt="" />
                </div>
                <span :style="qualityTextStyle(item.quality, '#888')">
                  {{ item.pillName }}
                </span>
              </div>
              <div class="flex items-center gap-1">
                <span class="text-sm" style="color: #facc15">×1</span>
              </div>
            </div>
            <div v-if="collectResults.length === 0" class="text-center text-xs py-4" style="color: #666">
              本次未收获到丹药
            </div>
          </div>
          <button
            class="w-full mt-4 py-2 rounded text-sm font-bold"
            style="background: #6ee7b7; color: #000"
            @click="showCollectModal = false"
          >
            确认
          </button>
        </div>
      </div>
    </Teleport>

    <!-- 购买丹炉确认弹窗 -->
    <ConfirmDialog
      :show="showFurnaceConfirm"
      title="确认购买丹炉"
      confirm-text="确认购买"
      :loading="furnaceConfirmLoading"
      @confirm="confirmBuyFurnace"
      @cancel="showFurnaceConfirm = false"
    >
      <template v-if="expandJadeCost">
        <p>确认消耗 <span style="color: #d4a574">{{ expandJadeCost }}仙玉</span> 购买第 <span style="color: #6ee7b7">{{ furnaceCount + 1 }}</span> 个炼丹炉？</p>
      </template>
      <template v-else>
        <p>确认消耗 <span style="color: #d4a574">{{ formatNumber(expandCost) }}灵石</span> + <span style="color: #d4a574">{{ expandCarbonCost }}灵铁</span> 购买第 <span style="color: #6ee7b7">{{ furnaceCount + 1 }}</span> 个炼丹炉？</p>
      </template>
    </ConfirmDialog>
  </div>
</template>
