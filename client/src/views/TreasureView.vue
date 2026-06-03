<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useUiStore } from '../stores/ui'
import { getTreasureCurrent, getTreasurePool, joinTreasure, getTreasureRecords } from '../services/gameApi'
import { getSocket } from '../services/socket'
import { QUALITY_HEX, qBorder } from '../utils/constants'

const ui = useUiStore()
const currentItem = ref<any>(null); const loading = ref(false); const joined = ref(false); const joinInfo = ref<any>(null)
const countdown = ref(''); const endTime = ref(0); let countdownTimer: number | null = null
const pool = ref<any>(null); const showPool = ref(false); const poolTab = ref<'skill' | 'pill'>('skill')
const records = ref<any[]>([]); const showRecords = ref(false)
const totalParticipants = ref(0); const winChance = ref(0)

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

onMounted(() => { loadCurrent(); loadPool(); initSocketListener() })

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
  const socket = getSocket()
  if (socket) socket.off('treasure:newRecord')
  if (socket) socket.off('treasure:participantUpdate')
  if (socket) socket.off('treasure:roundEnded')
})

function initSocketListener() {
  const socket = getSocket()
  if (socket) {
    socket.on('treasure:newRecord', () => {
      loadRecords() // Keep records fresh for when modal opens
    })
    socket.on('treasure:participantUpdate', (payload: { count: number }) => {
      totalParticipants.value = payload.count
      if (joined.value && payload.count > 0) {
        winChance.value = 1 / payload.count
      }
    })
    socket.on('treasure:roundEnded', () => {
      loadCurrent()
    })
  }
}

