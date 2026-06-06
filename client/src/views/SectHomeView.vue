<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { useNotificationStore } from '../stores/notification'
import {
  getMySect, getSectList, createSect, getSectInfo,
  applySect, leaveSect, donateToSect, getSectMissions,
  claimSectMission, sectCheckIn, getCheckInStatus,
  getSectLogs, getSectLeaderboard,
  getSectShop, buySectShopItem,
  upgradeFacility,
} from '../services/gameApi'
import { formatNumber } from '../utils/format'
import { getEquipImage } from '../utils/constants'

const router = useRouter()
const characterStore = useCharacterStore()
const ui = useUiStore()

const loading = ref(true)
const inSect = ref(false)
const sect: any = ref(null)
const myRole = ref('')
const myContribution = ref(0)
const myWeekContribution = ref(0)

// Not in sect
const sectList = ref<any[]>([])
const searchQuery = ref('')
const showCreateModal = ref(false)
const createName = ref('')

// In sect
const sectDetail: any = ref(null)
const members: any[] = ref([])
const recentLogs: any[] = ref([])
const missions: any = ref({ daily: [] })
const checkedIn = ref(false)
const showDonateModal = ref(false)
const donateAmount = ref(100)
const showMembers = ref(false)
const showLogs = ref(false)
const showMissions = ref(false)
const showLeaveConfirm = ref(false)
const showVeinModal = ref(false)
const leaderboard: any[] = ref([])

// Shop
const shopItems: any[] = ref([])
const showShop = ref(false)
const buyConfirmItem: any = ref(null)

onMounted(async () => {
  useNotificationStore().setCount('sect', 0)
  await loadMySect()
})

async function loadMySect() {
  loading.value = true
  try {
    const res: any = await getMySect()
    if (res.data?.inSect) {
      inSect.value = true
      sect.value = res.data.sect
      myRole.value = res.data.sect.role
      myContribution.value = res.data.sect.contribution
      myWeekContribution.value = res.data.sect.weekContribution
      await Promise.all([
        loadSectDetail(),
        loadMissions(),
        loadCheckInStatus(),
        loadLeaderboard(),
      ])
    } else {
      inSect.value = false
      await loadSectList()
    }
  } catch { /* ignore */ } finally {
    loading.value = false
  }
}

async function loadSectList() {
  try {
    const res: any = await getSectList({ page: 1, pageSize: 20, search: searchQuery.value })
    sectList.value = res.data?.list || []
  } catch { /* ignore */ }
}

async function loadSectDetail() {
  if (!sect.value) return
  try {
    const res: any = await getSectInfo(sect.value._id)
    sectDetail.value = res.data?.sect
    members.value = res.data?.members || []
    recentLogs.value = res.data?.recentLogs || []
  } catch { /* ignore */ }
}

async function loadMissions() {
  if (!sect.value) return
  try {
    const res: any = await getSectMissions(sect.value._id)
    missions.value = res.data || { daily: [] }
  } catch { /* ignore */ }
}

async function loadCheckInStatus() {
  if (!sect.value) return
  try {
    const res: any = await getCheckInStatus(sect.value._id)
    checkedIn.value = res.data?.checkedIn || false
  } catch { /* ignore */ }
}

async function loadLeaderboard() {
  try {
    const res: any = await getSectLeaderboard()
    leaderboard.value = res.data || []
  } catch { /* ignore */ }
}

function canManage() { return ['leader', 'elder'].includes(myRole.value) }
function roleLabel(role: string) {
  const map: Record<string, string> = { leader: '宗主', elder: '长老', elite: '精英', member: '成员' }
  return map[role] || role
}

async function handleCreateSect() {
  if (!createName.value || createName.value.length < 2 || createName.value.length > 8) {
    ui.showToast('宗门名称需2-8个汉字', 'error'); return
  }
  try {
    await createSect(createName.value)
    ui.showToast('创建成功', 'success')
    showCreateModal.value = false
    await loadMySect()
  } catch (e: any) { ui.showToast(e?.message || '创建失败', 'error') }
}

