<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useUiStore } from '../stores/ui'
import {
  getMySect, getSectInfo, getPendingApps,
  approveJoin, appointRole, kickMember,
  transferLeader, dismissSect, upgradeSect,
  upgradeFacility, updateDeclaration, toggleJoinMode,
} from '../services/gameApi'
import { formatNumber } from '../utils/format'

const router = useRouter()
const ui = useUiStore()

const sect: any = ref(null)
const sectDetail: any = ref(null)
const members: any[] = ref([])
const pendingApps: any[] = ref([])
const loading = ref(true)
const activePanel = ref<'members' | 'apps' | 'facilities' | 'settings'>('members')

const declarationText = ref('')
const showDismissConfirm = ref(false)
const showTransferModal = ref(false)
const transferTarget = ref('')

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
    sect.value = res.data.sect
    if (!['leader', 'elder'].includes(sect.value.role)) {
      ui.showToast('权限不足', 'error')
      router.push('/sect')
      return
    }
    await loadSectDetail()
    await loadPendingApps()
    declarationText.value = sectDetail.value?.declaration || ''
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '加载失败', 'error')
  } finally {
    loading.value = false
  }
}

async function loadSectDetail() {
  const res: any = await getSectInfo(sect.value._id)
  sectDetail.value = res.data?.sect
  members.value = res.data?.members || []
}

async function loadPendingApps() {
  try {
    const res: any = await getPendingApps(sect.value._id)
    pendingApps.value = res.data?.applicants || []
  } catch { /* ignore */ }
}

function isLeader() {
  return sect.value?.role === 'leader'
}

function roleLabel(role: string) {
  const map: Record<string, string> = { leader: '宗主', elder: '长老', elite: '精英', member: '成员' }
  return map[role] || role
}

// ─── 审批 ─────────────────────────────────────────
async function handleApprove(characterId: string) {
  try {
    await approveJoin(sect.value._id, characterId)
    ui.showToast('已批准', 'success')
    await loadPendingApps()
    await loadSectDetail()
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '操作失败', 'error')
  }
}

// ─── 任免 ─────────────────────────────────────────
async function handleAppoint(characterId: string, role: string) {
  try {
    await appointRole(sect.value._id, characterId, role)
    ui.showToast('任命成功', 'success')
    await loadSectDetail()
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '操作失败', 'error')
  }
}

// ─── 踢出 ─────────────────────────────────────────
async function handleKick(characterId: string) {
  if (!confirm('确定要踢出该成员吗？')) return
  try {
    await kickMember(sect.value._id, characterId)
    ui.showToast('已踢出', 'info')
    await loadSectDetail()
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '操作失败', 'error')
  }
}

// ─── 转让宗主 ─────────────────────────────────────
async function handleTransfer() {
  if (!transferTarget.value) return
  try {
    await transferLeader(sect.value._id, transferTarget.value)
    ui.showToast('转让成功', 'success')
    showTransferModal.value = false
    await loadData()
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '转让失败', 'error')
  }
}

// ─── 解散宗门 ─────────────────────────────────────
async function handleDismiss() {
  try {
    await dismissSect(sect.value._id)
    ui.showToast('宗门已解散', 'info')
    router.push('/sect')
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '解散失败', 'error')
  }
}

// ─── 升级宗门 ─────────────────────────────────────
async function handleUpgradeSect() {
  try {
    const res: any = await upgradeSect(sect.value._id)
    ui.showToast(`升级成功 · Lv.${res.data?.level}`, 'success')
    await loadSectDetail()
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '升级失败', 'error')
  }
}

// ─── 设施升级 ─────────────────────────────────────
async function handleUpgradeFacility(facility: string) {
  try {
    const names: Record<string, string> = { spiritualVein: '灵脉', guardianArray: '护山大阵', scripturePavilion: '藏经阁' }
    await upgradeFacility(sect.value._id, facility)
    ui.showToast(`${names[facility] || facility}升级成功`, 'success')
    await loadSectDetail()
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '升级失败', 'error')
  }
}

// ─── 宣言 ─────────────────────────────────────────
async function handleSaveDeclaration() {
  try {
    await updateDeclaration(sect.value._id, declarationText.value)
    ui.showToast('宣言已更新', 'success')
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '保存失败', 'error')
  }
}

// ─── 加入模式 ─────────────────────────────────────
async function handleToggleJoinMode() {
  try {
    const res: any = await toggleJoinMode(sect.value._id)
    ui.showToast(`已切换为${res.data?.joinMode === 'direct' ? '直接加入' : '需审批'}`, 'success')
    await loadSectDetail()
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '切换失败', 'error')
  }
}
</script>