async function loadCurrent() {
  try {
    const r:any = await getTreasureCurrent()
    currentItem.value = r.data
    if (r.data?.endTime) startCountdown(r.data.endTime)
    // Sync joined state from server — resets when new round starts
    joined.value = r.data?.hasJoined ?? false
    totalParticipants.value = r.data?.participants?.length ?? 0
    if (joined.value && totalParticipants.value > 0) {
      winChance.value = 1 / totalParticipants.value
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
    totalParticipants.value = r.data?.totalParticipants ?? 0
    winChance.value = r.data?.winChance ?? 0
    loadCurrent()
  }
  catch(e:any) { ui.showToast(e?.message||'参与失败','error') }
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
            <li class="flex items-start gap-2"><span class="w-0.5 h-0.5 rounded-full bg-depth-500 mt-1.5 shrink-0"></span>每轮5分钟夺宝，结束后休市1分钟</li>
            <li class="flex items-start gap-2"><span class="w-0.5 h-0.5 rounded-full bg-depth-500 mt-1.5 shrink-0"></span>参与不消耗任何资源</li>
            <li class="flex items-start gap-2"><span class="w-0.5 h-0.5 rounded-full bg-depth-500 mt-1.5 shrink-0"></span>所有参与者中奖概率均等</li>
          </ul>
        </div>
      </div>
      <div class="relative z-10">
        <h2 class="text-xs text-depth-400 tracking-[0.2em] mb-6 font-medium">当 前 宝 物</h2>

        <!-- Countdown -->
        <div v-if="currentItem && countdown" class="text-xs font-mono mb-5"
          :class="currentItem.closed ? 'text-depth-400' : 'text-gold-400/70 tracking-wider'">
          <span v-if="!currentItem.closed" class="inline-block w-2 h-2 rounded-full bg-gold-400/50 animate-pulse mr-2 align-middle"></span>
          {{ currentItem.closed ? '休市倒计时: ' + countdown : '距离刷新: ' + countdown }}
        </div>

        <!-- Closed state -->
        <div v-if="currentItem?.closed" class="relative z-10">
          <div class="w-20 h-20 mx-auto mb-5 rounded-lg border-2 border-dashed border-depth-600 flex items-center justify-center">
            <div class="text-center">
              <div class="text-2xl text-depth-500 font-ink">休</div>
            </div>
          </div>
          <div class="text-lg font-ink font-bold mb-2 tracking-wider text-depth-400">休 市 中</div>
          <div class="text-xs text-depth-500 mb-6">上一轮已结束，新宝物即将到来...</div>
          <button class="px-12 py-3 text-base tracking-wider border border-depth-600 text-depth-500 rounded cursor-not-allowed" disabled>
            暂不可参与
          </button>
          <div class="mt-5 flex items-center justify-center gap-4">
            <button class="text-[10px] text-depth-500 hover:text-gold-400 transition-colors underline underline-offset-2 decoration-dotted decoration-white/[0.15]"
                    @click="showPool = true">宝物奖池</button>
            <span class="text-depth-600 text-[8px]">|</span>
            <button class="text-[10px] text-depth-500 hover:text-jade-400 transition-colors underline underline-offset-2 decoration-dotted decoration-white/[0.15]"
                    @click="loadRecords(); showRecords = true">抢夺记录</button>
          </div>
        </div>

        <div v-else-if="currentItem">
          <div class="w-20 h-20 rounded-lg bg-cover bg-center border-2 border-solid mx-auto mb-5 relative overflow-hidden"
               :style="currentItem?.quality
                 ? { ...qBorder(currentItem.quality), backgroundImage: 'url(' + (currentItem.type === 'skill' ? '/img/gongfa.png' : '/img/danyao.png') + ')', backgroundSize: 'cover', backgroundPosition: 'center' }
                 : { border: '2px solid rgba(212,165,116,0.2)', background: 'linear-gradient(135deg, rgba(212,165,116,0.08), rgba(212,165,116,0.03))' }">
          </div>
          <div class="text-2xl font-ink font-bold mb-2 tracking-wider" :class="qualityClass || 'text-gold-400'">{{ displayName }}</div>
          <div class="text-xs text-depth-400 mb-4">
            {{ currentItem.type==='skill'?'功法':'丹药' }} · {{ totalParticipants || currentItem.participants?.length || 0 }} 人参与
          </div>
          <div v-if="joined && totalParticipants > 0" class="text-[11px] text-depth-400 mb-4">
            中奖概率：<span class="text-gold-400 font-medium">{{ (winChance * 100).toFixed(1) }}%</span>
            <span class="text-depth-500">（{{ 1 }}/{{ totalParticipants }}）</span>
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
           style="background: var(--bg-modal-overlay)"
           @click.self="showPool = false">
        <div class="w-full max-w-md animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
             style="background: var(--bg-modal-content)">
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
                class="flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] border transition-colors"
                :class="sk.type === '主动'
                  ? 'border-jade-400/20 text-jade-400/80'
                  : 'border-depth-600 text-depth-300'"
              >
                <div class="w-5 h-5 rounded bg-cover bg-center shrink-0"
                     style="backgroundImage: url(/img/gongfa.png); backgroundSize: cover; backgroundPosition: center; border: 1px solid rgba(255,255,255,0.08)"></div>
                {{ sk.name }}
                <span class="ml-auto text-[9px] opacity-50">({{ sk.type }})</span>
              </div>
            </div>
            <div v-else class="text-xs text-depth-500 text-center py-4">暂无功法信息</div>
          </div>

          <!-- Pill pool -->
          <div v-if="poolTab === 'pill'" class="p-5 max-h-80 overflow-y-auto scroll-container">
            <div class="space-y-0.5" v-if="pool?.pills?.length">
              <div v-for="pl in pool.pills" :key="pl.name"
                class="flex items-start gap-3 py-2 px-3 rounded-lg" style="background: rgba(var(--color-overlay-rgb), 0.01)">
                <div class="w-6 h-6 rounded-md mt-0.5 shrink-0 bg-cover bg-center border-2 border-solid"
                     :style="{ ...qBorder(pl.quality || '白色'), backgroundImage: 'url(/img/danyao.png)', backgroundSize: 'cover', backgroundPosition: 'center' }">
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
           style="background: var(--bg-modal-overlay)"
           @click.self="showRecords = false">
        <div class="w-full max-w-md animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
             style="background: var(--bg-modal-content)">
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
                  background: idx % 2 === 0 ? 'rgba(var(--color-overlay-rgb), 0.015)' : 'rgba(var(--color-overlay-rgb), 0.005)',
                }">
                <!-- Left decorative border -->
                <div class="absolute left-0 top-1 bottom-1 w-px"
                  style="background: linear-gradient(to bottom, transparent, rgba(var(--color-overlay-rgb), 0.04), transparent);"></div>

                <!-- Avatar / Icon -->
                <div class="relative shrink-0">
                  <div v-if="rec.winnerAvatar" class="w-8 h-8 rounded-sm overflow-hidden border border-white/[0.08]">
                    <img :src="rec.winnerAvatar" class="w-full h-full object-cover" alt="" />
                  </div>
                  <div v-else class="w-7 h-7 flex items-center justify-center text-[10px] font-bold tracking-wider rounded-sm border"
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
                      {{ rec.quality && rec.itemName ? rec.itemName.replace(rec.quality, '') : rec.itemName }}
                    </span>
                  </div>
                </div>

                <!-- Time -->
                <div class="text-[9px] text-depth-500/60 shrink-0 self-center font-mono tracking-wider">{{ formatRecordTime(rec.time) }}</div>
              </div>
            </div>
            <div v-else class="text-xs text-depth-500 text-center py-8">暂无抢夺记录</div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
