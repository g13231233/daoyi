<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { getShopStatus, drawSkill, drawPill } from '../services/gameApi'
import { QUALITY_HEX, qualityTextStyle, qBorder } from '../utils/constants'

const characterStore = useCharacterStore()
const ui = useUiStore()
const shopStatus = ref<any>(null)
const loading = ref(false)
const char = computed(() => characterStore.character)
const showDrawResult = ref(false)
const drawResultItem = ref<any>(null)
const showTenResult = ref(false)
const tenResults = ref<any[]>([])

const activeTab = ref<'skill' | 'pill'>('skill')

onMounted(() => loadStatus())

async function loadStatus() {
  try { const r: any = await getShopStatus(); shopStatus.value = r.data } catch (e) { console.error(e) }
}

async function handleDrawSkill(paid: boolean = false) {
  if (paid && (char.value?.pillInventory?.['功法残卷'] || 0) < 1) {
    ui.showToast('缺少功法残卷', 'error')
    return
  }
  loading.value = true
  try {
    const r: any = await drawSkill(paid)
    drawResultItem.value = { type: 'skill', ...r.data }
    showDrawResult.value = true
    characterStore.fetchCharacter(); loadStatus()
  } catch (e: any) { ui.showToast(e?.message || '抽取失败', 'error') }
  finally { loading.value = false }
}

async function handleDrawPill(paid: boolean = false) {
  if (paid && (char.value?.pillInventory?.['天机密令'] || 0) < 1) {
    ui.showToast('缺少天机密令', 'error')
    return
  }
  loading.value = true
  try {
    const r: any = await drawPill(paid)
    drawResultItem.value = { type: 'pill', ...r.data }
    showDrawResult.value = true
    characterStore.fetchCharacter(); loadStatus()
  } catch (e: any) { ui.showToast(e?.message || '抽取失败', 'error') }
  finally { loading.value = false }
}

async function handleDrawPillTen() {
  const count = char.value?.pillInventory?.['天机密令'] || 0
  if (count < 10) {
    ui.showToast('缺少天机密令', 'error')
    return
  }
  loading.value = true
  const results: any[] = []
  for (let i = 0; i < 10; i++) {
    try {
      const r: any = await drawPill(true)
      results.push({ type: 'pill', ...r.data })
    } catch (e: any) {
      if (results.length > 0) break
      ui.showToast(e?.message || '抽取失败', 'error')
      loading.value = false
      return
    }
  }
  tenResults.value = results
  showTenResult.value = true
  characterStore.fetchCharacter(); loadStatus()
  loading.value = false
}

async function handleDrawSkillTen() {
  const count = char.value?.pillInventory?.['功法残卷'] || 0
  if (count < 10) {
    ui.showToast('缺少功法残卷', 'error')
    return
  }
  loading.value = true
  const results: any[] = []
  for (let i = 0; i < 10; i++) {
    try {
      const r: any = await drawSkill(true)
      results.push({ type: 'skill', ...r.data })
    } catch (e: any) {
      if (results.length > 0) break
      ui.showToast(e?.message || '抽取失败', 'error')
      loading.value = false
      return
    }
  }
  tenResults.value = results
  showTenResult.value = true
  characterStore.fetchCharacter(); loadStatus()
  loading.value = false
}

// Pill quality lookup (API returns quality:null for pills)
const PILL_QUALITY_MAP: Record<string, string> = {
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
}

function getItemQuality(item: any): string {
  if (item.quality) return item.quality
  if (item.type === 'pill' && PILL_QUALITY_MAP[item.name]) return PILL_QUALITY_MAP[item.name]
  return ''
}

const RULES = [
  '免费次数重置时间：每天早上 6 点',
  '使用功法残卷抽取获得高品质功法的概率更高',
  '天机密令可用于丹药抽取，每日可免费抽取一次',
]

// Prize pool modal
const showPool = ref(false)
const poolTab = ref<'skill' | 'pill'>('skill')
const showPillList = ref(false)
const showSkillList = ref(false)

const QUALITY_NAMES = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色']
const QUALITY_HEX_MAP: Record<string, string> = {
  '白色': '#d1d5db',
  '绿色': '#4ade80',
  '蓝色': '#60a5fa',
  '紫色': '#c084fc',
  '金色': '#facc15',
  '红色': '#f87171',
  '彩色': '',
}

const QUALITY_FRAME: Record<string, { border: string, bg: string }> = {
  '白色': { border: 'rgba(209,213,219,0.25)', bg: 'rgba(209,213,219,0.04)' },
  '绿色': { border: 'rgba(74,222,128,0.25)', bg: 'rgba(74,222,128,0.05)' },
  '蓝色': { border: 'rgba(96,165,250,0.25)', bg: 'rgba(96,165,250,0.05)' },
  '紫色': { border: 'rgba(192,132,252,0.25)', bg: 'rgba(192,132,252,0.05)' },
  '金色': { border: 'rgba(250,204,21,0.25)', bg: 'rgba(250,204,21,0.05)' },
  '红色': { border: 'rgba(248,113,113,0.25)', bg: 'rgba(248,113,113,0.05)' },
  '彩色': { border: 'rgba(244,114,182,0.25)', bg: 'linear-gradient(135deg, rgba(244,114,182,0.05), rgba(96,165,250,0.05), rgba(192,132,252,0.05))' },
}

