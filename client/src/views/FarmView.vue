<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { getFarmInfo, plantHerbs, harvestHerbs, expandFarm, irrigateFarm } from '../services/gameApi'
import { formatNumber } from '../utils/format'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import {
  FARM_HERBS,
  FARM_HERB_QUALITIES,
  FARM_RARITY_QUALITIES,
  FARM_RARITY_UNLOCK_LEVELS,
  qualityTextStyle,
  getEquipImage,
} from '../utils/constants'

const characterStore = useCharacterStore()
const ui = useUiStore()

// 灵田状态
const farmLevel = ref(1)
const farmExp = ref(0)
const nextLevelExp = ref(50)
const plotCount = ref(1)
const plots = ref<{ index: number; herbId: string | null; plantedAt: string | null }[]>([])
const availableHerbIds = ref<string[]>([])
const canExpand = ref(false)
const expandCost = ref(500)
const expandCarbonCost = ref(10)
const expandJadeCost = ref(0)
const showExpandConfirm = ref(false)
const expandConfirmLoading = ref(false)
const spiritStones = ref(0)
const carbon = ref(0)

// 选择模式
const selectMode = ref(false)
const selectedHerbIds = ref<Set<string>>(new Set())

// 单个种植弹窗
const showSinglePlant = ref(false)
const singlePlantIndex = ref(-1)

// 一键收获弹窗
const showHarvestModal = ref(false)
const harvestResults = ref<{ herbName: string; count: number }[]>([])

// 轮询
let pollInterval: any = null
let tickInterval: any = null

// 计算剩余时间
const timeRemaining = ref<Record<number, number>>({})

// 计算已解锁的稀有度
const unlockedRarities = computed(() => {
  const rarities: number[] = []
  for (const unlock of FARM_RARITY_UNLOCK_LEVELS) {
    if (farmLevel.value >= unlock.level) {
      rarities.push(unlock.rarity)
    }
  }
  return rarities
})

// 所有草药（含锁定）
const allHerbs = computed(() => {
  return FARM_HERBS.map(h => ({
    ...h,
    unlocked: unlockedRarities.value.includes(h.rarity),
    quality: FARM_RARITY_QUALITIES[h.rarity] || '白色',
  }))
})

// 经验百分比
const expPct = computed(() => {
  if (nextLevelExp.value <= 0) return 100
  return Math.min(100, (farmExp.value / nextLevelExp.value) * 100)
})

// 当前级别的下一个解锁等级和稀有度
const nextUnlock = computed(() => {
  for (const u of FARM_RARITY_UNLOCK_LEVELS) {
    if (farmLevel.value < u.level) return u
  }
  return null
})