async function handleApply(sectId: string) {
  try {
    const res: any = await applySect(sectId)
    if (res.data?.autoApproved) {
      ui.showToast('已自动加入宗门', 'success')
      await loadMySect()
    } else {
      ui.showToast('申请已提交，等待审批', 'success')
    }
  } catch (e: any) { ui.showToast(e?.message || '申请失败', 'error') }
}

async function handleLeave() {
  showLeaveConfirm.value = false
  try {
    await leaveSect()
    ui.showToast('已退出宗门', 'info')
    inSect.value = false
    await loadSectList()
  } catch (e: any) { ui.showToast(e?.message || '操作失败', 'error') }
}

async function handleCheckIn() {
  if (!sect.value) return
  try {
    const res: any = await sectCheckIn(sect.value._id)
    checkedIn.value = true
    myContribution.value += res.data?.contribution || 5
    const reward = res.data?.reward
    let msg = `签到成功 · 贡献+5`
    if (reward?.type === 'spiritStones') msg += ` · 灵石+${reward.value}`
    else if (reward?.type === 'exp') msg += ` · 修为+${reward.value}`
    ui.showToast(msg, 'success')
  } catch (e: any) { ui.showToast(e?.message || '签到失败', 'error') }
}

async function handleDonate() {
  if (!sect.value) return
  try {
    const res: any = await donateToSect(sect.value._id, donateAmount.value)
    myContribution.value += res.data?.contribution || 0
    ui.showToast(`捐献成功 · 贡献+${res.data?.contribution || 0}`, 'success')
    showDonateModal.value = false
    await characterStore.fetchCharacter()
    await loadMissions()
  } catch (e: any) { ui.showToast(e?.message || '捐献失败', 'error') }
}

async function handleClaimMission(id: number) {
  if (!sect.value) return
  try {
    const res: any = await claimSectMission(sect.value._id, id)
    ui.showToast(`领取成功 · 贡献+${res.data?.contribution || 0}`, 'success')
    await loadMissions()
    await loadSectDetail()
  } catch (e: any) { ui.showToast(e?.message || '领取失败', 'error') }
}

async function loadShop() {
  if (!sect.value) return
  try {
    const res: any = await getSectShop(sect.value._id)
    shopItems.value = res.data?.items || []
  } catch { /* ignore */ }
}

async function handleBuyItem(item: any) {
  if (!sect.value) return
  buyConfirmItem.value = null
  try {
    const res: any = await buySectShopItem(sect.value._id, item.id)
    myContribution.value = res.data?.remainingContribution || (myContribution.value - item.cost)
    ui.showToast(`购买成功 · 消耗 ${item.cost} 贡献`, 'success')
    await characterStore.fetchCharacter()
  } catch (e: any) { ui.showToast(e?.message || '购买失败', 'error') }
}

async function handleUpgradeVein() {
  if (!sect.value) return
  try {
    await upgradeFacility(sect.value._id, 'spiritualVein')
    ui.showToast('灵脉升级成功', 'success')
    await loadSectDetail()
  } catch (e: any) {
    ui.showToast(e?.message || '升级失败', 'error')
  }
}

let searchTimer: ReturnType<typeof setTimeout> | null = null
function onSearchInput() {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(loadSectList, 300)
}

onUnmounted(() => {
  if (searchTimer) clearTimeout(searchTimer)
})
</script>

