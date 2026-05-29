<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useUiStore } from '../stores/ui'
import { useCharacterStore } from '../stores/character'
import {
  getMySect, getSectBeast, challengeSectBeast, getSectBeastRankings,
} from '../services/gameApi'
import { formatNumber } from '../utils/format'

const router = useRouter()
const ui = useUiStore()
const characterStore = useCharacterStore()

const loading = ref(true)
const sectId = ref('')
const beast: any = ref(null)
const rankings: any[] = ref([])
const myRank = ref<number | null>(null)
const myDamage = ref(0)
const challenging = ref(false)

onMounted(async () => {
  await loadData()
})

async function loadData() {
  loading.value = true
  try {
    const res: any = await getMySect()
    if (!res.data?.inSect) {
      ui.showToast('未加入宗门', 'error')
      router.push('/sect')
      return
    }
    if (!res.data.sect || res.data.sect.level < 2) {
      ui.showToast('宗门等级不足，需要2级', 'error')
      router.push('/sect')
      return
    }
    sectId.value = res.data.sect._id
    await Promise.all([loadBeast(), loadRankings()])
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '加载失败', 'error')
  } finally {
    loading.value = false
  }
}

async function loadBeast() {
  try {
    const res: any = await getSectBeast(sectId.value)
    beast.value = res.data
    myDamage.value = res.data?.myDamage || 0
  } catch { /* ignore */ }
}

async function loadRankings() {
  try {
    const res: any = await getSectBeastRankings(sectId.value)
    rankings.value = res.data?.rankings || []
    myRank.value = res.data?.myRank || null
  } catch { /* ignore */ }
}

async function handleChallenge() {
  if (!sectId.value || challenging.value) return
  challenging.value = true
  try {
    const res: any = await challengeSectBeast(sectId.value)
    const data = res.data || {}
    ui.showToast(`造成 ${formatNumber(data.damage || 0)} 点伤害${data.isDefeated ? ' · 妖兽已被击杀！' : ''}`, 'success')
    await Promise.all([loadBeast(), loadRankings()])
    await characterStore.fetchCharacter()
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '挑战失败', 'error')
  } finally {
    challenging.value = false
  }
}

const hpPct = computed(() => {
  if (!beast.value) return 0
  return Math.min(100, (beast.value.currentHp / beast.value.maxHp) * 100)
})
</script>

<template>
  <div class="max-w-2xl mx-auto h-full overflow-y-auto px-4 py-6">
    <div v-if="loading" class="flex items-center justify-center h-full">
      <div class="text-depth-400 text-sm animate-pulse">加载中...</div>
    </div>

    <div v-else>
      <!-- Back -->
      <button class="text-xs text-depth-400 hover:text-depth-200 mb-4" @click="router.push('/sect')">
        ← 返回宗门
      </button>

      <div class="card p-6 mb-4">
        <!-- Beast name -->
        <h1 class="text-2xl font-ink font-bold text-center text-gold-400 tracking-[0.1em] mb-6">
          宗门妖兽 · {{ beast?.name || '——' }}
        </h1>

        <!-- HP Bar -->
        <div class="mb-4">
          <div class="flex justify-between text-xs text-depth-400 mb-1.5">
            <span>妖兽血量</span>
            <span>{{ formatNumber(beast?.currentHp || 0) }} / {{ formatNumber(beast?.maxHp || 0) }}</span>
          </div>
          <div class="h-4 rounded-full bg-depth-800 overflow-hidden relative border border-white/[0.04]">
            <div class="h-full rounded-full transition-all duration-500"
                 :class="beast?.isDefeated ? 'bg-depth-600' : 'bg-gradient-to-r from-crimson-500/70 to-crimson-400/50'"
                 :style="{ width: hpPct + '%' }"></div>
            <div class="absolute inset-0 flex items-center justify-center">
              <span class="text-[10px] font-bold"
                    :class="beast?.isDefeated ? 'text-depth-400' : 'text-white/80'">
                {{ beast?.isDefeated ? '已击杀' : Math.round(hpPct) + '%' }}
              </span>
            </div>
          </div>
        </div>

        <!-- Challenge button -->
        <div class="text-center mb-4">
          <button class="btn-gold text-base px-10 py-3 tracking-wider"
                  :class="{ 'opacity-60': challenging || beast?.isDefeated }"
                  :disabled="challenging || beast?.isDefeated"
                  @click="handleChallenge">
            {{ challenging ? '挑战中...' : beast?.isDefeated ? '已击杀' : '挑战妖兽' }}
          </button>
          <div v-if="myDamage > 0" class="text-xs text-depth-400 mt-2">
            本周累计伤害：{{ formatNumber(myDamage) }}
          </div>
        </div>

        <!-- Info -->
        <div class="text-xs text-depth-500 text-center space-x-4">
          <span>每周一 0:00 刷新</span>
          <span>击杀奖励翻倍</span>
          <span>每日限挑战 1 次</span>
        </div>
      </div>

      <!-- Rankings -->
      <div class="card p-4">
        <h3 class="text-sm font-ink text-gold-400 mb-3 tracking-wider">本周伤害排行</h3>
        <div v-if="rankings.length === 0" class="text-xs text-depth-500 text-center py-6">暂无挑战记录</div>
        <div v-else class="space-y-1">
          <div v-for="(r, i) in rankings" :key="r.characterId"
               class="flex items-center justify-between py-2 px-3 rounded text-xs"
               :class="r.rank === myRank ? 'bg-gold-400/5' : 'hover:bg-white/[0.02]'">
            <div class="flex items-center gap-3 min-w-0">
              <span class="w-5 text-center font-bold"
                    :class="i === 0 ? 'text-gold-400' : i < 3 ? 'text-jade-400' : 'text-depth-500'">
                {{ r.rank }}
              </span>
              <span class="font-medium" :class="r.rank === myRank ? 'text-gold-400' : 'text-depth-200'">
                {{ r.name }}
                <span v-if="r.rank === myRank" class="text-[10px] text-gold-400/60 ml-1">(你)</span>
              </span>
            </div>
            <span class="text-depth-300">{{ formatNumber(r.damage) }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