function qualityFrameStyle(quality?: string): Record<string, string> {
  if (!quality) return { border: '1px solid rgba(110,231,183,0.2)', background: 'rgba(110,231,183,0.04)' }
  const c = QUALITY_FRAME[quality] || QUALITY_FRAME['白色']
  return { border: `1px solid ${c.border}`, background: c.bg }
}

const skillFreePool = [
  { quality: '白色', rate: 50 },
  { quality: '绿色', rate: 30 },
  { quality: '蓝色', rate: 14 },
  { quality: '紫色', rate: 6 },
]

const skillPaidPool = [
  { quality: '白色', rate: 3 },
  { quality: '绿色', rate: 32 },
  { quality: '蓝色', rate: 29 },
  { quality: '紫色', rate: 20 },
  { quality: '金色', rate: 12 },
  { quality: '红色', rate: 3 },
  { quality: '彩色', rate: 1 },
]

const pillFreeRate = [
  { quality: '白色', rate: 40 },
  { quality: '绿色', rate: 30 },
  { quality: '蓝色', rate: 18 },
  { quality: '紫色', rate: 12 },
]

const pillPaidRate = [
  { quality: '白色', rate: 3 },
  { quality: '绿色', rate: 32 },
  { quality: '蓝色', rate: 29 },
  { quality: '紫色', rate: 20 },
  { quality: '金色', rate: 12 },
  { quality: '红色', rate: 3 },
  { quality: '彩色', rate: 1 },
]

const pillPool = [
  { name: '疏经丹', desc: '增加20%修为获取速度，持续1小时（可叠加时长）', quality: '白色' },
  { name: '活血丹', desc: '战斗中每秒恢复1%最大气血，持续1小时（可叠加时长）', quality: '白色' },
  { name: '攻法丹', desc: '增加10%普攻伤害和技能伤害，持续1小时（可叠加时长）', quality: '绿色' },
  { name: '防法丹', desc: '受到的所有伤害减少10%，持续1小时（可叠加时长）', quality: '绿色' },
  { name: '金鼎丹', desc: '战斗中获得护盾，护盾值为最大气血的20%，持续1小时（可叠加时长）', quality: '绿色' },
  { name: '辟邪丹', desc: '开局损失30%当前气血，增加20%普攻伤害，持续1小时（可叠加时长）', quality: '蓝色' },
  { name: '体力丹', desc: '恢复10体力（每日限10颗）', quality: '蓝色' },
  { name: '龙涎丹', desc: '在血量掉到10%自动恢复30%最大气血，持续1小时（可叠加时长）', quality: '紫色' },
  { name: '突破丹', desc: '提高突破概率，每颗+5%成功率（在突破界面自动消耗）', quality: '紫色' },
  { name: '云虚丹', desc: '获得10000经验值', quality: '金色' },
  { name: '浩元丹', desc: '在血量掉到10%自动恢复100%最大气血，持续1小时（可叠加时长）', quality: '金色' },
  { name: '玄清丹', desc: '获得升至下一级所需的全部经验', quality: '红色' },
  { name: '涅槃丹', desc: '战斗中被击败时以50%气血复活一次（每场限一次），持续1小时（可叠加时长）', quality: '红色' },
  { name: '混元丹', desc: '永久提升10%最大气血', quality: '彩色' },
  { name: '鸿蒙丹', desc: '战斗中获得25%全属性加成，持续1小时（可叠加时长）', quality: '彩色' },
]

const skillList = [
  { name: '玄雷天诀', desc: '主动 · 雷劫攻击，对敌人造成多次伤害', quality: '白色' },
  { name: '焚焱天诀', desc: '主动 · 对全体目标造成伤害并点燃，彩色品质附加禁疗', quality: '白色' },
  { name: '玄冰天诀', desc: '主动 · 造成伤害并附加寒蚀，降低攻速和增加受伤', quality: '白色' },
  { name: '厚土天诀', desc: '主动 · 造成伤害并获得基于最大气血的护盾', quality: '白色' },
  { name: '金刚天诀', desc: '主动 · 无视部分防御造成伤害，低气血目标额外斩杀', quality: '白色' },
  { name: '青木天诀', desc: '主动 · 造成伤害并恢复气血，附加持续恢复', quality: '白色' },
  { name: '崔金断玉', desc: '被动 · 增加普攻伤害和技能伤害', quality: '白色' },
  { name: '玄甲真经', desc: '被动 · 降低受到的伤害', quality: '白色' },
  { name: '法天象地', desc: '被动 · 增加最大气血上限', quality: '白色' },
  { name: '五气朝元', desc: '被动 · 窃取伤害回复气血', quality: '白色' },
  { name: '金钟神笈', desc: '被动 · 受到伤害后获得护盾', quality: '白色' },
  { name: '回春要术', desc: '被动 · 每秒恢复最大气血百分比', quality: '白色' },
  { name: '万剑朝宗', desc: '被动 · 普攻概率触发飞剑伤害', quality: '白色' },
  { name: '太阴冥咒', desc: '被动 · 被攻击时概率召唤心魔反击', quality: '白色' },
  { name: '破甲秘术', desc: '被动 · 普攻穿透目标护盾', quality: '白色' },
  { name: '化血魔功', desc: '被动 · 消耗气血增加攻速', quality: '白色' },
  { name: '吸星大法', desc: '被动 · 击杀敌人获得额外经验', quality: '白色' },
  { name: '普渡众仙', desc: '被动 · 在线道友越多经验提升越多', quality: '白色' },
  { name: '仁心真经', desc: '被动 · 被攻击时治疗全体队友', quality: '白色' },
  { name: '五色神诀', desc: '被动 · 减少针对自身的生命偷取效果', quality: '白色' },
  { name: '御火秘典', desc: '被动 · 降低点燃伤害，被点燃时增加闪避', quality: '白色' },
]
</script>

