<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { getLeaderboard } from '../services/gameApi'
import { formatNumber } from '../utils/format'
import { titleTextStyle } from '../utils/constants'
import { useNameEffect } from '../composables/useNameEffect'
import { useCharacterStore } from '../stores/character'
const { effectClass, effectOn } = useNameEffect()
const characterStore = useCharacterStore()
import PlayerInfoModal from '../components/PlayerInfoModal.vue'

const activeTab = ref<'cultivation' | 'wealth' | 'tower' | 'power' | 'sect' | 'arena'>('cultivation')
const rankings = ref<any[]>([])
const loading = ref(false)

const realmChars = ['一', '二', '三', '四', '五', '六', '七', '八', '九']
function realmChar(level: number) { return realmChars[level - 1] || '' }

async function loadRanking() {
  loading.value = true
  try {
    const r: any = await getLeaderboard(activeTab.value)
    rankings.value = r.data
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

function switchTab(tab: 'cultivation' | 'wealth' | 'tower' | 'power' | 'sect' | 'arena') {
  activeTab.value = tab
  rankings.value = [] // 清空旧数据，避免渲染错位
  loadRanking()
}

onMounted(() => loadRanking())

// Player info modal
const selectedCharacterId = ref<string | null>(null)

function openPlayerInfo(characterId: string) {
  selectedCharacterId.value = characterId
}

function closePlayerInfo() {
  selectedCharacterId.value = null
}
</script>

<template>
  <div class="leaderboard-wrapper">
  <div class="max-w-3xl mx-auto space-y-6">
    <!-- Header -->
    <div class="flex items-center gap-3 animate-fade-in">
      <h1 class="text-xl font-ink font-bold text-gold-400">排行榜</h1>
      <span class="text-xs text-depth-400">群英荟萃，谁与争锋</span>
    </div>

    <!-- Tabs -->
    <div class="flex justify-between p-1 rounded-lg card-section w-full animate-fade-in">
      <div
        class="tab flex-1 text-center"
        :class="{ active: activeTab === 'cultivation' }"
        @click="switchTab('cultivation')"
      >
        修为榜
      </div>
      <div
        class="tab flex-1 text-center"
        :class="{ active: activeTab === 'wealth' }"
        @click="switchTab('wealth')"
      >
        灵石榜
      </div>
      <div
        class="tab flex-1 text-center"
        :class="{ active: activeTab === 'tower' }"
        @click="switchTab('tower')"
      >
        通天榜
      </div>
      <div
        class="tab flex-1 text-center"
        :class="{ active: activeTab === 'power' }"
        @click="switchTab('power')"
      >
        战力榜
      </div>
      <div
        class="tab flex-1 text-center"
        :class="{ active: activeTab === 'sect' }"
        @click="switchTab('sect')"
      >
        宗门榜
      </div>
      <div
        class="tab flex-1 text-center"
        :class="{ active: activeTab === 'arena' }"
        @click="switchTab('arena')"
      >
        擂台榜
      </div>
    </div>

    <div v-if="loading" class="flex items-center justify-center py-16">
      <span class="text-depth-400 text-sm animate-breathe">加载中...</span>
    </div>

    <!-- Rankings -->
    <div v-else class="space-y-1.5 animate-fade-in">
      <div v-if="rankings.length === 0" class="card p-6 text-center">
        <p class="text-depth-400 text-sm">暂无排名数据</p>
      </div>

      <div
        v-for="(entry, index) in rankings"
        :key="entry.rank"
        class="card flex items-center justify-between px-4 py-3 cursor-pointer transition-all duration-200 hover:bg-white/[0.03]"
        :class="{ 'card-gold': entry.rank <= 3 }"
        :style="{ animationDelay: index * 0.03 + 's' }"
        @click="activeTab === 'sect' || activeTab === 'arena' ? null : openPlayerInfo(entry.characterId)"
      >
        <div class="flex items-center gap-3">
          <!-- Rank badge -->
          <div class="w-8 text-center shrink-0">
            <span v-if="entry.rank === 1" class="text-base">🥇</span>
            <span v-else-if="entry.rank === 2" class="text-base">🥈</span>
            <span v-else-if="entry.rank === 3" class="text-base">🥉</span>
            <span v-else class="text-xs font-bold" :class="entry.rank <= 10 ? 'text-gold-400/70' : 'text-depth-400'">
              #{{ entry.rank }}
            </span>
          </div>

          <!-- Character info -->
          <div>
            <div :class="['text-sm font-bold', entry.nameEffect ? 'name-effect--' + entry.nameEffect : 'text-depth-100']">
              {{ entry.name }}
            </div>
            <div class="flex items-center gap-2 mt-0.5">
              <span v-if="activeTab === 'sect'" class="text-[10px] text-depth-400">
                宗主：{{ entry.leaderName }}
              </span>
              <span v-else-if="activeTab === 'arena'" class="text-[10px] text-depth-400">
                占领 {{ entry.occupyCount }} 次
              </span>
              <span v-else class="realm-badge-sm text-[9px]">
                {{ entry.realm }}{{ realmChar(entry.realmLevel) }}重
              </span>
              <span v-if="entry.activeTitleName" class="text-[10px] font-medium font-ink" :style="titleTextStyle(entry.activeTitleColor || 'white')">【{{ entry.activeTitleName }}】</span>
            </div>
          </div>
        </div>

        <!-- Score -->
        <div class="text-right">
          <template v-if="activeTab === 'wealth'">
            <div class="text-xs font-bold text-gold-400">
              {{ formatNumber(entry.spiritStones) }}
            </div>
            <div class="text-[9px] text-depth-400">灵石</div>
          </template>
          <template v-else-if="activeTab === 'tower'">
            <div class="text-xs font-bold text-jade-400">
              {{ entry.highestFloor }} 层
            </div>
            <div class="text-[9px] text-depth-400">通天塔</div>
          </template>
          <template v-else-if="activeTab === 'power'">
            <div class="text-xs font-bold text-jade-400">
              {{ formatNumber(entry.totalPower) }}
            </div>
            <div class="text-[9px] text-depth-400">战力</div>
          </template>
          <template v-else-if="activeTab === 'sect'">
            <div class="text-xs font-bold text-gold-400">
              Lv.{{ entry.level }}
            </div>
            <div class="text-[9px] text-depth-400">{{ entry.memberCount }}/{{ entry.maxMembers }}人</div>
          </template>
          <template v-else-if="activeTab === 'arena'">
            <div class="text-xs font-bold text-jade-400">
              {{ entry.occupyCount }} 次
            </div>
            <div class="text-[9px] text-depth-400">占领</div>
          </template>
          <template v-else>
            <div class="text-xs text-depth-400">
              {{ entry.realm }}{{ realmChar(entry.realmLevel) }}重
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>

  <!-- Player Info Modal -->
  <PlayerInfoModal :character-id="selectedCharacterId" @close="closePlayerInfo" />
  </div>
</template>

<style scoped>
.leaderboard-wrapper {
  width: 100%;
}
</style>
