<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useUiStore } from '../stores/ui'
import { getTreasureCurrent, getTreasurePool, joinTreasure, getTreasureRecords } from '../services/gameApi'
import { QUALITY_HEX } from '../utils/constants'

const ui = useUiStore()
const currentItem = ref<any>(null); const loading = ref(false); const joined = ref(false); const joinInfo = ref<any>(null)
const countdown = ref(''); const endTime = ref(0); let countdownTimer: number | null = null
const pool = ref<any>(null); const showPool = ref(false); const poolTab = ref<'skill' | 'pill'>('skill')
const records = ref<any[]>([]); const showRecords = ref(false)

const QUALITY_PREFIXES = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色']

const QUALITY_CLASSES: Record<string, string> = {
  '白色': 'q-white',
  '绿色': 'q-green',
  '蓝色': 'q-blue',
  '紫色': 'q-purple',
  '金色': 'q-gold',
  '红色': 'q-red',
  '彩色': 'q-colorful',
}

function getPillBadgeStyle(quality?: string): Record<string, string> {
  if (quality === '彩色') {
    return {
      background: 'linear-gradient(135deg,rgba(244,114,182,0.15),rgba(96,165,250,0.15),rgba(192,132,252,0.15))',
      border: '1px solid rgba(244,114,182,0.3)',
    }
  }
  const color = QUALITY_HEX[quality || ''] || '#6ee7b7'
  return {
    background: color + '12',
    border: '1px solid ' + color + '25',
  }
}

function getPillNameStyle(quality?: string): Record<string, string> {
  if (quality === '彩色') {
    return {
      background: 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)',
      '-webkit-background-clip': 'text',
      '-webkit-text-fill-color': 'transparent',
    }
  }
  return { color: QUALITY_HEX[quality || ''] || '#d4d2ce' }
}

const displayName = computed(() => {
  const name = currentItem.value?.name || ''
  for (const prefix of QUALITY_PREFIXES) {
    if (name.startsWith(prefix)) return name.slice(prefix.length)
  }
  return name
})

const qualityClass = computed(() => QUALITY_CLASSES[currentItem.value?.quality || ''] || '')

onMounted(() => { loadCurrent(); loadPool() })