<template>
  <div class="max-w-3xl mx-auto space-y-5 pb-6">
    <!-- Header -->
    <div class="flex items-center justify-between animate-fade-in">
      <div class="flex items-center gap-3">
        <h1 class="text-xl font-ink font-bold text-gold-400">宝 库</h1>
        <span class="text-xs text-depth-400">抽取功法与丹药</span>
      </div>
    </div>


<!-- Tab bar — 分类标签 -->
    <div class="flex border-b border-white/[0.06] animate-fade-in">
      <button class="relative px-6 py-3 text-sm font-medium tracking-wider transition-colors duration-200"
              :class="activeTab === 'skill' ? 'text-gold-400' : 'text-depth-400 hover:text-depth-200'"
              @click="activeTab = 'skill'">
        功法阁
        <span v-if="activeTab === 'skill'"
              class="absolute bottom-0 left-0 right-0 h-0.5"
              style="background: linear-gradient(90deg, rgba(212,165,116,0.4), rgba(212,165,116,0.1))"></span>
      </button>
      <button class="relative px-6 py-3 text-sm font-medium tracking-wider transition-colors duration-200"
              :class="activeTab === 'pill' ? 'text-jade-400' : 'text-depth-400 hover:text-depth-200'"
              @click="activeTab = 'pill'">
        丹药阁
        <span v-if="activeTab === 'pill'"
              class="absolute bottom-0 left-0 right-0 h-0.5"
              style="background: linear-gradient(90deg, rgba(110,231,183,0.4), rgba(110,231,183,0.1))"></span>
      </button>
    </div>

    <!-- ===== 功法阁 ===== -->
    <div v-if="activeTab === 'skill'" class="grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in">
      <!-- Left: Draw actions -->
      <div class="space-y-4">
        <!-- Free draw -->
        <div class="rounded-lg overflow-hidden border border-white/[0.06]"
             style="background: rgba(var(--color-overlay-rgb), 0.01)">
          <div class="p-5 text-center">
            <div class="w-12 h-12 rounded-lg mx-auto mb-3 flex items-center justify-center"
                 style="background: rgba(212,165,116,0.08); border: 1px solid rgba(212,165,116,0.12)">
              <svg class="w-6 h-6 text-gold-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="16" y1="13" x2="8" y2="13"/>
                <line x1="16" y1="17" x2="8" y2="17"/>
              </svg>
            </div>
            <h2 class="text-sm font-bold text-gold-400 tracking-wider mb-1">免费抽取</h2>
            <p class="text-[11px] text-depth-400 mb-4">每日一次，机缘天定</p>
            <button class="w-full py-2 text-xs font-medium rounded-lg transition-all duration-200 mb-2"
                    :disabled="!shopStatus?.skillFreeAvailable || loading"
                    :style="shopStatus?.skillFreeAvailable
                      ? { background: 'rgba(212,165,116,0.1)', border: '1px solid rgba(212,165,116,0.15)', color: '#d4a574' }
                      : { background: 'rgba(var(--color-overlay-rgb), 0.02)', border: '1px solid rgba(var(--color-overlay-rgb), 0.04)', color: '#555' }"
                    @mouseenter="(e)=>{if(shopStatus?.skillFreeAvailable)(e.target as HTMLElement).style.background='rgba(212,165,116,0.18)'}"
                    @mouseleave="(e)=>{if(shopStatus?.skillFreeAvailable)(e.target as HTMLElement).style.background='rgba(212,165,116,0.1)'}"
                    @click="handleDrawSkill(false)">{{ shopStatus?.skillFreeAvailable ? '免费抽取' : '今日免费已用完' }}</button>
          </div>
        </div>

        <!-- Paid draw -->
        <div class="rounded-lg overflow-hidden border border-white/[0.06]"
             style="background: rgba(var(--color-overlay-rgb), 0.01)">
          <div class="p-5 text-center">
            <div class="w-12 h-12 rounded-lg mx-auto mb-3 flex items-center justify-center"
                 style="background: rgba(212,165,116,0.08); border: 1px solid rgba(212,165,116,0.12)">
              <svg class="w-5 h-5 text-gold-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <circle cx="12" cy="12" r="10"/>
                <path d="M12 6v6l4 2"/>
              </svg>
            </div>
            <h2 class="text-sm font-bold text-gold-400 tracking-wider mb-1">残卷抽取</h2>
            <p class="text-[11px] text-depth-400 mb-4">消耗功法残卷，更易获得高阶功法</p>
            <div class="flex gap-2">
              <button class="flex-1 py-2 text-xs font-medium rounded-lg transition-all duration-200"
                      :disabled="loading"
                      style="background: rgba(var(--color-overlay-rgb), 0.03); border: var(--border-section-strong); color: #a8a5a0;"
                      @mouseenter="(e)=>(e.target as HTMLElement).style.background='rgba(var(--color-overlay-rgb), 0.06)'"
                      @mouseleave="(e)=>(e.target as HTMLElement).style.background='rgba(var(--color-overlay-rgb), 0.03)'"
                      @click="handleDrawSkill(true)">抽一次</button>
              <button class="flex-1 py-2 text-xs font-medium rounded-lg transition-all duration-200"
                      :disabled="loading"
                      style="background: rgba(212,165,116,0.08); border: 1px solid rgba(212,165,116,0.15); color: #d4a574;"
                      @mouseenter="(e)=>(e.target as HTMLElement).style.background='rgba(212,165,116,0.18)'"
                      @mouseleave="(e)=>(e.target as HTMLElement).style.background='rgba(212,165,116,0.08)'"
                      @click="handleDrawSkillTen">十连抽</button>
            </div>
            <div class="text-[10px] text-depth-400 mt-3">功法残卷：<span class="font-bold text-gold-400">{{ char?.pillInventory?.['功法残卷'] || 0 }}</span></div>
          </div>
        </div>
      </div>

      <!-- Right: Prize pool info -->
      <div class="rounded-lg overflow-hidden border border-white/[0.06]"
           style="background: rgba(var(--color-overlay-rgb), 0.01)">
        <div class="p-5">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-xs font-bold text-gold-400 tracking-wider">功法概率</h3>
            <button class="text-[10px] text-depth-500 hover:text-gold-400 transition-colors underline underline-offset-2 decoration-dotted decoration-white/[0.15]"
                    @click="showSkillList = true">功法列表</button>
          </div>

          <!-- Free pool -->
          <div class="mb-4">
            <div class="text-[10px] text-depth-400 font-medium tracking-wider mb-2">免费抽取</div>
            <div class="space-y-1.5">
              <div v-for="item in skillFreePool" :key="item.quality"
                   class="flex items-center gap-3 text-xs">
                <span class="w-12 shrink-0 font-medium"
                      :style="item.quality === '彩色' ? { background: 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)', '-webkit-background-clip': 'text', '-webkit-text-fill-color': 'transparent' } : { color: QUALITY_HEX_MAP[item.quality] }">
                  {{ item.quality }}
                </span>
                <div class="flex-1 h-2 rounded-full overflow-hidden" style="background: rgba(var(--color-overlay-rgb), 0.04)">
                  <div class="h-full rounded-full transition-all" :style="{ width: item.rate + '%', background: item.quality === '彩色' ? 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)' : (QUALITY_HEX_MAP[item.quality] + '66') }"></div>
                </div>
                <span class="w-10 text-right text-depth-400">{{ item.rate }}%</span>
              </div>
            </div>
          </div>

          <!-- Paid pool -->
          <div>
            <div class="text-[10px] text-depth-400 font-medium tracking-wider mb-2">残卷抽取</div>
            <div class="space-y-1.5">
              <div v-for="item in skillPaidPool" :key="item.quality"
                   class="flex items-center gap-3 text-xs">
                <span class="w-12 shrink-0 font-medium"
                      :style="item.quality === '彩色' ? { background: 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)', '-webkit-background-clip': 'text', '-webkit-text-fill-color': 'transparent' } : { color: QUALITY_HEX_MAP[item.quality] }">
                  {{ item.quality }}
                </span>
                <div class="flex-1 h-2 rounded-full overflow-hidden" style="background: rgba(var(--color-overlay-rgb), 0.04)">
                  <div class="h-full rounded-full transition-all" :style="{ width: item.rate + '%', background: item.quality === '彩色' ? 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)' : (QUALITY_HEX_MAP[item.quality] + '66') }"></div>
                </div>
                <span class="w-10 text-right text-depth-400">{{ item.rate }}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ===== 丹药阁 ===== -->
    <div v-if="activeTab === 'pill'" class="grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in">
      <!-- Left: Draw actions -->
      <div class="space-y-4">
        <!-- Free draw -->
        <div class="rounded-lg overflow-hidden border border-white/[0.06]"
             style="background: rgba(var(--color-overlay-rgb), 0.01)">
          <div class="p-5 text-center">
            <div class="w-12 h-12 rounded-lg mx-auto mb-3 flex items-center justify-center"
                 style="background: rgba(110,231,183,0.08); border: 1px solid rgba(110,231,183,0.12)">
              <svg class="w-6 h-6 text-jade-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <circle cx="12" cy="12" r="10"/>
                <path d="M12 6v6l4 2"/>
              </svg>
            </div>
            <h2 class="text-sm font-bold text-jade-400 tracking-wider mb-1">免费抽取</h2>
            <p class="text-[11px] text-depth-400 mb-4">每日一次，灵丹自生</p>
            <button class="w-full py-2 text-xs font-medium rounded-lg transition-all duration-200 mb-2"
                    :disabled="!shopStatus?.pillFreeAvailable || loading"
                    :style="shopStatus?.pillFreeAvailable
                      ? { background: 'rgba(110,231,183,0.1)', border: '1px solid rgba(110,231,183,0.15)', color: '#6ee7b7' }
                      : { background: 'rgba(var(--color-overlay-rgb), 0.02)', border: '1px solid rgba(var(--color-overlay-rgb), 0.04)', color: '#555' }"
                    @mouseenter="(e)=>{if(shopStatus?.pillFreeAvailable)(e.target as HTMLElement).style.background='rgba(110,231,183,0.18)'}"
                    @mouseleave="(e)=>{if(shopStatus?.pillFreeAvailable)(e.target as HTMLElement).style.background='rgba(110,231,183,0.1)'}"
                    @click="handleDrawPill(false)">{{ shopStatus?.pillFreeAvailable ? '免费抽取' : '今日免费已用完' }}</button>
          </div>
        </div>

        <!-- Paid draw -->
        <div class="rounded-lg overflow-hidden border border-white/[0.06]"
             style="background: rgba(var(--color-overlay-rgb), 0.01)">
          <div class="p-5 text-center">
            <div class="w-12 h-12 rounded-lg mx-auto mb-3 flex items-center justify-center"
                 style="background: rgba(110,231,183,0.08); border: 1px solid rgba(110,231,183,0.12)">
              <svg class="w-5 h-5 text-jade-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
              </svg>
            </div>
            <h2 class="text-sm font-bold text-jade-400 tracking-wider mb-1">密令抽取</h2>
            <p class="text-[11px] text-depth-400 mb-4">消耗天机密令，探取稀世灵丹</p>
            <div class="flex gap-2">
              <button class="flex-1 py-2 text-xs font-medium rounded-lg transition-all duration-200"
                      :disabled="loading"
                      style="background: rgba(var(--color-overlay-rgb), 0.03); border: var(--border-section-strong); color: #a8a5a0;"
                      @mouseenter="(e)=>(e.target as HTMLElement).style.background='rgba(var(--color-overlay-rgb), 0.06)'"
                      @mouseleave="(e)=>(e.target as HTMLElement).style.background='rgba(var(--color-overlay-rgb), 0.03)'"
                      @click="handleDrawPill(true)">抽一次</button>
              <button class="flex-1 py-2 text-xs font-medium rounded-lg transition-all duration-200"
                      :disabled="loading"
                      style="background: rgba(110,231,183,0.08); border: 1px solid rgba(110,231,183,0.15); color: #6ee7b7;"
                      @mouseenter="(e)=>(e.target as HTMLElement).style.background='rgba(110,231,183,0.18)'"
                      @mouseleave="(e)=>(e.target as HTMLElement).style.background='rgba(110,231,183,0.08)'"
                      @click="handleDrawPillTen">十连抽</button>
            </div>
            <div class="text-[10px] text-depth-400 mt-3">天机密令：<span class="font-bold text-jade-400">{{ char?.pillInventory?.['天机密令'] || 0 }}</span></div>
          </div>
        </div>
      </div>

      <!-- Right: Pill pool probability + list -->
      <div class="rounded-lg overflow-hidden border border-white/[0.06]"
           style="background: rgba(var(--color-overlay-rgb), 0.01)">
        <div class="p-5">
          <!-- Probability bars -->
          <div class="mb-4">
            <div class="flex items-center justify-between mb-3">
              <h3 class="text-xs font-bold text-jade-400 tracking-wider">丹药概率</h3>
              <button class="text-[10px] text-depth-500 hover:text-jade-400 transition-colors underline underline-offset-2 decoration-dotted decoration-white/[0.15]"
                      @click="showPillList = true">丹药列表</button>
            </div>
            <!-- Free -->
            <div class="mb-3">
              <div class="text-[10px] text-depth-400 font-medium tracking-wider mb-2">免费抽取</div>
              <div class="space-y-1.5">
                <div v-for="item in pillFreeRate" :key="item.quality"
                     class="flex items-center gap-3 text-xs">
                  <span class="w-12 shrink-0 font-medium" :style="{ color: QUALITY_HEX_MAP[item.quality] }">{{ item.quality }}</span>
                  <div class="flex-1 h-2 rounded-full overflow-hidden" style="background: rgba(var(--color-overlay-rgb), 0.04)">
                    <div class="h-full rounded-full transition-all" :style="{ width: item.rate + '%', background: QUALITY_HEX_MAP[item.quality] + '66' }"></div>
                  </div>
                  <span class="w-10 text-right text-depth-400">{{ item.rate }}%</span>
                </div>
              </div>
            </div>
            <!-- Paid -->
            <div>
              <div class="text-[10px] text-depth-400 font-medium tracking-wider mb-2">密令抽取</div>
              <div class="space-y-1.5">
                <div v-for="item in pillPaidRate" :key="item.quality"
                     class="flex items-center gap-3 text-xs">
                  <span class="w-12 shrink-0 font-medium"
                        :style="item.quality === '彩色' ? { background: 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)', '-webkit-background-clip': 'text', '-webkit-text-fill-color': 'transparent' } : { color: QUALITY_HEX_MAP[item.quality] }">
                    {{ item.quality }}
                  </span>
                  <div class="flex-1 h-2 rounded-full overflow-hidden" style="background: rgba(var(--color-overlay-rgb), 0.04)">
                    <div class="h-full rounded-full transition-all" :style="{ width: item.rate + '%', background: item.quality === '彩色' ? 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)' : (QUALITY_HEX_MAP[item.quality] + '66') }"></div>
                  </div>
                  <span class="w-10 text-right text-depth-400">{{ item.rate }}%</span>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>

    <!-- Draw result modal -->
    <Teleport to="body">
      <div v-if="showDrawResult && drawResultItem" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)"
           @click.self="showDrawResult = false">
        <div class="w-72 animate-fade-in overflow-hidden text-center"
             :style="drawResultItem.quality ? qualityFrameStyle(drawResultItem.quality) : { border: '1px solid rgba(110,231,183,0.2)', background: 'rgba(110,231,183,0.04)' }">
          <div class="pt-8 pb-1">
            <span class="text-xs tracking-[0.3em] text-gold-400/70 font-ink">～ 获 得 ～</span>
          </div>
          <div class="py-4 px-6">
            <div class="text-xl font-bold font-ink tracking-wider"
                 :style="drawResultItem.quality ? qualityTextStyle(drawResultItem.quality) : { color: '#4ade80' }">
              {{ drawResultItem.name }}
            </div>
          </div>
          <div class="pb-4">
            <span class="inline-block text-[10px] tracking-wider px-3 py-1"
                  :style="{
                    border: drawResultItem.quality
                      ? '1px solid ' + (QUALITY_FRAME[drawResultItem.quality]?.border || 'rgba(var(--color-overlay-rgb), 0.15)')
                      : '1px solid rgba(110,231,183,0.2)',
                    color: drawResultItem.quality ? QUALITY_HEX_MAP[drawResultItem.quality] || '#4ade80' : '#4ade80',
                    background: drawResultItem.quality
                      ? (QUALITY_FRAME[drawResultItem.quality]?.bg || 'rgba(var(--color-overlay-rgb), 0.03)')
                      : 'rgba(110,231,183,0.04)',
                  }">
              {{ drawResultItem.quality || '' }}{{ drawResultItem.quality ? ' · ' : '' }}{{ drawResultItem.type === 'pill' ? '丹药' : '功法' }}
            </span>
          </div>
          <div class="flex items-center gap-3 px-8 pb-4">
            <span class="flex-1 h-px" style="background: linear-gradient(90deg, transparent, rgba(212,165,116,0.2), transparent)"></span>
            <span class="text-gold-400/30 text-[8px]">◆</span>
            <span class="flex-1 h-px" style="background: linear-gradient(90deg, transparent, rgba(212,165,116,0.2), transparent)"></span>
          </div>
          <div class="pb-8">
            <button class="text-xs tracking-widest px-8 py-2 transition-all duration-200"
                    style="border: 1px solid rgba(212,165,116,0.2); color: #d4a574; background: rgba(212,165,116,0.06);"
                    @mouseenter="(e)=>(e.target as HTMLElement).style.background='rgba(212,165,116,0.14)'"
                    @mouseleave="(e)=>(e.target as HTMLElement).style.background='rgba(212,165,116,0.06)'"
                    @click="showDrawResult = false">确 认</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Ten-draw result modal -->
    <Teleport to="body">
      <div v-if="showTenResult && tenResults.length" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)"
           @click.self="showTenResult = false">
        <div class="w-full max-w-md animate-fade-in overflow-hidden rounded-lg border border-white/[0.08] p-5"
             style="background: var(--bg-modal-content)">
          <!-- Header -->
          <div class="flex items-center justify-between mb-4">
            <span class="text-xs tracking-[0.3em] text-gold-400/70 font-ink">～ 十 连 抽 结 果 ～</span>
            <button class="w-5 h-5 flex items-center justify-center text-depth-400 hover:text-depth-200 transition-colors text-xs" @click="showTenResult = false">✕</button>
          </div>
          <!-- Quality summary -->
          <div class="flex items-center gap-3 mb-4 px-2">
            <span class="text-[10px] text-depth-400">共 {{ tenResults.length }} {{ tenResults[0]?.type === 'pill' ? '枚' : '部' }}</span>
            <span v-for="q in ['白色','绿色','蓝色','紫色','金色','红色','彩色'].filter(q => tenResults.filter(r => getItemQuality(r) === q).length > 0)" :key="q"
                  class="text-[10px]"
                  :style="q === '彩色' ? { background: 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)', '-webkit-background-clip': 'text', '-webkit-text-fill-color': 'transparent' } : { color: QUALITY_HEX_MAP[q] }">
              {{ q }}×{{ tenResults.filter(r => getItemQuality(r) === q).length }}
            </span>
          </div>
          <!-- Grid -->
          <div class="grid grid-cols-5 gap-2 max-h-72 overflow-y-auto scroll-container pr-1">
            <div v-for="(item, idx) in tenResults" :key="idx"
                 class="aspect-square rounded-lg flex flex-col items-center justify-center text-center p-0.5 overflow-hidden bg-cover bg-center relative cursor-default"
                 :style="getItemQuality(item)
                   ? { ...qBorder(getItemQuality(item)), backgroundImage: 'url(' + (item.type === 'skill' ? '/img/gongfa.png' : '/img/danyao.png') + ')', backgroundSize: 'cover', backgroundPosition: 'center' }
                   : { border: '1px solid rgba(110,231,183,0.2)', background: 'rgba(110,231,183,0.04)' }">
              <span class="text-[8px] leading-tight font-medium line-clamp-2 px-0.5 mt-auto mb-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
                    :style="getItemQuality(item) ? qualityTextStyle(getItemQuality(item)) : { color: '#4ade80' }">
                {{ item.name }}
              </span>
            </div>
          </div>
          <!-- Confirm -->
          <div class="mt-4 text-center">
            <button class="text-xs tracking-widest px-8 py-2 transition-all duration-200"
                    style="border: 1px solid rgba(212,165,116,0.2); color: #d4a574; background: rgba(212,165,116,0.06);"
                    @mouseenter="(e)=>(e.target as HTMLElement).style.background='rgba(212,165,116,0.14)'"
                    @mouseleave="(e)=>(e.target as HTMLElement).style.background='rgba(212,165,116,0.06)'"
                    @click="showTenResult = false">确 认</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Skill list modal -->
    <Teleport to="body">
      <div v-if="showSkillList" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)"
           @click.self="showSkillList = false">
        <div class="w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
             style="background: var(--bg-modal-content)">
          <div class="flex items-center justify-between px-5 pt-5 pb-3">
            <h2 class="text-sm font-bold tracking-wider" style="color: #d4a574">功法列表</h2>
            <button class="w-5 h-5 flex items-center justify-center text-depth-400 hover:text-depth-200 transition-colors text-xs" @click="showSkillList = false">✕</button>
          </div>
          <div class="px-5 pb-5 max-h-96 overflow-y-auto scroll-container space-y-1.5">
            <div v-for="skill in skillList" :key="skill.name"
                 class="flex items-start gap-3 py-2.5 px-3 rounded-lg transition-colors"
                 style="background: rgba(var(--color-overlay-rgb), 0.01)">
              <div class="w-6 h-6 rounded-md mt-0.5 shrink-0 flex items-center justify-center"
                   style="background: rgba(209,213,219,0.08); border: 1px solid rgba(209,213,219,0.15)">
                <span class="text-[8px]" style="color: #d1d5db">功</span>
              </div>
              <div class="min-w-0">
                <div class="text-xs font-medium" style="color: #d1d5db">{{ skill.name }}</div>
                <div class="text-[10px] text-depth-400 mt-0.5 leading-relaxed">{{ skill.desc }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Pill list modal -->
    <Teleport to="body">
      <div v-if="showPillList" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)"
           @click.self="showPillList = false">
        <div class="w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
             style="background: var(--bg-modal-content)">
          <div class="flex items-center justify-between px-5 pt-5 pb-3">
            <h2 class="text-sm font-bold tracking-wider" style="color: #6ee7b7">丹药列表</h2>
            <button class="w-5 h-5 flex items-center justify-center text-depth-400 hover:text-depth-200 transition-colors text-xs" @click="showPillList = false">✕</button>
          </div>
          <div class="px-5 pb-5 max-h-96 overflow-y-auto scroll-container space-y-1.5">
            <div v-for="pill in pillPool" :key="pill.name"
                 class="flex items-start gap-3 py-2.5 px-3 rounded-lg transition-colors"
                 style="background: rgba(var(--color-overlay-rgb), 0.01)">
              <div class="w-6 h-6 rounded-md mt-0.5 shrink-0 flex items-center justify-center"
                   :style="pill.quality === '彩色'
                     ? { background: 'linear-gradient(135deg,rgba(244,114,182,0.15),rgba(96,165,250,0.15),rgba(192,132,252,0.15))', border: '1px solid rgba(244,114,182,0.3)' }
                     : { background: (QUALITY_HEX_MAP[pill.quality] || '#6ee7b7') + '12', border: '1px solid ' + (QUALITY_HEX_MAP[pill.quality] || '#6ee7b7') + '25' }">
                <span class="text-[8px]"
                      :style="pill.quality === '彩色' ? { color: '#f472b6' } : { color: QUALITY_HEX_MAP[pill.quality] || '#6ee7b7' }">丹</span>
              </div>
              <div class="min-w-0">
                <div class="text-xs font-medium"
                     :style="pill.quality === '彩色'
                       ? { background: 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)', '-webkit-background-clip': 'text', '-webkit-text-fill-color': 'transparent' }
                       : { color: QUALITY_HEX_MAP[pill.quality] || '#d4d2ce' }">
                  {{ pill.name }}
                </div>
                <div class="text-[10px] text-depth-400 mt-0.5 leading-relaxed">{{ pill.desc }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Prize pool modal (kept for backward compat) -->
    <Teleport to="body">
      <div v-if="showPool" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)"
           @click.self="showPool = false">
        <div class="w-full max-w-md animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
             style="background: var(--bg-modal-content)">
          <div class="flex items-center justify-between px-5 pt-5 pb-3">
            <h2 class="text-sm font-bold tracking-wider" style="color: #d4a574">奖 池</h2>
            <button class="w-5 h-5 flex items-center justify-center text-depth-400 hover:text-depth-200 transition-colors text-xs" @click="showPool = false">✕</button>
          </div>
          <div class="flex gap-0 px-5 border-b border-white/[0.06]">
            <button class="text-[11px] pb-2.5 mr-5 font-medium transition-colors relative"
                    :class="poolTab === 'skill' ? 'text-depth-100' : 'text-depth-400 hover:text-depth-200'"
                    @click="poolTab = 'skill'">
              功法
              <span v-if="poolTab === 'skill'" class="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style="background: #d4a574"></span>
            </button>
            <button class="text-[11px] pb-2.5 font-medium transition-colors relative"
                    :class="poolTab === 'pill' ? 'text-depth-100' : 'text-depth-400 hover:text-depth-200'"
                    @click="poolTab = 'pill'">
              丹药
              <span v-if="poolTab === 'pill'" class="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style="background: #6ee7b7"></span>
            </button>
          </div>
          <div v-if="poolTab === 'skill'" class="p-5 max-h-80 overflow-y-auto scroll-container space-y-4">
            <div>
              <div class="text-[10px] text-depth-400 font-medium tracking-wider mb-2">免费抽取</div>
              <div class="space-y-1.5">
                <div v-for="item in skillFreePool" :key="item.quality"
                     class="flex items-center gap-3 text-xs">
                  <span class="w-12 shrink-0 font-medium"
                        :style="item.quality === '彩色' ? { background: 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)', '-webkit-background-clip': 'text', '-webkit-text-fill-color': 'transparent' } : { color: QUALITY_HEX_MAP[item.quality] }">
                    {{ item.quality }}
                  </span>
                  <div class="flex-1 h-2 rounded-full overflow-hidden" style="background: rgba(var(--color-overlay-rgb), 0.04)">
                    <div class="h-full rounded-full transition-all" :style="{ width: item.rate + '%', background: item.quality === '彩色' ? 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)' : (QUALITY_HEX_MAP[item.quality] + '66') }"></div>
                  </div>
                  <span class="w-10 text-right text-depth-400">{{ item.rate }}%</span>
                </div>
              </div>
            </div>
            <div>
              <div class="text-[10px] text-depth-400 font-medium tracking-wider mb-2">付费抽取</div>
              <div class="space-y-1.5">
                <div v-for="item in skillPaidPool" :key="item.quality"
                     class="flex items-center gap-3 text-xs">
                  <span class="w-12 shrink-0 font-medium"
                        :style="item.quality === '彩色' ? { background: 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)', '-webkit-background-clip': 'text', '-webkit-text-fill-color': 'transparent' } : { color: QUALITY_HEX_MAP[item.quality] }">
                    {{ item.quality }}
                  </span>
                  <div class="flex-1 h-2 rounded-full overflow-hidden" style="background: rgba(var(--color-overlay-rgb), 0.04)">
                    <div class="h-full rounded-full transition-all" :style="{ width: item.rate + '%', background: item.quality === '彩色' ? 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)' : (QUALITY_HEX_MAP[item.quality] + '66') }"></div>
                  </div>
                  <span class="w-10 text-right text-depth-400">{{ item.rate }}%</span>
                </div>
              </div>
            </div>
          </div>
          <div v-if="poolTab === 'pill'" class="p-5 max-h-80 overflow-y-auto scroll-container space-y-4">
            <div>
              <div class="text-[10px] text-depth-400 font-medium tracking-wider mb-2">免费抽取</div>
              <div class="space-y-1.5">
                <div v-for="item in pillFreeRate" :key="item.quality"
                     class="flex items-center gap-3 text-xs">
                  <span class="w-12 shrink-0 font-medium" :style="{ color: QUALITY_HEX_MAP[item.quality] }">{{ item.quality }}</span>
                  <div class="flex-1 h-2 rounded-full overflow-hidden" style="background: rgba(var(--color-overlay-rgb), 0.04)">
                    <div class="h-full rounded-full transition-all" :style="{ width: item.rate + '%', background: QUALITY_HEX_MAP[item.quality] + '66' }"></div>
                  </div>
                  <span class="w-10 text-right text-depth-400">{{ item.rate }}%</span>
                </div>
              </div>
            </div>
            <div>
              <div class="text-[10px] text-depth-400 font-medium tracking-wider mb-2">密令抽取</div>
              <div class="space-y-1.5">
                <div v-for="item in pillPaidRate" :key="item.quality"
                     class="flex items-center gap-3 text-xs">
                  <span class="w-12 shrink-0 font-medium"
                        :style="item.quality === '彩色' ? { background: 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)', '-webkit-background-clip': 'text', '-webkit-text-fill-color': 'transparent' } : { color: QUALITY_HEX_MAP[item.quality] }">
                    {{ item.quality }}
                  </span>
                  <div class="flex-1 h-2 rounded-full overflow-hidden" style="background: rgba(var(--color-overlay-rgb), 0.04)">
                    <div class="h-full rounded-full transition-all" :style="{ width: item.rate + '%', background: item.quality === '彩色' ? 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)' : (QUALITY_HEX_MAP[item.quality] + '66') }"></div>
                  </div>
                  <span class="w-10 text-right text-depth-400">{{ item.rate }}%</span>
                </div>
              </div>
            </div>
            <div>
              <div class="text-[10px] text-depth-400 font-medium tracking-wider mb-2">丹药列表</div>
              <div class="space-y-1.5">
                <div v-for="pill in pillPool" :key="pill.name"
                     class="flex items-start gap-3 py-2 px-3 rounded-lg" style="background: rgba(var(--color-overlay-rgb), 0.01)">
                  <div class="w-5 h-5 rounded mt-0.5 shrink-0 flex items-center justify-center"
                       :style="pill.quality === '彩色'
                         ? { background: 'linear-gradient(135deg,rgba(244,114,182,0.15),rgba(96,165,250,0.15),rgba(192,132,252,0.15))', border: '1px solid rgba(244,114,182,0.3)' }
                         : { background: (QUALITY_HEX_MAP[pill.quality] || '#6ee7b7') + '12', border: '1px solid ' + (QUALITY_HEX_MAP[pill.quality] || '#6ee7b7') + '25' }">
                    <span class="text-[7px]"
                          :style="pill.quality === '彩色' ? { color: '#f472b6' } : { color: QUALITY_HEX_MAP[pill.quality] || '#6ee7b7' }">丹</span>
                  </div>
                  <div class="min-w-0">
                    <div class="text-xs font-medium truncate"
                         :style="pill.quality === '彩色'
                           ? { background: 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)', '-webkit-background-clip': 'text', '-webkit-text-fill-color': 'transparent' }
                           : { color: QUALITY_HEX_MAP[pill.quality] || '#d4d2ce' }">
                      {{ pill.name }}
                    </div>
                    <div class="text-[10px] text-depth-400 mt-0.5">{{ pill.desc }}</div>
                  </div>
                </div>
              </div>
            </div>
            <div class="text-[9px] text-depth-500 text-center">丹药抽取免费与密令共享同一奖池</div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