// 格式化倒计时
function formatTime(seconds: number): string {
  if (seconds <= 0) return '已成熟'
  if (seconds < 60) return `${Math.ceil(seconds)}秒`
  const m = Math.floor(seconds / 60)
  const h = Math.floor(m / 60)
  const leftM = m % 60
  const s = Math.floor(seconds % 60)
  if (h > 0) return `${h}时${leftM}分`
  return `${m}分${s}秒`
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

// 格式化生长时间（展示用）
function formatGrowthTime(seconds: number): string {
  const hours = seconds / 3600
  if (hours === Math.floor(hours)) return `${hours}小时`
  return `${hours.toFixed(1)}小时`
}

// 获取草药显示数据
function getHerbInfo(herbId: string) {
  return FARM_HERBS.find(h => h.id === herbId)
}

function getHerbQuality(herbName: string): string {
  return FARM_HERB_QUALITIES[herbName] || '白色'
}

// 判断地块是否成熟
function isPlotMature(plot: { herbId: string | null; plantedAt: string | null }): boolean {
  if (!plot.herbId || !plot.plantedAt) return false
  const herb = getHerbInfo(plot.herbId)
  if (!herb) return false
  const elapsed = (Date.now() - new Date(plot.plantedAt).getTime()) / 1000
  return elapsed >= herb.growthTime
}

// 判断地块是否种植中
function isPlotGrowing(plot: { herbId: string | null; plantedAt: string | null }): boolean {
  return plot.herbId !== null && plot.plantedAt !== null && !isPlotMature(plot)
}

// 获取地块剩余时间
function getPlotRemaining(plot: { herbId: string | null; plantedAt: string | null }): number {
  if (!plot.herbId || !plot.plantedAt) return 0
  const herb = getHerbInfo(plot.herbId)
  if (!herb) return 0
  const elapsed = (Date.now() - new Date(plot.plantedAt).getTime()) / 1000
  return Math.max(0, herb.growthTime - elapsed)
}

// 获取排序后的地块（按索引）
const sortedPlots = computed(() => {
  return [...plots.value].sort((a, b) => a.index - b.index)
})

// 获取空闲地块数
const emptyPlotCount = computed(() => {
  return plots.value.filter(p => p.herbId === null).length
})

// 是否有成熟地块
const hasMaturePlots = computed(() => {
  return plots.value.some(p => isPlotMature(p))
})

// 是否有种植中的地块
const hasGrowingPlots = computed(() => {
  return plots.value.some(p => isPlotGrowing(p))
})

// 灵泉数量
const springCount = computed(() => {
  return characterStore.character?.pillInventory?.['灵泉'] || 0
})

// 是否有选中草药
const hasSelectedHerbs = computed(() => {
  return selectedHerbIds.value.size > 0
})

// 是否有空闲地块
const hasEmptyPlots = computed(() => {
  return plots.value.some(p => p.herbId === null)
})

// 获取灵田信息
async function fetchFarmInfo() {
  try {
    const res = await getFarmInfo()
    const data = res.data
    farmLevel.value = data.level
    farmExp.value = data.exp
    nextLevelExp.value = data.nextLevelExp
    plotCount.value = data.plotCount
    plots.value = data.plots
    availableHerbIds.value = data.availableHerbs.map((h: any) => h.id)
    canExpand.value = data.canExpand
    expandCost.value = data.expandCost
    expandCarbonCost.value = data.expandCarbonCost || 0
    expandJadeCost.value = data.expandJadeCost || 0
    spiritStones.value = characterStore.character?.spiritStones || 0
    carbon.value = characterStore.character?.carbon || 0
  } catch (e: any) {
    ui.showToast(e.message || '获取灵田信息失败')
  }
}

// 获取草药解锁等级
function getUnlockLevel(rarity: number): number {
  const unlock = FARM_RARITY_UNLOCK_LEVELS.find(u => u.rarity === rarity)
  return unlock?.level ?? 1
}

// 一键选草 - 切换选择模式
function toggleSelectMode() {
  selectMode.value = !selectMode.value
  if (!selectMode.value) selectedHerbIds.value.clear()
}

// 移除已选草药
function removeHerbSelection(herbId: string) {
  const newSet = new Set(selectedHerbIds.value)
  newSet.delete(herbId)
  selectedHerbIds.value = newSet
}

// 切换草药选择
function toggleHerbSelection(herbId: string) {
  const herb = allHerbs.value.find(h => h.id === herbId)
  if (!herb || !herb.unlocked) return
  const newSet = new Set(selectedHerbIds.value)
  if (newSet.has(herbId)) newSet.delete(herbId)
  else newSet.add(herbId)
  selectedHerbIds.value = newSet
}

// 一键种植
async function plantSelected() {
  if (!hasSelectedHerbs.value || !hasEmptyPlots.value) {
    ui.showToast('请先选择草药或确认有空闲地块')
    return
  }
  const herbArray = Array.from(selectedHerbIds.value)
  const emptyPlots = sortedPlots.value.filter(p => p.herbId === null)
  const plantings: { plotIndex: number; herbId: string }[] = []
  for (let i = 0; i < emptyPlots.length; i++) {
    plantings.push({ plotIndex: emptyPlots[i].index, herbId: herbArray[i % herbArray.length] })
  }
  try {
    const res = await plantHerbs(plantings)
    plots.value = res.data.plots
    selectMode.value = false
    selectedHerbIds.value.clear()
    ui.showToast(`已种植 ${plantings.length} 块地`)
  } catch (e: any) {
    ui.showToast(e.message || '种植失败')
  }
}

// 手动单种 - 打开选择弹窗
function openSinglePlant(plotIndex: number) {
  singlePlantIndex.value = plotIndex
  showSinglePlant.value = true
}

// 手动单种 - 确认
async function confirmSinglePlant(herbId: string) {
  try {
    const res = await plantHerbs([{ plotIndex: singlePlantIndex.value, herbId }])
    plots.value = res.data.plots
    showSinglePlant.value = false
    ui.showToast('种植成功')
  } catch (e: any) {
    ui.showToast(e.message || '种植失败')
  }
}

// 单独收获一个地块
async function harvestPlot(plotIndex: number) {
  try {
    const res = await harvestHerbs([plotIndex])
    const data = res.data
    plots.value = data.plots
    farmExp.value = data.farmExp
    farmLevel.value = data.newLevel || farmLevel.value
    nextLevelExp.value = data.nextLevelExp
    if (data.leveledUp) {
      ui.showToast(`灵田升级！当前等级 ${data.newLevel}`)
    }
    if (data.harvests?.length) {
      const msg = data.harvests.map((h: any) => `${h.herbName}×${h.count}`).join('、')
      ui.showToast(`收获 ${msg}`)
    }
  } catch (e: any) {
    ui.showToast(e.message || '收获失败')
  }
}

// 一键收获所有
async function harvestAll() {
  try {
    const res = await harvestHerbs([])
    const data = res.data
    plots.value = data.plots
    farmExp.value = data.farmExp
    farmLevel.value = data.newLevel || farmLevel.value
    nextLevelExp.value = data.nextLevelExp
    if (data.leveledUp) {
      ui.showToast(`灵田升级！当前等级 ${data.newLevel}`)
    }
    harvestResults.value = data.harvests || []
    showHarvestModal.value = true
  } catch (e: any) {
    ui.showToast(e.message || '收获失败')
  }
}

// 浇灌灵泉
async function handleIrrigate() {
  try {
    const res = await irrigateFarm()
    plots.value = res.data.plots
    await characterStore.fetchCharacter()
    ui.showToast('浇灌灵泉成功，草药生长时间缩减10分钟')
  } catch (e: any) {
    ui.showToast(e.message || '浇灌失败')
  }
}

// 扩地
function handleExpand() {
  showExpandConfirm.value = true
}
async function confirmExpand() {
  expandConfirmLoading.value = true
  try {
    const res = await expandFarm()
    const data = res.data
    showExpandConfirm.value = false
    plotCount.value = data.plotCount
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
    // 重建 plots 数组
    await fetchFarmInfo()
    ui.showToast(`扩地成功！当前 ${data.plotCount} 块地`)
  } catch (e: any) {
    ui.showToast(e.message || '扩地失败')
  } finally {
    expandConfirmLoading.value = false
  }
}

// 每 1 秒更新倒计时
function updateTimers() {
  for (const plot of plots.value) {
    if (plot.herbId && plot.plantedAt) {
      const remaining = getPlotRemaining(plot)
      timeRemaining.value[plot.index] = remaining
    }
  }
}

// 每 10 秒轮询服务器
function startPolling() {
  pollInterval = setInterval(fetchFarmInfo, 10000)
}

onMounted(async () => {
  await characterStore.fetchCharacter()
  await fetchFarmInfo()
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
          <span class="text-lg font-bold" style="color: #6ee7b7">灵田</span>
          <span class="text-sm" style="color: #d4a574">Lv.{{ farmLevel }}</span>
        </div>
        <div class="flex items-center gap-3">
          <button
            v-if="canExpand"
            class="px-3 py-1 text-xs rounded"
            style="background: #1a1a2e; color: #d4a574; border: 1px solid #d4a574"
            @click="handleExpand"
          >
            扩地 <template v-if="expandJadeCost">({{ expandJadeCost }}仙玉)</template><template v-else>({{ formatNumber(expandCost) }}灵石 + {{ expandCarbonCost }}灵铁)</template>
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
        <span>{{ formatNumber(farmExp) }} / {{ formatNumber(nextLevelExp) }}</span>
        <span v-if="nextUnlock">
          第{{ nextUnlock.level }}级解锁{{ nextUnlock.name }}
        </span>
        <span v-else>已满级</span>
      </div>
    </div>

    <!-- 草药选择 -->
    <div class="card card-gold w-full p-3">
      <div class="flex items-center justify-between mb-2">
        <span class="text-sm font-bold" style="color: #6ee7b7">草药选择</span>
        <span v-if="selectedHerbIds.size > 0" class="text-xs" style="color: #d4a574">
          已选 {{ selectedHerbIds.size }} 种
        </span>
      </div>
      <!-- 下拉多选 -->
      <div class="relative">
        <button
          class="w-full flex items-center justify-between px-3 py-2 rounded text-sm"
          style="background: #1a1a2e; border: 1px solid #2a2a3e; color: #d1d5db"
          @click="selectMode = !selectMode"
        >
          <span v-if="selectedHerbIds.size === 0" style="color: #888">点击选择要种植的草药...</span>
          <span v-else style="color: #6ee7b7">已选 {{ selectedHerbIds.size }} 种草药</span>
          <span :style="{ transform: selectMode ? 'rotate(180deg)' : '', transition: 'transform 0.2s' }">▼</span>
        </button>
        <!-- 下拉选项 -->
        <div
          v-if="selectMode"
          class="absolute z-10 w-full mt-1 rounded max-h-48 overflow-y-auto"
          style="background: #1a1a2e; border: 1px solid #2a2a3e"
          @click.stop
        >
          <div class="fixed inset-0 z-[-1]" @click="selectMode = false" />
          <div
            v-for="herb in allHerbs"
            :key="herb.id"
            class="flex items-center gap-2 px-3 py-2 cursor-pointer text-sm"
            :style="{ opacity: herb.unlocked ? 1 : 0.4, borderBottom: '1px solid var(--color-depth-900)' }"
            @click="herb.unlocked && toggleHerbSelection(herb.id)"
          >
            <input
              type="checkbox"
              :checked="selectedHerbIds.has(herb.id)"
              :disabled="!herb.unlocked"
              class="w-3.5 h-3.5"
            />
            <div class="w-5 h-5 rounded overflow-hidden border border-white/[0.10] flex items-center justify-center bg-white/[0.02] shrink-0 relative">
              <img :src="getEquipImage(herb.name)" class="absolute inset-0 w-full h-full object-cover" alt="" />
            </div>
            <span :style="herb.unlocked ? qualityTextStyle(herb.quality, '#d1d5db') : { color: '#555' }">
              {{ herb.name }}
            </span>
            <span class="text-xs ml-auto" style="color: #666">{{ formatGrowthTime(herb.growthTime) }}</span>
            <span v-if="!herb.unlocked" class="text-xs" style="color: #555">🔒Lv{{ getUnlockLevel(herb.rarity) }}</span>
          </div>
        </div>
      </div>
      <!-- 已选标签 -->
      <div v-if="selectedHerbIds.size > 0" class="flex flex-wrap gap-1.5 mt-2">
        <span
          v-for="id in Array.from(selectedHerbIds)"
          :key="id"
          class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs"
          :style="{ background: 'var(--color-depth-900)', border: '1px solid var(--color-depth-700)' }"
        >
          <span :style="qualityTextStyle(allHerbs.find(h => h.id === id)?.quality || '白色', '#d1d5db')">
            {{ allHerbs.find(h => h.id === id)?.name }}
          </span>
          <span class="cursor-pointer" style="color: #888" @click="removeHerbSelection(id)">×</span>
        </span>
      </div>
    </div>

    <!-- 操作按钮 -->
    <div class="w-full flex gap-2">
      <button
        class="flex-1 py-2 rounded text-sm font-bold transition-all"
        :disabled="!hasSelectedHerbs || !hasEmptyPlots"
        :style="{
          background: hasSelectedHerbs && hasEmptyPlots ? '#6ee7b7' : '#1a1a2e',
          color: hasSelectedHerbs && hasEmptyPlots ? '#000' : '#555',
          border: '1px solid ' + (hasSelectedHerbs && hasEmptyPlots ? '#6ee7b7' : '#2a2a3e'),
        }"
        @click="plantSelected"
      >
        一键种植
      </button>
      <button
        class="flex-1 py-2 rounded text-sm font-bold transition-all"
        :disabled="!hasGrowingPlots || springCount < 1"
        :style="{
          background: hasGrowingPlots && springCount >= 1 ? '#d4a574' : '#1a1a2e',
          color: hasGrowingPlots && springCount >= 1 ? '#000' : '#555',
          border: '1px solid ' + (hasGrowingPlots && springCount >= 1 ? '#d4a574' : '#2a2a3e'),
        }"
        @click="handleIrrigate"
      >
        浇灌灵泉({{ springCount }})
      </button>
      <button
        class="flex-1 py-2 rounded text-sm font-bold transition-all"
        :disabled="!hasMaturePlots"
        :style="{
          background: hasMaturePlots ? '#facc15' : '#1a1a2e',
          color: hasMaturePlots ? '#000' : '#555',
          border: '1px solid ' + (hasMaturePlots ? '#facc15' : '#2a2a3e'),
        }"
        @click="harvestAll"
      >
        一键收获
      </button>
    </div>

    <!-- 地块网格 -->
    <div class="card card-gold w-full p-3">
      <div class="flex items-center gap-2 mb-2">
        <span class="text-sm font-bold" style="color: #6ee7b7">灵田 · {{ plots.length }}块地</span>
        <span
          class="text-xs px-1.5 py-0.5 rounded"
          style="background: #1a1a2e; color: #888; border: 1px solid #2a2a3e"
        >
          空闲 {{ emptyPlotCount }} 块
        </span>
      </div>
      <div class="grid grid-cols-4 gap-3">
        <div
          v-for="plot in sortedPlots"
          :key="plot.index"
          class="relative aspect-square rounded p-1 cursor-pointer transition-all duration-200"
          :style="{
            border: '1px solid ' + (
              isPlotMature(plot) ? '#facc15' :
              plot.herbId ? '#2a2a3e' : '#1a1a2e'
            ),
            background: plot.herbId
              ? 'linear-gradient(rgba(15,15,26,0.55), rgba(15,15,26,0.55)), url(' + getEquipImage(getHerbInfo(plot.herbId)?.name || '') + ') center/cover no-repeat'
              : (isPlotMature(plot) ? '#1a1a0f' : '#0f0f1a'),
          }"
          @click="!plot.herbId && !selectMode ? openSinglePlant(plot.index) : undefined"
        >
          <!-- 空闲 -->
          <template v-if="!plot.herbId">
            <div class="w-full h-full flex flex-col items-center justify-center gap-1">
              <span class="text-xs" style="color: #555">空闲</span>
              <span class="text-xs" style="color: #444">#{{ plot.index + 1 }}</span>
            </div>
          </template>
          <!-- 种植中 -->
          <template v-else-if="!isPlotMature(plot)">
            <span class="absolute top-0.5 left-0 right-0 text-center text-[10px] font-mono" style="color: #aaa">
              {{ formatSimpleTime(timeRemaining[plot.index] ?? getPlotRemaining(plot)) }}
            </span>
            <span class="absolute bottom-0.5 left-0 right-0 text-center text-[10px] font-bold truncate px-1 leading-tight"
                  :style="qualityTextStyle(getHerbQuality(getHerbInfo(plot.herbId)?.name || ''), '#d1d5db')">
              {{ getHerbInfo(plot.herbId)?.name }}
            </span>
          </template>
          <!-- 成熟 -->
          <template v-else>
            <button class="absolute top-0.5 left-0.5 right-0.5 text-[10px] rounded py-0.5"
                    style="background: #facc15; color: #000"
                    @click.stop="harvestPlot(plot.index)">
              收获
            </button>
            <span class="absolute bottom-0.5 left-0 right-0 text-center text-[10px] font-bold truncate px-1 leading-tight"
                  :style="qualityTextStyle(getHerbQuality(getHerbInfo(plot.herbId)?.name || ''), '#d1d5db')">
              {{ getHerbInfo(plot.herbId)?.name }}
            </span>
          </template>
        </div>
      </div>
    </div>
    <!-- 手动单种弹窗 -->
    <Teleport to="body">
      <div
        v-if="showSinglePlant"
        class="fixed inset-0 z-50 flex items-center justify-center"
        style="background: var(--bg-dark-overlay)"
        @click="showSinglePlant = false"
      >
      <div
        class="rounded-lg p-5 w-72 max-w-xs"
        style="background: #0f0f1a; border: 1px solid #2a2a3e"
        @click.stop
      >
        <div class="text-sm font-bold mb-3 text-center" style="color: #6ee7b7">
          选择草药 - 地块 #{{ singlePlantIndex + 1 }}
        </div>
        <div class="flex flex-col gap-2 max-h-64 overflow-y-auto">
          <button
            v-for="herb in allHerbs.filter(h => h.unlocked)"
            :key="herb.id"
            class="w-full py-2 px-3 rounded text-sm text-left transition-all flex items-center gap-2"
            :style="{ background: '#1a1a2e', border: '1px solid #2a2a3e' }"
            @click="confirmSinglePlant(herb.id)"
          >
            <div class="w-6 h-6 rounded overflow-hidden border border-white/[0.10] flex items-center justify-center bg-white/[0.02] shrink-0 relative">
              <img :src="getEquipImage(herb.name)" class="absolute inset-0 w-full h-full object-cover" alt="" />
            </div>
            <span :style="qualityTextStyle(herb.quality, '#d1d5db')">{{ herb.name }}</span>
            <span class="text-xs ml-2" style="color: #888">{{ formatGrowthTime(herb.growthTime) }}</span>
          </button>
          <div v-if="allHerbs.filter(h => h.unlocked).length === 0" class="text-center text-xs py-4" style="color: #666">
            暂无已解锁的草药
          </div>
        </div>
        <button
          class="w-full mt-3 py-2 rounded text-sm"
          style="background: #1a1a2e; color: #888; border: 1px solid #2a2a3e"
          @click="showSinglePlant = false"
        >
          取消
        </button>
      </div>
    </div>
  </Teleport>
  <!-- 一键收获结果弹窗 -->
  <Teleport to="body">
    <div
      v-if="showHarvestModal"
      class="fixed inset-0 z-50 flex items-center justify-center"
      style="background: var(--bg-dark-overlay)"
      @click="showHarvestModal = false"
    >
      <div
        class="rounded-lg p-5 w-72 max-w-xs"
        style="background: #0f0f1a; border: 1px solid #2a2a3e"
        @click.stop
      >
        <div class="flex items-center gap-2 mb-4">
          <span class="text-lg" style="color: #facc15">✦</span>
          <span class="text-sm font-bold" style="color: #6ee7b7">收获结果</span>
        </div>
        <div class="flex flex-col gap-3 max-h-48 overflow-y-auto">
          <div
            v-for="(item, idx) in harvestResults"
            :key="item.herbName + '-' + idx"
            class="flex items-center justify-between py-2 px-3 rounded"
            style="background: #1a1a2e; border: 1px solid #2a2a3e"
          >
            <div class="flex items-center gap-2">
              <div class="w-6 h-6 rounded overflow-hidden border border-white/[0.10] flex items-center justify-center bg-white/[0.02] shrink-0 relative">
                <img :src="getEquipImage(item.herbName)" class="absolute inset-0 w-full h-full object-cover" alt="" />
              </div>
              <span :style="qualityTextStyle(getHerbQuality(item.herbName), '#d1d5db')">
                {{ item.herbName }}
              </span>
            </div>
            <span class="text-sm" style="color: #facc15">×{{ item.count }}</span>
          </div>
          <div v-if="harvestResults.length === 0" class="text-center text-xs py-4" style="color: #666">
            本次未收获到草药
          </div>
        </div>
        <button
          class="w-full mt-4 py-2 rounded text-sm font-bold"
          style="background: #6ee7b7; color: #000"
          @click="showHarvestModal = false"
        >
          确认
        </button>
      </div>
    </div>
  </Teleport>

  <!-- 扩地确认弹窗 -->
  <ConfirmDialog
    :show="showExpandConfirm"
    title="确认扩地"
    confirm-text="确认扩地"
    :loading="expandConfirmLoading"
    @confirm="confirmExpand"
    @cancel="showExpandConfirm = false"
  >
    <template v-if="expandJadeCost">
      <p>确认消耗 <span style="color: #d4a574">{{ expandJadeCost }}仙玉</span> 将灵田扩展至 <span style="color: #6ee7b7">{{ plotCount + 1 }} 块地</span>？</p>
    </template>
    <template v-else>
      <p>确认消耗 <span style="color: #d4a574">{{ formatNumber(expandCost) }}灵石</span> + <span style="color: #d4a574">{{ expandCarbonCost }}灵铁</span> 将灵田扩展至 <span style="color: #6ee7b7">{{ plotCount + 1 }} 块地</span>？</p>
    </template>
  </ConfirmDialog>
</div>
</template>