function updateCountdown() {
  const remaining = Math.max(0, endTime.value - Date.now())
  const totalSeconds = Math.floor(remaining / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  countdown.value = `${minutes}分${seconds.toString().padStart(2, '0')}秒`

  if (totalSeconds <= 0 && countdownTimer !== null) {
    clearInterval(countdownTimer)
    countdownTimer = null
    loadCurrent()
  }
}

function startCountdown(et: number) {
  endTime.value = et
  updateCountdown()
  if (countdownTimer !== null) clearInterval(countdownTimer)
  countdownTimer = window.setInterval(updateCountdown, 1000)
}

onUnmounted(() => {
  if (countdownTimer !== null) { clearInterval(countdownTimer); countdownTimer = null }
})

async function loadCurrent() {
  try {
    const r:any = await getTreasureCurrent()
    currentItem.value = r.data
    if (r.data?.endTime) startCountdown(r.data.endTime)
    // Sync joined state from server — survives page refresh
    if (r.data?.hasJoined) {
      joined.value = true
    }
  } catch(e) { console.error(e) }
}

async function loadPool() {
  try {
    const r: any = await getTreasurePool()
    pool.value = r.data
  } catch(e) { console.error(e) }
}

async function loadRecords() {
  try {
    const r: any = await getTreasureRecords()
    records.value = r.data
  } catch(e) { console.error(e) }
}

function formatRecordTime(iso: string) {
  const d = new Date(iso)
  return `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}`
}

async function handleJoin() {
  loading.value=true
  try {
    const r:any = await joinTreasure()
    joinInfo.value = r.data
    joined.value = true
    loadCurrent()
  }
  catch(e:any) { ui.showToast(e?.response?.data?.message||'参与失败','error') }
  finally { loading.value=false }
}
</script>

<template>
  <div class="max-w-2xl mx-auto space-y-6">
    <div class="flex items-center gap-3 animate-fade-in">
      <h1 class="text-xl font-ink font-bold text-gold-400">灵 宝 阁</h1>
      <span class="text-xs text-depth-400">夺天地造化</span>
    </div>

    <!-- Current treasure -->
    <div class="card card-gold p-8 md:p-10 text-center animate-fade-in relative overflow-hidden">
      <!-- Decorative elements -->
      <div class="absolute inset-0 pointer-events-none">
        <div class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 rounded-full border border-gold-400/5"></div>
      </div>

      <!-- Rules tooltip -->
      <div class="absolute top-4 right-4 z-20 group">
        <div class="w-5 h-5 rounded-full border border-depth-500 flex items-center justify-center cursor-help text-depth-400 hover:text-gold-400 hover:border-gold-400/50 transition-colors text-xs">?</div>
        <div class="absolute right-0 top-6 w-56 p-3 rounded-lg bg-depth-800 border border-depth-600 shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none">
          <div class="text-xs font-medium text-gold-400 mb-2 tracking-wider">灵 宝 阁 规 则</div>
          <ul class="text-xs text-depth-300 space-y-1.5 leading-relaxed">
            <li class="flex items-start gap-2"><span class="w-0.5 h-0.5 rounded-full bg-depth-500 mt-1.5 shrink-0"></span>每5分钟刷新一个宝物</li>
            <li class="flex items-start gap-2"><span class="w-0.5 h-0.5 rounded-full bg-depth-500 mt-1.5 shrink-0"></span>每次夺宝消耗 1 点体力</li>
            <li class="flex items-start gap-2"><span class="w-0.5 h-0.5 rounded-full bg-depth-500 mt-1.5 shrink-0"></span>每天最多参与 10 次</li>
            <li class="flex items-start gap-2"><span class="w-0.5 h-0.5 rounded-full bg-depth-500 mt-1.5 shrink-0"></span>所有参与者中奖概率均等</li>
          </ul>
        </div>
      </div>
      <div class="relative z-10">
        <h2 class="text-xs text-depth-400 tracking-[0.2em] mb-6 font-medium">当 前 宝 物</h2>

        <!-- Countdown -->
        <div v-if="currentItem && countdown" class="text-xs text-gold-400/70 tracking-wider mb-5 font-mono">
          <span class="inline-block w-2 h-2 rounded-full bg-gold-400/50 animate-pulse mr-2 align-middle"></span>
          距离刷新: {{ countdown }}
        </div>

        <div v-if="currentItem">
          <div class="w-20 h-20 rounded-lg bg-gradient-to-br from-gold-400/10 to-gold-400/5 border border-gold-400/15 flex items-center justify-center mx-auto mb-5">
            <svg class="w-10 h-10 text-gold-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="7" width="18" height="13" rx="2" ry="2" />
              <path d="M7 7V5a2 2 0 012-2h6a2 2 0 012 2v2" />
              <path d="M12 12v4" />
              <path d="M10 14h4" />
            </svg>
          </div>
          <div class="text-2xl font-ink font-bold mb-2 tracking-wider" :class="qualityClass || 'text-gold-400'">{{ displayName }}</div>
          <div class="text-xs text-depth-400 mb-6">
            {{ currentItem.type==='skill'?'功法':'丹药' }} · {{ currentItem.participants?.length||0 }} 人参与
          </div>

          <div v-if="!joined">
            <button class="btn-gold px-12 py-3 text-base tracking-wider" :disabled="loading || joined" @click="handleJoin">
              {{ loading ? '参与中...' : '参与夺宝' }}
            </button>
          </div>
          <div v-else>
            <button class="btn-gold px-12 py-3 text-base tracking-wider opacity-60 cursor-not-allowed" disabled>
              参与成功
            </button>
          </div>
          <div v-if="currentItem" class="mt-5 flex items-center justify-center gap-4">
            <button class="text-[10px] text-depth-500 hover:text-gold-400 transition-colors underline underline-offset-2 decoration-dotted decoration-white/[0.15]"
                    @click="showPool = true">宝物奖池</button>
            <span class="text-depth-600 text-[8px]">|</span>
            <button class="text-[10px] text-depth-500 hover:text-jade-400 transition-colors underline underline-offset-2 decoration-dotted decoration-white/[0.15]"
                    @click="loadRecords(); showRecords = true">抢夺记录</button>
          </div>
        </div>
        <div v-else class="py-8">
          <div class="text-4xl mb-4 opacity-20">💎</div>
          <div class="text-sm text-depth-400">暂无宝物，稍后再来...</div>
        </div>
      </div>
    </div>

    <!-- Treasure pool modal -->
    <Teleport to="body">
      <div v-if="showPool" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: rgba(5,5,8,0.88)"
           @click.self="showPool = false">
        <div class="w-full max-w-md animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
             style="background: linear-gradient(160deg, rgba(17,17,24,0.98) 0%, rgba(10,10,15,0.99) 100%)">
          <!-- Header -->
          <div class="flex items-center justify-between px-5 pt-5 pb-3">
            <h2 class="text-sm font-bold tracking-wider" style="color: #d4a574">宝 物 奖 池</h2>
            <button class="w-5 h-5 flex items-center justify-center text-depth-400 hover:text-depth-200 transition-colors text-xs" @click="showPool = false">✕</button>
          </div>

          <!-- Tabs -->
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

          <!-- Skill pool -->
          <div v-if="poolTab === 'skill'" class="p-5 max-h-80 overflow-y-auto scroll-container">
            <div class="flex flex-wrap gap-2" v-if="pool?.skills?.length">
              <div v-for="sk in pool.skills" :key="sk.name"
                class="px-2.5 py-1 rounded text-[11px] border transition-colors"
                :class="sk.type === '主动'
                  ? 'border-jade-400/20 text-jade-400/80'
                  : 'border-depth-600 text-depth-300'"
              >
                {{ sk.name }}
                <span class="ml-1 text-[9px] opacity-50">({{ sk.type }})</span>
              </div>
            </div>
            <div v-else class="text-xs text-depth-500 text-center py-4">暂无功法信息</div>
          </div>

          <!-- Pill pool -->
          <div v-if="poolTab === 'pill'" class="p-5 max-h-80 overflow-y-auto scroll-container">
            <div class="space-y-0.5" v-if="pool?.pills?.length">
              <div v-for="pl in pool.pills" :key="pl.name"
                class="flex items-start gap-3 py-2 px-3 rounded-lg" style="background: rgba(255,255,255,0.01)">
                <div class="w-6 h-6 rounded-md mt-0.5 shrink-0 flex items-center justify-center"
                     :style="getPillBadgeStyle(pl.quality)">
                  <span class="text-[8px]"
                        :style="pl.quality === '彩色' ? { color: '#f472b6' } : { color: QUALITY_HEX[pl.quality] || '#6ee7b7' }">丹</span>
                </div>
                <div>
                  <div class="text-xs font-medium"
                       :style="getPillNameStyle(pl.quality)">
                    {{ pl.name }}
                  </div>
                  <div class="text-[10px] text-depth-400 mt-0.5">{{ pl.description }}</div>
                </div>
              </div>
            </div>
            <div v-else class="text-xs text-depth-500 text-center py-4">暂无丹药信息</div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Snatch records modal -->
    <Teleport to="body">
      <div v-if="showRecords" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: rgba(5,5,8,0.88)"
           @click.self="showRecords = false">
        <div class="w-full max-w-md animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
             style="background: linear-gradient(160deg, rgba(17,17,24,0.98) 0%, rgba(10,10,15,0.99) 100%)">
          <!-- Header -->
          <div class="flex items-center justify-between px-5 pt-5 pb-3">
            <h2 class="text-sm font-bold tracking-wider" style="color: #d4a574">抢 夺 记 录</h2>
            <button class="w-5 h-5 flex items-center justify-center text-depth-400 hover:text-depth-200 transition-colors text-xs" @click="showRecords = false">✕</button>
          </div>

          <!-- Records list -->
          <div class="px-5 pb-5 max-h-80 overflow-y-auto scroll-container">
            <div v-if="records.length" class="space-y-1.5">
              <div v-for="(rec, idx) in records" :key="idx"
                class="group relative flex items-center gap-3 py-2.5 px-3 rounded-sm transition-all duration-200"
                :style="{
                  background: idx % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'rgba(255,255,255,0.005)',
                }">
                <!-- Left decorative border -->
                <div class="absolute left-0 top-1 bottom-1 w-px"
                  style="background: linear-gradient(to bottom, transparent, rgba(255,255,255,0.04), transparent);"></div>

                <!-- Rank / Icon -->
                <div class="relative shrink-0">
                  <div class="w-7 h-7 flex items-center justify-center text-[10px] font-bold tracking-wider rounded-sm border"
                    :class="{
                      'bg-gold-400/8 border-gold-400/15 text-gold-400': rec.itemType === 'skill',
                      'bg-jade-400/8 border-jade-400/15 text-jade-400': rec.itemType !== 'skill',
                    }">
                    {{ rec.itemType === 'skill' ? '功' : '丹' }}
                  </div>
                </div>

                <!-- Content -->
                <div class="min-w-0 flex-1">
                  <div class="flex items-baseline gap-1.5 flex-wrap">
                    <span class="text-xs font-medium text-depth-100 tracking-wide">{{ rec.winnerName }}</span>
                    <span class="text-[9px] text-depth-500">夺走了</span>
                    <span class="text-[11px] font-medium tracking-wide"
                      :class="rec.quality ? (QUALITY_CLASSES[rec.quality] || 'text-gold-400') : 'text-depth-300'">
                      {{ rec.quality ? rec.itemName.replace(rec.quality, '') : rec.itemName }}
                    </span>
                  </div>

                <!-- Time -->
                <div class="text-[9px] text-depth-500/60 shrink-0 self-center font-mono tracking-wider">{{ formatRecordTime(rec.time) }}</div>
                </div>
              </div>
            </div>
            <div v-else class="text-xs text-depth-500 text-center py-8">暂无抢夺记录</div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