<template>
  <div class="max-w-4xl mx-auto h-full overflow-y-auto px-4 py-6">
    <div v-if="loading" class="flex items-center justify-center h-full">
      <div class="text-depth-400 text-sm animate-pulse">加载中...</div>
    </div>

    <div v-else-if="sect">
      <!-- Header -->
      <div class="flex items-center gap-2 mb-4">
        <button class="text-xs text-depth-400 hover:text-depth-200" @click="router.push('/sect')">← 返回宗门</button>
        <span class="text-depth-600">/</span>
        <span class="text-xs text-gold-400">管理 · {{ sect.name }}</span>
      </div>

      <!-- Tab nav -->
      <div class="flex gap-1 mb-4 border-b border-white/[0.04]">
        <button v-for="panel in [{id:'members',label:'成员'},{id:'apps',label:'审批'},{id:'facilities',label:'设施'},{id:'settings',label:'设置'}]"
                :key="panel.id"
                class="px-4 py-2 text-xs tracking-wider transition-colors border-b-2 -mb-[1px]"
                :class="activePanel === panel.id ? 'text-jade-400 border-jade-400' : 'text-depth-400 border-transparent hover:text-depth-200'"
                @click="activePanel = panel.id as any">
          {{ panel.label }}
          <span v-if="panel.id === 'apps' && pendingApps.length" class="ml-1 text-crimson-400">({{ pendingApps.length }})</span>
        </button>
      </div>

      <!-- ═══ Members Panel ═══ -->
      <div v-if="activePanel === 'members'" class="card p-4">
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-sm font-ink text-gold-400 tracking-wider">成员管理 ({{ members.length }})</h3>
          <div class="text-xs text-depth-400">
            长老 {{ members.filter((m: any) => m.role === 'elder').length }}
            · 精英 {{ members.filter((m: any) => m.role === 'elite').length }}
          </div>
        </div>
        <div class="space-y-1">
          <div v-for="m in members" :key="m.characterId"
               class="flex items-center justify-between py-2 px-3 rounded text-xs hover:bg-white/[0.02]">
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-2 h-2 rounded-full shrink-0"
                    :class="m.isOnline ? 'bg-jade-400' : 'bg-depth-600'"></span>
              <span class="font-medium text-depth-200 truncate">{{ m.name }}</span>
              <span class="text-gold-400/70 text-[10px] px-1.5 py-0.5 rounded bg-gold-400/5">{{ roleLabel(m.role) }}</span>
              <span class="text-depth-500 text-[10px] hidden sm:inline">{{ m.realm }}</span>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="text-depth-400 text-[10px]">{{ formatNumber(m.contribution) }}</span>
              <!-- Role management (leader can promote to elder/elite) -->
              <div v-if="isLeader() && m.role !== 'leader'" class="flex gap-1">
                <select @change="handleAppoint(m.characterId, ($event.target as HTMLSelectElement).value)"
                        class="bg-depth-800 border border-white/[0.06] rounded text-[10px] px-1 py-0.5 text-depth-300">
                  <option value="" disabled selected>任免</option>
                  <option v-if="m.role !== 'elder'" value="elder">长老</option>
                  <option v-if="m.role !== 'elite'" value="elite">精英</option>
                  <option v-if="m.role !== 'member'" value="member">成员</option>
                </select>
              </div>
              <!-- Transfer leader (leader only) -->
              <button v-if="isLeader() && m.role === 'elder'"
                      class="text-gold-400/60 hover:text-gold-400 text-[10px]"
                      @click="transferTarget = m.characterId; showTransferModal = true">
                转让
              </button>
              <!-- Kick (can't kick leader or same rank) -->
              <button v-if="m.role !== 'leader' && (isLeader() || (sect.role === 'elder' && (m.role === 'member' || m.role === 'elite')))"
                      class="text-crimson-400/50 hover:text-crimson-400 text-[10px] ml-1"
                      @click="handleKick(m.characterId)">
                踢出
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- ═══ Pending Apps Panel ═══ -->
      <div v-if="activePanel === 'apps'" class="card p-4">
        <h3 class="text-sm font-ink text-gold-400 mb-3 tracking-wider">待审批申请</h3>
        <div v-if="pendingApps.length === 0" class="text-xs text-depth-500 text-center py-6">暂无待审批申请</div>
        <div v-else class="space-y-2">
          <div v-for="app in pendingApps" :key="app._id"
               class="flex items-center justify-between py-2 px-3 rounded bg-depth-800/30 text-xs">
            <div>
              <span class="font-medium text-depth-200">{{ app.name }}</span>
              <span class="text-depth-500 ml-2">{{ app.realm }}</span>
              <span class="text-depth-500 ml-2">战力 {{ formatNumber(app.totalPower || 0) }}</span>
            </div>
            <button class="btn-primary text-[10px] px-3 py-1" @click="handleApprove(app._id)">
              批准
            </button>
          </div>
        </div>
      </div>

      <!-- ═══ Facilities Panel ═══ -->
      <div v-if="activePanel === 'facilities'" class="space-y-3">
        <div class="card p-4">
          <h3 class="text-sm font-ink text-gold-400 mb-3 tracking-wider">宗门升级</h3>
          <div class="flex items-center justify-between">
            <div class="text-xs text-depth-400">
              当前等级：<span class="text-gold-400 font-bold">Lv.{{ sectDetail?.level || 1 }}</span>
              <span v-if="sectDetail && sectDetail.level < 10" class="ml-2">
                所需：经验 {{ sectDetail?.exp || 0 }}/{{ [1000,3000,8000,20000,50000,120000,300000,600000,1000000][sectDetail?.level - 1] || 'MAX' }}
                · 灵石 {{ sectDetail?.spiritStones || 0 }}/{{ [5000,15000,40000,100000,250000,500000,1000000,2000000,5000000][sectDetail?.level - 1] || 'MAX' }}
              </span>
            </div>
            <button v-if="sectDetail && sectDetail.level < 10"
                    class="btn-gold text-xs px-4 py-1.5" @click="handleUpgradeSect">
              升级
            </button>
            <span v-else class="text-xs text-jade-400">已达最大等级</span>
          </div>
        </div>

        <div class="card p-4">
          <h3 class="text-sm font-ink text-gold-400 mb-3 tracking-wider">设施升级</h3>
          <div class="space-y-3">
            <!-- 灵脉 -->
            <div class="flex items-center justify-between py-2 px-3 rounded bg-depth-800/30 text-xs">
              <div>
                <span class="text-jade-400 font-medium">灵脉</span>
                <span class="text-depth-400 ml-2">Lv.{{ sectDetail?.facilities?.spiritualVein || 1 }}</span>
                <span class="text-depth-500 ml-2">修炼速率 +{{ ((sectDetail?.facilities?.spiritualVein || 1) * 10) }}%</span>
              </div>
              <button v-if="(sectDetail?.facilities?.spiritualVein || 1) < 10 && (sectDetail?.facilities?.spiritualVein || 1) < (sectDetail?.level || 1)"
                      class="btn-secondary text-[10px] px-3 py-1"
                      @click="handleUpgradeFacility('spiritualVein')">
                升级 ({{ ((sectDetail?.facilities?.spiritualVein || 1) * 5000 + 5000) }}灵石)
              </button>
              <span v-else class="text-depth-500 text-[10px]">已达上限</span>
            </div>
            <!-- 藏经阁 -->
            <div class="flex items-center justify-between py-2 px-3 rounded bg-depth-800/30 text-xs">
              <div>
                <span class="text-gold-400 font-medium">藏经阁</span>
                <span class="text-depth-400 ml-2">Lv.{{ sectDetail?.facilities?.scripturePavilion || 1 }}</span>
                <span class="text-depth-500 ml-2">功法品质提升</span>
              </div>
              <button v-if="(sectDetail?.facilities?.scripturePavilion || 1) < 10 && (sectDetail?.facilities?.scripturePavilion || 1) < (sectDetail?.level || 1)"
                      class="btn-secondary text-[10px] px-3 py-1"
                      @click="handleUpgradeFacility('scripturePavilion')">
                升级 ({{ ((sectDetail?.facilities?.scripturePavilion || 1) * 5000 + 5000) }}灵石)
              </button>
              <span v-else class="text-depth-500 text-[10px]">已达上限</span>
            </div>
            <!-- 护山大阵 -->
            <div class="flex items-center justify-between py-2 px-3 rounded bg-depth-800/30 text-xs">
              <div>
                <span class="text-gold-400 font-medium">护山大阵</span>
                <span class="text-depth-400 ml-2">Lv.{{ sectDetail?.facilities?.guardianArray || 1 }}</span>
                <span class="text-depth-500 ml-2">全属性 +{{ ((sectDetail?.facilities?.guardianArray || 1) * 2) }}%</span>
              </div>
              <button v-if="(sectDetail?.facilities?.guardianArray || 1) < 10 && (sectDetail?.facilities?.guardianArray || 1) < (sectDetail?.level || 1)"
                      class="btn-secondary text-[10px] px-3 py-1"
                      @click="handleUpgradeFacility('guardianArray')">
                升级 ({{ ((sectDetail?.facilities?.guardianArray || 1) * 5000 + 5000) }}灵石)
              </button>
              <span v-else class="text-depth-500 text-[10px]">已达上限</span>
            </div>
          </div>
        </div>
      </div>

      <!-- ═══ Settings Panel ═══ -->
      <div v-if="activePanel === 'settings'" class="space-y-3">
        <div class="card p-4">
          <h3 class="text-sm font-ink text-gold-400 mb-3 tracking-wider">宗门宣言</h3>
          <textarea v-model="declarationText"
                    maxlength="100"
                    rows="3"
                    class="w-full bg-depth-800 border border-white/[0.08] rounded-lg px-4 py-2.5 text-sm text-depth-200 placeholder:text-depth-500 focus:outline-none focus:border-gold-400/30 resize-none mb-3"></textarea>
          <div class="text-right">
            <span class="text-[10px] text-depth-500 mr-2">{{ declarationText.length }}/100</span>
            <button class="btn-gold text-xs px-4 py-1.5" @click="handleSaveDeclaration">保存</button>
          </div>
        </div>

        <div class="card p-4">
          <h3 class="text-sm font-ink text-gold-400 mb-3 tracking-wider">加入模式</h3>
          <div class="flex items-center justify-between">
            <span class="text-xs text-depth-400">
              当前：{{ sectDetail?.joinMode === 'direct' ? '直接加入' : '需审批' }}
            </span>
            <button class="btn-secondary text-xs px-4 py-1.5" @click="handleToggleJoinMode">
              切换为{{ sectDetail?.joinMode === 'direct' ? '需审批' : '直接加入' }}
            </button>
          </div>
        </div>

        <div v-if="isLeader()" class="card p-4 border-crimson-400/20">
          <h3 class="text-sm font-ink text-crimson-400 mb-3 tracking-wider">危险操作</h3>
          <div class="flex gap-3">
            <button class="text-xs px-4 py-2 rounded-lg border border-crimson-400/30 text-crimson-400 hover:bg-crimson-400/10 transition-all"
                    @click="showDismissConfirm = true">
              解散宗门
            </button>
          </div>
        </div>
      </div>

      <!-- Transfer Modal -->
      <Teleport to="body">
        <div v-if="showTransferModal"
             class="fixed inset-0 z-50 flex items-center justify-center p-4"
             style="background: rgba(5,5,8,0.85)">
          <div class="card card-gold w-full max-w-sm mx-auto p-6 animate-fade-in">
            <h2 class="text-lg font-ink font-bold text-gold-400 mb-1 text-center tracking-wider">转让宗主</h2>
            <div class="divider-gold mb-5"></div>
            <p class="text-xs text-depth-400 mb-4 text-center">确定将宗门转让给该长老吗？</p>
            <div class="flex gap-3">
              <button class="btn-gold flex-1 py-3 tracking-wider" @click="handleTransfer">确认转让</button>
              <button class="btn-secondary flex-1 py-3" @click="showTransferModal = false">取消</button>
            </div>
          </div>
        </div>
      </Teleport>

      <!-- Dismiss Confirm -->
      <Teleport to="body">
        <div v-if="showDismissConfirm"
             class="fixed inset-0 z-50 flex items-center justify-center p-4"
             style="background: rgba(5,5,8,0.85)">
          <div class="card w-full max-w-sm mx-auto p-6 animate-fade-in border-crimson-400/30">
            <h2 class="text-lg font-ink font-bold text-crimson-400 mb-1 text-center tracking-wider">解散宗门</h2>
            <div class="h-px bg-crimson-400/20 my-4"></div>
            <p class="text-xs text-depth-400 mb-4 text-center">
              确定要解散宗门吗？此操作不可撤销，所有宗门灵石储备将消失。
            </p>
            <div class="flex gap-3">
              <button class="flex-1 py-3 tracking-wider text-sm rounded-lg border border-crimson-400/40 text-crimson-400 hover:bg-crimson-400/10 transition-all"
                      @click="handleDismiss">确认解散</button>
              <button class="btn-secondary flex-1 py-3" @click="showDismissConfirm = false">取消</button>
            </div>
          </div>
        </div>
      </Teleport>
    </div>
  </div>
</template>