<template>
  <div class="max-w-3xl mx-auto h-full overflow-y-auto px-4 py-5">
    <div v-if="loading" class="flex items-center justify-center h-full">
      <div class="text-depth-400 text-sm tracking-wider animate-pulse">加载中...</div>
    </div>

    <!-- ═══ NOT IN SECT ═══ -->
    <div v-else-if="!inSect" class="max-w-lg mx-auto pt-10">
      <div class="text-center mb-8">
        <h1 class="text-3xl font-ink font-bold text-gold-400 tracking-[0.15em] mb-2">宗门</h1>
        <p class="text-depth-400 text-sm tracking-wider">修仙路上的归宿</p>
      </div>
      <div class="text-center mb-6">
        <button class="btn-gold px-8 py-3 tracking-wider text-base" @click="showCreateModal = true">
          创建宗门 · 1000灵石
        </button>
      </div>
      <div class="relative mb-4">
        <input v-model="searchQuery" @input="onSearchInput" type="text"
               placeholder="搜索宗门..."
               class="w-full bg-depth-800/60 border border-white/[0.06] rounded-lg px-4 py-2.5 text-sm text-depth-200 placeholder:text-depth-500 focus:outline-none focus:border-jade-400/30" />
      </div>
      <div v-if="sectList.length === 0" class="text-center py-12 text-depth-500 text-sm">暂无宗门</div>
      <div v-else class="space-y-2">
        <div v-for="s in sectList" :key="s._id"
             class="card p-4 flex items-center justify-between gap-3 hover:border-white/[0.08] transition-all">
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2 mb-0.5">
              <span class="font-ink font-bold text-gold-400">{{ s.name }}</span>
              <span class="text-[10px] px-1.5 py-0.5 rounded bg-jade-400/10 text-jade-400 border border-jade-400/20">Lv.{{ s.level }}</span>
            </div>
            <div class="text-[11px] text-depth-400">
              成员 {{ s.memberCount }}/{{ s.maxMembers }} · 宗主 {{ s.leaderName || '未知' }}
            </div>
            <div v-if="s.declaration" class="text-[10px] text-depth-500 mt-0.5 truncate">{{ s.declaration }}</div>
          </div>
          <button class="btn-primary text-xs px-4 py-1.5 shrink-0"
                  :class="s.joinMode === 'direct' ? '!bg-jade-400/10 !border-jade-400/30 !text-jade-400' : ''"
                  @click="handleApply(s._id)">
            {{ s.joinMode === 'direct' ? '加入' : '申请' }}
          </button>
        </div>
      </div>
    </div>

    <!-- ═══ IN SECT ═══ -->
    <div v-else-if="sect">
      <!-- ═══ Header ═══ -->
      <div class="card p-5 mb-4">
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0">
            <div class="flex items-center gap-2 mb-1">
              <h1 class="text-xl font-ink font-bold text-gold-400 tracking-[0.08em]">{{ sect.name }}</h1>
              <span class="text-[10px] px-1.5 py-0.5 rounded bg-jade-400/10 text-jade-400 border border-jade-400/20">Lv.{{ sect.level }}</span>
              <button v-if="canManage()" class="text-[10px] px-2 py-0.5 rounded bg-gold-400/10 text-gold-400 border border-gold-400/20 hover:bg-gold-400/20 transition-colors"
                      @click.stop="router.push('/sect/manage')">管理</button>
            </div>
            <div class="flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-depth-400">
              <span>宗主：{{ members.find((m: any) => m.role === 'leader')?.name || '未知' }}</span>
              <span>职位：<span class="text-gold-400">{{ roleLabel(myRole) }}</span></span>
            </div>
            <div class="mt-1.5 flex items-center gap-1.5 text-[11px]">
              <span class="text-depth-500">宗门资金</span>
              <span class="text-gold-400 font-medium">{{ formatNumber(sectDetail?.spiritStones || 0) }}</span>
              <span class="text-depth-600">灵石</span>
            </div>
            <div v-if="sectDetail?.declaration" class="mt-1.5 text-[11px] text-depth-500 italic border-l-2 border-gold-400/30 pl-2.5 leading-relaxed">
              {{ sectDetail.declaration }}
            </div>
          </div>
          <div class="text-right shrink-0">
            <div class="text-[10px] text-depth-500">个人贡献</div>
            <div class="text-xl font-ink text-gold-400">{{ formatNumber(myContribution) }}</div>
            <div class="text-[10px] text-depth-600">本周 +{{ myWeekContribution }}</div>
          </div>
        </div>
      </div>

      <!-- ═══ Feature Grid ═══ -->
      <div class="grid grid-cols-3 gap-2 mb-4">
        <!-- 签到 -->
        <div class="card p-3 flex flex-col items-center text-center cursor-pointer hover:border-jade-400/30 transition-all duration-200"
             :class="checkedIn ? 'border-jade-400/20' : ''"
             @click="!checkedIn && handleCheckIn()">
          <div class="w-9 h-9 rounded-full flex items-center justify-center mb-2"
               :class="checkedIn ? 'bg-jade-400/10' : 'bg-depth-700/50'">
            <span class="text-base">{{ checkedIn ? '✓' : '🌄' }}</span>
          </div>
          <div class="text-xs font-medium" :class="checkedIn ? 'text-jade-400' : 'text-depth-200'">
            {{ checkedIn ? '已签到' : '每日签到' }}
          </div>
          <div class="text-[10px] text-depth-500 mt-0.5">贡献 +5</div>
        </div>

        <!-- 捐献 -->
        <div class="card p-3 flex flex-col items-center text-center cursor-pointer hover:border-gold-400/30 transition-all duration-200"
             @click="showDonateModal = true">
          <div class="w-9 h-9 rounded-full bg-depth-700/50 flex items-center justify-center mb-2">
            <span class="text-base">💰</span>
          </div>
          <div class="text-xs font-medium text-depth-200">灵石捐献</div>
          <div class="text-[10px] text-depth-500 mt-0.5">1灵石=1贡献</div>
        </div>

        <!-- 任务 -->
        <div class="card p-3 flex flex-col items-center text-center cursor-pointer hover:border-jade-400/30 transition-all duration-200"
             @click="loadMissions(); showMissions = true">
          <div class="w-9 h-9 rounded-full bg-depth-700/50 flex items-center justify-center mb-2">
            <span class="text-base">📜</span>
          </div>
          <div class="text-xs font-medium text-depth-200">每日任务</div>
          <div class="text-[10px] text-depth-500 mt-0.5">贡献+灵石</div>
        </div>

        <!-- 灵脉 -->
        <div class="card p-3 flex flex-col items-center text-center cursor-pointer transition-all duration-200"
             @click="showVeinModal = true">
          <div class="w-9 h-9 rounded-full bg-depth-700/50 flex items-center justify-center mb-2">
            <span class="text-base">💎</span>
          </div>
          <div class="text-xs font-medium text-depth-200">宗门灵脉</div>
          <div class="text-[10px] text-depth-500 mt-0.5">修炼+{{ ((sectDetail?.facilities?.spiritualVein || 1) * 10) }}%</div>
        </div>

        <!-- 商店 -->
        <div class="card p-3 flex flex-col items-center text-center cursor-pointer hover:border-jade-400/30 transition-all duration-200"
             @click="loadShop(); showShop = true">
          <div class="w-9 h-9 rounded-full bg-depth-700/50 flex items-center justify-center mb-2">
            <span class="text-base">🏪</span>
          </div>
          <div class="text-xs font-medium text-depth-200">宗门商店</div>
          <div class="text-[10px] text-depth-500 mt-0.5">贡献换灵物</div>
        </div>

        <!-- 工坊 -->
        <div class="card p-3 flex flex-col items-center text-center cursor-pointer hover:border-jade-400/30 transition-all duration-200"
             @click="router.push('/sect/workshop')">
          <div class="w-9 h-9 rounded-full bg-depth-700/50 flex items-center justify-center mb-2">
            <span class="text-base">🔧</span>
          </div>
          <div class="text-xs font-medium text-depth-200">宗门工坊</div>
          <div class="text-[10px] text-depth-500 mt-0.5">分解·合成·强化·附魔</div>
        </div>

        <!-- 成员 -->
        <div class="card p-3 flex flex-col items-center text-center cursor-pointer hover:border-jade-400/30 transition-all duration-200"
             @click="showMembers = true">
          <div class="w-9 h-9 rounded-full bg-depth-700/50 flex items-center justify-center mb-2">
            <span class="text-base">👥</span>
          </div>
          <div class="text-xs font-medium text-depth-200">宗门成员</div>
          <div class="text-[10px] text-depth-500 mt-0.5">{{ members.length }}人</div>
        </div>

        <!-- 日志 -->
        <div class="card p-3 flex flex-col items-center text-center cursor-pointer hover:border-jade-400/30 transition-all duration-200"
             @click="showLogs = true">
          <div class="w-9 h-9 rounded-full bg-depth-700/50 flex items-center justify-center mb-2">
            <span class="text-base">📋</span>
          </div>
          <div class="text-xs font-medium text-depth-200">宗门日志</div>
          <div class="text-[10px] text-depth-500 mt-0.5">最近活动</div>
        </div>

        <!-- 退出 -->
        <div class="card p-3 flex flex-col items-center text-center cursor-pointer hover:border-crimson-400/30 transition-all duration-200"
             @click="showLeaveConfirm = true">
          <div class="w-9 h-9 rounded-full bg-depth-700/50 flex items-center justify-center mb-2">
            <span class="text-base">🚪</span>
          </div>
          <div class="text-xs font-medium text-depth-200">退出宗门</div>
          <div class="text-[10px] text-depth-500 mt-0.5">损失20%贡献</div>
        </div>
      </div>
    </div>

      <!-- ═══ 成员弹窗 ═══ -->
    <Teleport to="body">
      <div v-if="showMembers" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)" @click.self="showMembers = false">
        <div class="card w-full max-w-md mx-auto p-5 animate-fade-in max-h-[80vh] flex flex-col">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-sm font-ink text-gold-400 tracking-wider">宗门成员 ({{ members.length }})</h3>
            <button class="text-depth-500 hover:text-depth-300 text-base leading-none" @click="showMembers = false">✕</button>
          </div>
          <div class="space-y-1 overflow-y-auto flex-1 min-h-0">
            <div v-for="m in members" :key="m.characterId"
                 class="flex items-center justify-between py-2 px-3 rounded hover:bg-white/[0.02] text-xs">
              <div class="flex items-center gap-2 min-w-0">
                <span class="w-1.5 h-1.5 rounded-full shrink-0" :class="m.isOnline ? 'bg-jade-400' : 'bg-depth-600'"></span>
                <span class="font-medium text-depth-200 truncate">{{ m.name }}</span>
                <span class="text-gold-400/70 text-[10px] px-1.5 py-0.5 rounded bg-gold-400/5">{{ roleLabel(m.role) }}</span>
                <span class="text-depth-500 text-[10px] hidden sm:inline">{{ m.realm }}</span>
              </div>
              <div class="text-depth-400 text-[10px] shrink-0">贡献 {{ formatNumber(m.contribution) }}</div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ═══ 日志弹窗 ═══ -->
    <Teleport to="body">
      <div v-if="showLogs" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)" @click.self="showLogs = false">
        <div class="card w-full max-w-md mx-auto p-5 animate-fade-in max-h-[80vh] flex flex-col">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-sm font-ink text-gold-400 tracking-wider">宗门日志</h3>
            <button class="text-depth-500 hover:text-depth-300 text-base leading-none" @click="showLogs = false">✕</button>
          </div>
          <div class="space-y-1 overflow-y-auto flex-1 min-h-0">
            <div v-for="log in recentLogs" :key="log._id"
                 class="text-[11px] text-depth-400 py-1.5 border-b border-white/[0.02] last:border-0">
              <span class="text-depth-600">{{ new Date(log.createdAt).toLocaleString('zh-CN') }}</span>
              {{ log.detail || log.type }}
            </div>
            <div v-if="recentLogs.length === 0" class="text-xs text-depth-500 text-center py-6">暂无日志</div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ═══ 退出确认弹窗 ═══ -->
    <Teleport to="body">
      <div v-if="showLeaveConfirm" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)" @click.self="showLeaveConfirm = false">
        <div class="card w-full max-w-sm mx-auto p-6 animate-fade-in border-crimson-400/20">
          <h2 class="text-base font-ink font-bold text-crimson-400 mb-1 text-center tracking-wider">退出宗门</h2>
          <div class="h-px bg-crimson-400/20 my-4"></div>
          <p class="text-xs text-depth-400 text-center mb-2">确定退出「{{ sect?.name }}」吗？</p>
          <p class="text-xs text-crimson-400/70 text-center mb-5">将损失当前贡献的 20%</p>
          <div class="flex gap-3">
            <button class="flex-1 py-2.5 text-sm tracking-wider rounded-lg border border-crimson-400/30 text-crimson-400 hover:bg-crimson-400/10 transition-all"
                    @click="handleLeave">确认退出</button>
            <button class="btn-secondary flex-1 py-2.5" @click="showLeaveConfirm = false">取消</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ═══ 每日任务弹窗 ═══ -->
    <Teleport to="body">
      <div v-if="showMissions" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)" @click.self="showMissions = false">
        <div class="card w-full max-w-md mx-auto p-5 animate-fade-in max-h-[80vh] flex flex-col">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-sm font-ink text-jade-400 tracking-wider">每日任务</h3>
            <button class="text-depth-500 hover:text-depth-300 text-base leading-none" @click="showMissions = false">✕</button>
          </div>
          <div v-if="missions.daily?.length" class="space-y-2 overflow-y-auto flex-1 min-h-0">
            <div v-for="m in missions.daily" :key="'d'+m.id"
                 class="flex items-center justify-between py-2.5 px-3 rounded bg-depth-800/30 text-xs">
              <div class="flex-1 min-w-0">
                <div class="font-medium text-depth-200">{{ m.name }}</div>
                <div class="text-depth-500 text-[10px] mt-0.5">{{ m.desc }}</div>
              </div>
              <div class="flex items-center gap-3 shrink-0 ml-3">
                <div class="text-right">
                  <div class="text-depth-400 text-[10px]">{{ m.progress }}/{{ m.target }}</div>
                  <div class="w-16 h-1 rounded-full bg-depth-700 overflow-hidden mt-0.5">
                    <div class="h-full rounded-full bg-jade-400/60 transition-all"
                         :style="{ width: Math.min(100, (m.progress / m.target) * 100) + '%' }"></div>
                  </div>
                </div>
                <div class="text-depth-500 text-[10px] text-right min-w-[50px]">
                  贡献+{{ m.contribution }}
                  <div v-if="m.sectExp">经验+{{ m.sectExp }}</div>
                </div>
                <button v-if="m.progress >= m.target && !m.claimed"
                        class="btn-primary text-[10px] px-3 py-1" @click="handleClaimMission(m.id)">
                  领取
                </button>
                <span v-else-if="m.claimed" class="text-jade-400/60 text-[10px] w-10 text-center">已领</span>
                <span v-else class="text-depth-600 text-[10px] w-10 text-center">-</span>
              </div>
            </div>
          </div>
          <div v-else class="text-xs text-depth-500 text-center py-6">暂无任务</div>
        </div>
      </div>
    </Teleport>

    <!-- ═══ Create Modal ═══ -->
    <Teleport to="body">
      <div v-if="showCreateModal" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)">
        <div class="card card-gold w-full max-w-sm mx-auto p-6 animate-fade-in">
          <h2 class="text-base font-ink font-bold text-gold-400 mb-1 text-center tracking-wider">创建宗门</h2>
          <div class="divider-gold mb-5"></div>
          <p class="text-xs text-depth-400 mb-4 text-center">消耗 <span class="text-gold-400">1000 灵石</span></p>
          <input v-model="createName" type="text" maxlength="8" placeholder="宗门名称（2-8个字）"
                 class="w-full bg-depth-800 border border-white/[0.08] rounded-lg px-4 py-2.5 text-sm text-depth-200 placeholder:text-depth-500 focus:outline-none focus:border-gold-400/30 mb-5" />
          <div class="flex gap-3">
            <button class="btn-gold flex-1 py-3 tracking-wider" @click="handleCreateSect">创建</button>
            <button class="btn-secondary flex-1 py-3" @click="showCreateModal = false">取消</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ═══ Donate Modal ═══ -->
    <Teleport to="body">
      <div v-if="showDonateModal" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)">
        <div class="card card-gold w-full max-w-sm mx-auto p-6 animate-fade-in">
          <h2 class="text-base font-ink font-bold text-gold-400 mb-1 text-center tracking-wider">捐献灵石</h2>
          <div class="divider-gold mb-5"></div>
          <p class="text-xs text-depth-400 mb-4 text-center">1灵石 = 1贡献 · 捐献灵石归入宗门资金</p>
          <div class="flex gap-2 mb-4">
            <button v-for="amt in [100, 500, 1000, 5000]" :key="amt"
                    class="flex-1 py-2 text-xs rounded-lg border transition-all"
                    :class="donateAmount === amt ? 'border-jade-400/40 text-jade-400 bg-jade-400/10' : 'border-white/[0.06] text-depth-400 hover:border-white/[0.12]'"
                    @click="donateAmount = amt">
              {{ amt >= 10000 ? (amt/10000).toFixed(0) + '万' : amt }}
            </button>
          </div>
          <div class="flex items-center gap-3 mb-4">
            <input v-model.number="donateAmount" type="number" min="1" step="100"
                   class="flex-1 bg-depth-800 border border-white/[0.08] rounded-lg px-4 py-2 text-sm text-depth-200 text-center focus:outline-none focus:border-jade-400/30" />
            <span class="text-xs text-depth-500">灵石</span>
          </div>
          <div class="text-xs text-jade-400 text-center mb-4">可获得贡献：{{ Math.floor(donateAmount) }}</div>
          <div class="flex gap-3">
            <button class="btn-gold flex-1 py-3 tracking-wider" @click="handleDonate">捐献</button>
            <button class="btn-secondary flex-1 py-3" @click="showDonateModal = false">取消</button>
          </div>
        </div>
      </div>
    </Teleport>
    <!-- ═══ 灵脉信息弹窗 ═══ -->
    <Teleport to="body">
      <div v-if="showVeinModal" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)" @click.self="showVeinModal = false">
        <div class="card w-full max-w-sm mx-auto p-6 animate-fade-in">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-ink font-bold text-jade-400 tracking-wider">宗门灵脉</h2>
            <button class="text-depth-500 hover:text-depth-300 text-base leading-none" @click="showVeinModal = false">✕</button>
          </div>
          <div class="divider mb-4"></div>
          <div class="space-y-4">
            <div class="flex items-center justify-between text-xs">
              <span class="text-depth-400">当前灵脉等级</span>
              <span class="text-jade-400 font-bold font-ink text-lg">{{ sectDetail?.facilities?.spiritualVein || 1 }}</span>
            </div>
            <div class="flex items-center justify-between text-xs">
              <span class="text-depth-400">修炼速率加成</span>
              <span class="text-gold-400 font-medium">+{{ ((sectDetail?.facilities?.spiritualVein || 1) * 10) }}%</span>
            </div>
            <div class="h-px bg-white/[0.06]"></div>
            <div class="text-xs text-depth-500 leading-relaxed">
              <p>灵脉乃宗门根基，汇集天地灵气于一身。弟子在洞府修炼时，可自动获得灵脉加成，修炼速率随灵脉等级提升而增长。</p>
            </div>
            <!-- 升级区域（宗主/长老可见） -->
            <div v-if="canManage()" class="pt-2 space-y-3">
              <div class="h-px bg-white/[0.06]"></div>
              <div class="flex items-center justify-between text-xs">
                <span class="text-depth-400">升级消耗</span>
                <span class="text-gold-400 font-medium">{{ ((sectDetail?.facilities?.spiritualVein || 1) * 5000 + 5000) }} 灵石</span>
              </div>
              <button v-if="(sectDetail?.facilities?.spiritualVein || 1) < 10 && (sectDetail?.facilities?.spiritualVein || 1) < (sectDetail?.level || 1)"
                      class="btn-gold w-full py-2.5 text-sm tracking-wider"
                      @click="handleUpgradeVein">
                升级至 Lv.{{ ((sectDetail?.facilities?.spiritualVein || 1) + 1) }}
              </button>
              <div v-else-if="(sectDetail?.facilities?.spiritualVein || 1) >= 10" class="text-xs text-jade-400/70 text-center py-2">已达最大等级</div>
              <div v-else class="text-xs text-gold-400/70 text-center py-2">需先将宗门提升至 Lv.{{ ((sectDetail?.facilities?.spiritualVein || 1) + 1) }}</div>
            </div>
          </div>
          <button class="btn-secondary w-full mt-5 py-2.5 text-sm tracking-wider"
                  @click="showVeinModal = false">关闭</button>
        </div>
      </div>
    </Teleport>

    <!-- ═══ 宗门商店弹窗 ═══ -->
    <Teleport to="body">
      <div v-if="showShop" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)" @click.self="showShop = false">
        <div class="card w-full max-w-sm mx-auto p-5 animate-fade-in">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-ink font-bold text-jade-400 tracking-wider">宗门商店</h2>
            <button class="text-depth-500 hover:text-depth-300 text-base leading-none" @click="showShop = false">✕</button>
          </div>
          <div class="h-px bg-white/[0.06] mb-4"></div>
          <div class="text-xs text-depth-500 mb-4">消耗贡献值兑换稀有的灵物</div>
          <div v-if="shopItems.length === 0" class="text-xs text-depth-500 text-center py-6">暂无商品</div>
          <div v-else class="space-y-3">
            <div v-for="item in shopItems" :key="item.id"
                 class="flex items-center gap-3 p-3 rounded-lg bg-depth-800/40 border border-white/[0.04]">
              <div class="w-10 h-10 rounded-lg bg-depth-800/60 flex items-center justify-center text-base shrink-0 overflow-hidden">
                <img :src="getEquipImage(item.name)" :alt="item.name"
                     class="w-full h-full object-cover" />
              </div>
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2 mb-0.5">
                  <span class="text-sm font-medium text-depth-200">{{ item.name }}</span>
                  <span class="text-[10px] px-1.5 py-0.5 rounded bg-gold-400/10 text-gold-400 border border-gold-400/20">金色</span>
                </div>
                <div class="text-[11px] text-depth-500">{{ item.description }}</div>
              </div>
              <div class="text-right shrink-0">
                <div class="text-xs text-gold-400 mb-1">{{ item.cost }} 贡献</div>
                <button class="btn-primary text-[10px] px-3 py-1"
                        :disabled="myContribution < item.cost"
                        :class="myContribution < item.cost ? 'opacity-40 cursor-not-allowed' : ''"
                        @click="buyConfirmItem = item">
                  购买
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ═══ 购买确认弹窗 ═══ -->
    <Teleport to="body">
      <div v-if="buyConfirmItem" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)" @click.self="buyConfirmItem = null">
        <div class="card w-full max-w-sm mx-auto p-6 animate-fade-in border-jade-400/20">
          <h2 class="text-base font-ink font-bold text-jade-400 mb-1 text-center tracking-wider">确认购买</h2>
          <div class="h-px bg-jade-400/20 my-4"></div>
          <p class="text-xs text-depth-400 text-center mb-1">确定消耗 <span class="text-gold-400">{{ buyConfirmItem.cost }} 贡献</span></p>
          <p class="text-xs text-depth-300 text-center mb-5">兑换 <span class="text-jade-400 font-medium">{{ buyConfirmItem.name }}</span> 吗？</p>
          <p class="text-[11px] text-depth-500 text-center mb-5">{{ buyConfirmItem.description }}</p>
          <div class="flex gap-3">
            <button class="btn-gold flex-1 py-2.5 text-sm tracking-wider"
                    @click="handleBuyItem(buyConfirmItem)">确认兑换</button>
            <button class="btn-secondary flex-1 py-2.5" @click="buyConfirmItem = null">取消</button>
          </div>
        </div>
      </div>
    </Teleport>

  </div>
</template>
