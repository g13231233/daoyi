<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { getMaps, getCurrentTeam, createTeam, leaveTeam, listTeams, joinTeam, getMapMonsters, getHeavenBossCurrent, getHeavenBossBattleRecord } from '../services/gameApi'
import { getSocket } from '../services/socket'
import { QUALITY_HEX, qualityTextStyle, MAP_NAMES } from '../utils/constants'
import PlayerInfoModal from '../components/PlayerInfoModal.vue'

const router = useRouter()
const route = useRoute()
const characterStore = useCharacterStore()
const ui = useUiStore()
const maps = ref<any[]>([])
const loading = ref(false)
const realmOrder = ['练气','筑基','金丹','元婴','化神','炼虚','合体','大乘','渡劫','仙尊','圣尊','道尊']
const currentRealmIndex = computed(() => realmOrder.indexOf(characterStore.character?.realm||'练气'))

const normalMaps = computed(() => maps.value.filter(m => m.type === '凡间'))
const heavenMaps = computed(() => maps.value.filter(m => m.type === '仙界'))

// Map detail (inline)
const poolTab = ref<'normal' | 'heaven'>('normal')
const selectedMap = ref<any>(null)
const detailTab = ref<'monsters' | 'drops'>('monsters')
const mapMonsters = ref<any[]>([])
const loadingMonsters = ref(false)

// Monster detail popup
const monsterDetail = ref<any>(null)
const monsterDetailTab = ref<'attributes' | 'drops'>('attributes')

function openMonsterDetail(m: any) {
  monsterDetail.value = m
  monsterDetailTab.value = 'attributes'
}
function closeMonsterDetail() {
  monsterDetail.value = null
}

// Team
const currentTeam = ref<any>(null)
const showTeamPanel = ref(false)
const showTeamList = ref(false)
const availableTeams = ref<any[]>([])
const selectedMapId = ref(0)
const battleResult = ref<any>(null)

// Heaven Boss
const heavenBoss = ref<any>(null)
const loadingBoss = ref(false)
const showBossDetail = ref(false)
const bossDetailTab = ref<'info' | 'drops' | 'record'>('info')
const bossCooldown = ref(0)
let bossCooldownTimer: ReturnType<typeof setInterval> | null = null
const battleRecord = ref<any>(null)
const loadingRecord = ref(false)

async function fetchBattleRecord() {
  if (loadingRecord.value) return
  loadingRecord.value = true
  try {
    const r: any = await getHeavenBossBattleRecord()
    if (r.code === 0) {
      battleRecord.value = r.data
    }
  } catch {
    // silently fail
  } finally {
    loadingRecord.value = false
  }
}
const dropItems = computed(() => {
  if (!battleResult.value?.rewards?.items) return []
  return battleResult.value.rewards.items.filter((i: any) => i.type !== 'spiritStones')
})
const joiningTeamId = ref<string | null>(null)
const viewingCharacterId = ref<string | null>(null)

const bossCooldownText = computed(() => {
  if (bossCooldown.value <= 0) return ''
  const m = Math.floor(bossCooldown.value / 60)
  const s = bossCooldown.value % 60
  return `${m}:${s.toString().padStart(2, '0')}`
})

function startBossCooldownTimer() {
  stopBossCooldownTimer()
  bossCooldownTimer = setInterval(() => {
    if (!heavenBoss.value?.defeated || !heavenBoss.value?.defeatedAt) {
      bossCooldown.value = 0
      return
    }
    const elapsed = Date.now() - heavenBoss.value.defeatedAt
    const remaining = Math.max(0, Math.ceil((60000 - elapsed) / 1000))
    bossCooldown.value = remaining
    if (remaining <= 0) {
      stopBossCooldownTimer()
      loadHeavenBoss() // refresh to get new boss
    }
  }, 1000)
}

function stopBossCooldownTimer() {
  if (bossCooldownTimer !== null) {
    clearInterval(bossCooldownTimer)
    bossCooldownTimer = null
  }
}

// ── Heaven Boss ──
async function loadHeavenBoss() {
  loadingBoss.value = true
  try {
    const r: any = await getHeavenBossCurrent()
    if (r.code === 0 && r.data) {
      heavenBoss.value = r.data
      if (r.data.defeated && r.data.defeatedAt) {
        startBossCooldownTimer()
      }
    }
  } catch { /* ignore */ }
  finally { loadingBoss.value = false }
}

function openBossDetail() {
  showBossDetail.value = true
  bossDetailTab.value = 'info'
}

function closeBossDetail() {
  showBossDetail.value = false
}

function switchBossTab(tab: 'info' | 'drops' | 'record') {
  bossDetailTab.value = tab
  if (tab === 'record') fetchBattleRecord()
}

function challengeBoss() {
  showBossDetail.value = false
  router.push('/heaven-boss-battle')
}

function formatAttrLabel(attr: string): string {
  const labels: Record<string, string> = {
    attack: '普攻伤害',
    skill: '技能伤害',
    defense: '防御',
    critRate: '暴击率',
    critDmg: '暴击伤害',
    dodge: '闪避',
    speed: '攻速',
    hp: '气血',
  }
  return labels[attr] || attr
}

function formatAttrValue(key: string, val: number): string {
  if (key === 'critRate' || key === 'dodge') return (val * 100).toFixed(1) + '%'
  if (key === 'critDmg') return (val * 100).toFixed(0) + '%'
  if (key === 'speed') return val.toFixed(1) + '/秒'
  return Math.floor(val).toLocaleString()
}

const bossAttrKeys = ['attack', 'skill', 'defense', 'critRate', 'critDmg', 'dodge', 'speed', 'hp']

function openMemberProfile(characterId: string) {
  viewingCharacterId.value = characterId
}
function closeMemberProfile() {
  viewingCharacterId.value = null
}
const isTeamLeader = computed(() => {
  if (!currentTeam.value || !characterStore.character) return false
  return currentTeam.value.leaderId === characterStore.character.characterId
})

const MAP_DESCRIPTIONS: Record<number, string> = {
  1: '灵雾缭绕的初生地，林中仅有低阶妖兽出没，适合初入仙途者磨练基础，猎取白色装备。',
  2: '灵气充沛的山谷，遍野生长的低阶灵药引来成群妖兽守护，专产各类白色品质丹药。',
  3: '废弃的玄铁矿脉，洞中盘踞着以矿石为食的铁甲妖兽，击杀后可获取精良的绿色装备。',
  4: '上古丹修遗留的药园，灵草化妖，专产各类绿色品质丹药。',
  5: '万丈瀑布冲刷出的深涧，水灵气浓郁，栖息着通灵水兽，出产各类蓝色装备。',
  6: '五彩丹霞笼罩的山峰，地火旺盛，引来火属性妖兽守护灵药，专产蓝色品质丹药。',
  7: '阴气森森的幽谷，煞气凝聚成魔物，此地出产上乘的紫色装备。',
  8: '传说中药神飞升前留下的秘境，藏有大量珍稀丹药，专产紫色品质丹药。',
  9: '九天雷池之下的试炼台，常年被天雷淬炼，凶险万分，出产金色装备。',
  10: '天界药师在凡间修建的行宫，藏有大量仙品丹药，专产金色品质丹药。',
  11: '远古大能陨落之地，遗迹中弥漫着苍凉的大道气息，出产红色装备。',
  12: '混沌边缘的神秘药墟，混沌初开时第一批灵药在此生长，专产红色品质丹药。',
}

const MAP_THEMES: Record<number, { char: string; color: string }> = {
  1: { char: '灵', color: '#34d399' },
  2: { char: '药', color: '#6ee7b7' },
  3: { char: '铁', color: '#d4a574' },
  4: { char: '草', color: '#4ade80' },
  5: { char: '碧', color: '#60a5fa' },
  6: { char: '丹', color: '#fb923c' },
  7: { char: '玄', color: '#c084fc' },
  8: { char: '神', color: '#f472b6' },
  9: { char: '雷', color: '#facc15' },
  10: { char: '阙', color: '#fbbf24' },
  11: { char: '古', color: '#f87171' },
  12: { char: '墟', color: '#22d3ee' },
}

function mapTheme(id: number) { return MAP_THEMES[id] || MAP_THEMES[1] }
function canChallenge(map: any) { return map.isUnlocked }

function getSlotStyle(member: any): Record<string, string> {
  if (member) {
    return member.isLeader
      ? { border: '1px solid rgba(212,165,116,0.25)', background: 'rgba(212,165,116,0.08)' }
      : { border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.03)' }
  }
  return { border: '1px dashed rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.01)' }
}

function closeDetail() {
  selectedMap.value = null
  mapMonsters.value = []
}

function handleMapClick(map: any) {
  if (selectedMap.value?.id === map.id) { closeDetail(); return }
  // Already in a team — go straight to team panel
  if (currentTeam.value) {
    closeDetail()
    showTeamPanel.value = true
    return
  }
  selectedMap.value = map
  detailTab.value = 'monsters'
  loadMapMonsters(map.id)
}

async function loadMapMonsters(mapId: number) {
  loadingMonsters.value = true
  try {
    const r: any = await getMapMonsters(mapId)
    mapMonsters.value = r.data || []
  } catch { mapMonsters.value = [] }
  finally { loadingMonsters.value = false }
}

function switchTab(tab: 'monsters' | 'drops') {
  detailTab.value = tab
  if (tab === 'monsters' && mapMonsters.value.length === 0 && selectedMap.value) {
    loadMapMonsters(selectedMap.value.id)
  }
}

function calcDropRates(map: any) {
  if (!map) return []
  const items: Array<{ type: 'section' | 'row'; label: string; rate?: string; quality?: string }> = []

  // Equipment drops (equipment maps only)
  if (map.equipDropRate && map.equipDropRate > 0) {
    items.push({ type: 'section', label: '装备掉落' })
    items.push({ type: 'row', label: '基础概率', rate: (map.equipDropRate * 100).toFixed(0) + '%' })
    if (map.qualityRatio) {
      for (const [quality, ratio] of Object.entries(map.qualityRatio)) {
        const overallRate = map.equipDropRate * (ratio as number)
        items.push({ type: 'row', label: '', rate: (overallRate * 100).toFixed(1) + '%', quality })
      }
    }
  }

  // Pill drops (pill maps only)
  if (map.pillDropRate && map.pillDropRate > 0) {
    items.push({ type: 'section', label: '丹药掉落' })
    items.push({ type: 'row', label: '基础概率', rate: (map.pillDropRate * 100).toFixed(0) + '%' })
    if (map.pillQualityRatio) {
      for (const [quality, ratio] of Object.entries(map.pillQualityRatio)) {
        const overallRate = map.pillDropRate * (ratio as number)
        items.push({ type: 'row', label: '', rate: (overallRate * 100).toFixed(1) + '%', quality })
      }
    }
  }

  // Skill drops (all maps)
  if (map.skillDropRate && map.skillDropRate > 0) {
    items.push({ type: 'section', label: '功法掉落' })
    items.push({ type: 'row', label: '基础概率', rate: (map.skillDropRate * 100).toFixed(0) + '%' })
    if (map.skillQualityRatio) {
      for (const [quality, ratio] of Object.entries(map.skillQualityRatio)) {
        const overallRate = map.skillDropRate * (ratio as number)
        items.push({ type: 'row', label: '', rate: (overallRate * 100).toFixed(1) + '%', quality })
      }
    }
  }

  items.push({ type: 'section', label: '消耗' })
  items.push({ type: 'row', label: '体力', rate: '5/次' })
  return items
}

onMounted(async () => {
  if (route.query.tab === 'heaven') {
    poolTab.value = 'heaven'
  }
  loading.value = true
  try {
    const [mapRes, teamRes]: any = await Promise.all([getMaps(), getCurrentTeam()])
    maps.value = mapRes.data
    currentTeam.value = teamRes.data
    if (currentTeam.value) showTeamPanel.value = true
  } catch (e) { console.error(e) }
  finally { loading.value = false }
  loadHeavenBoss()

  const socket = getSocket()
  if (socket) {
    socket.on('team:member_joined', (data: any) => {
      ui.showToast(`${data.member?.name || data.memberName || '新成员'} 加入了队伍`, 'info')
      loadTeam()
    })
    socket.on('team:disbanded', () => { currentTeam.value = null; showTeamPanel.value = false; ui.showToast('队伍已解散','info') })
    socket.on('team:member_left', () => { loadTeam() })
    socket.on('team:battle_result', (data: any) => {
      battleResult.value = data
      loadTeam()
      loadMaps() // Refresh map unlock states after team battle
    })
    socket.on('team:battleEnd', () => {
      loadTeam()
    })
    // Handle battle start errors — restore team panel so user sees feedback
    socket.on('error', (e: any) => {
      if (e.code === 8010 || e.code === 8004 || e.code === 7002) {
        ui.showToast(e.message, 'error')
        showTeamPanel.value = true
        loadTeam()
      }
    })
    // Navigate all team members to the real-time battle view
    let navigatingToBattle = false
    socket.on('team:battleStarted', (data: any) => {
      if (data.teamId && !navigatingToBattle && router.currentRoute.value.path !== '/team-battle/' + data.teamId) {
        navigatingToBattle = true
        currentTeam.value = null
        showTeamPanel.value = false
        router.push(`/team-battle/${data.teamId}`).finally(() => { navigatingToBattle = false })
      }
    })

    // Rejoin team room after socket reconnection (room membership lost on reconnect)
    socket.on('connect', () => {
      if (currentTeam.value) {
        socket.emit('team:create', { teamId: currentTeam.value.teamId })
      }
    })
  }

  // Join team socket room on mount (handles page refreshes)
  if (currentTeam.value) {
    getSocket()?.emit('team:create', { teamId: currentTeam.value.teamId })
  }
})

// Reload heaven boss info when switching to heaven tab
watch(poolTab, (tab) => {
  if (tab === 'heaven') {
    loadHeavenBoss()
  } else {
    stopBossCooldownTimer()
  }
})

onUnmounted(() => {
  stopBossCooldownTimer()
})


async function handleTeamCreate(mapId: number) {
  if (!characterStore.character || characterStore.character.stamina < 5) { ui.showToast('体力不足，需要5点体力', 'error'); return }
  const map = maps.value.find(m => m.id === mapId)
  if (!map?.isUnlocked) { ui.showToast('地图未解锁', 'error'); return }
  closeDetail()
  if (currentTeam.value) {
    selectedMapId.value = mapId; showTeamPanel.value = true
    return
  }
  try {
    const r: any = await createTeam(mapId)
    if (r.code !== 0) {
      ui.showToast(r.message || '创建失败', 'error')
      return
    }
    await loadTeam()
    selectedMapId.value = mapId; showTeamPanel.value = true
    ui.showToast('队伍创建成功！点击招募在世界频道喊人','success')
    getSocket()?.emit('team:create', { teamId: currentTeam.value?.teamId })
  } catch(e: any) {
    const msg = e?.response?.data?.message || ''
    if (msg.includes('已在一个队伍中')) {
      await loadTeam()
      if (currentTeam.value) { showTeamPanel.value = true; return }
    }
    ui.showToast(msg || '创建失败','error')
  }
}

async function loadTeam() {
  try { const r: any = await getCurrentTeam(); currentTeam.value = r.data } catch { currentTeam.value = null }
}
async function loadMaps() {
  try { const r: any = await getMaps(); maps.value = r.data } catch { /* ignore */ }
}

async function handleRecruit() {
  if (!currentTeam.value) return
  const mapCfg = maps.value.find(m => m.id === currentTeam.value.mapId)
  getSocket()?.emit('team:recruit', { teamId: currentTeam.value.teamId, mapName: mapCfg?.name || `地图${currentTeam.value.mapId}` })
  ui.showToast('招募信息已发送到世界频道','success')
}

async function handleLeaveTeam() {
  if (!currentTeam.value) return
  const teamId = currentTeam.value.teamId
  try {
    const r: any = await leaveTeam(teamId)
    if (r.code !== 0) { ui.showToast(r.message || '操作失败', 'error'); return }
    currentTeam.value = null; showTeamPanel.value = false
    ui.showToast(isTeamLeader.value ? '队伍已解散' : '已退出队伍', 'success')
    getSocket()?.emit('team:leave', { teamId })
  } catch(e: any) { ui.showToast(e?.response?.data?.message || '操作失败','error') }
}

async function handleStartBattle() {
  if (!currentTeam.value) return
  closeDetail()
  showTeamPanel.value = false
  const sock = getSocket()
  if (!sock) {
    ui.showToast('连接异常，请刷新页面重试', 'error')
    showTeamPanel.value = true
    return
  }
  // Ensure socket is in team room before starting battle
  sock.emit('team:create', { teamId: currentTeam.value.teamId })
  sock.emit('team:startBattle', { teamId: currentTeam.value.teamId })
}

async function showRecruitingTeams(mapId: number) {
  if (!characterStore.character || characterStore.character.stamina < 5) { ui.showToast('体力不足，需要5点体力', 'error'); return }
  const map = maps.value.find(m => m.id === mapId)
  if (!map?.isUnlocked) { ui.showToast('地图未解锁', 'error'); return }
  closeDetail(); selectedMapId.value = mapId
  try { const r: any = await listTeams(mapId); availableTeams.value = r.data || [] } catch { availableTeams.value = [] }
  showTeamList.value = true
}

async function handleJoinTeam(teamId: string) {
  if (joiningTeamId.value) return
  joiningTeamId.value = teamId
  try {
    const r: any = await joinTeam(teamId)
    if (r.code === 0) { ui.showToast('加入成功','success'); getSocket()?.emit('team:join', { teamId }); await loadTeam(); showTeamPanel.value = true; showTeamList.value = false }
  } catch(e: any) { ui.showToast(e?.response?.data?.message || '加入失败','error') }
  finally { joiningTeamId.value = null }
}
</script>

<template>
  <div class="max-w-5xl mx-auto space-y-5 pb-6">
    <!-- Team dialog (4 slots) -->
    <Teleport to="body">
      <div v-if="currentTeam && showTeamPanel" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: rgba(5,5,8,0.85)"
           @click.self="showTeamPanel = false">
        <div class="relative w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border p-5"
             style="border-color: rgba(212,165,116,0.15); background: linear-gradient(160deg, rgba(17,17,24,0.98) 0%, rgba(10,10,15,0.99) 100%);">
          <!-- Header -->
          <div class="text-center mb-4">
            <div class="text-xs text-depth-400 mb-1">
              队伍 · {{ maps.find(m => m.id === currentTeam.mapId)?.name || '' }}
            </div>
            <div v-if="currentTeam.status === 'fighting'" class="text-[10px]">
              <span class="text-jade-400/70 cursor-pointer hover:text-jade-400 transition-colors"
                    @click="router.push('/team-battle/' + currentTeam.teamId)">继续战斗 ›</span>
            </div>
            <div v-else class="text-[10px] text-depth-500">招募中</div>
          </div>
          <!-- 4 slots 2x2 grid -->
          <div class="grid grid-cols-2 gap-3 mb-4">
            <div v-for="i in 4" :key="i"
                 class="relative flex flex-col items-center justify-center text-center p-2 min-h-[100px] transition-all duration-300"
                 :style="getSlotStyle(currentTeam.members?.[i-1])">
              <template v-if="currentTeam.members?.[i-1]">
                <div v-if="currentTeam.members[i-1].isLeader"
                     class="absolute top-1 right-1 text-[9px] text-gold-500/60 tracking-wider border border-gold-400/20 px-1.5 py-0.5 rounded">
                  队长
                </div>
                <div class="text-sm font-bold truncate max-w-full cursor-pointer hover:text-jade-400 transition-colors"
                     :class="currentTeam.members[i-1].isLeader ? 'text-gold-400' : 'text-depth-100'"
                     @click.stop="openMemberProfile(currentTeam.members[i-1].id)">
                  {{ currentTeam.members[i-1].name }}
                </div>
                <div class="text-[10px] text-depth-400 mt-0.5">
                  {{ currentTeam.members[i-1].realm }}·{{ currentTeam.members[i-1].realmLevel }}
                </div>
                <!-- HP bar -->
                <div class="w-full mt-2 px-1">
                  <div class="relative w-full h-2.5 rounded-sm overflow-hidden"
                       style="background: rgba(255,255,255,0.06); border: 1px solid rgba(220,76,60,0.15);">
                    <div class="absolute inset-0 transition-all duration-300 rounded-sm"
                         :style="{
                           width: Math.min(100, Math.max(0, (currentTeam.members[i-1].currentHp / Math.max(1, currentTeam.members[i-1].maxHp)) * 100)) + '%',
                           background: 'linear-gradient(90deg, #b03020, #dc4c3c)',
                         }"></div>
                    <span class="absolute inset-0 flex items-center justify-center text-[8px] font-bold text-white/90"
                          style="text-shadow: 0 1px 2px rgba(0,0,0,0.8); line-height: 1;">
                      {{ Math.max(0, Math.floor(currentTeam.members[i-1].currentHp)) }} / {{ currentTeam.members[i-1].maxHp }}
                    </span>
                  </div>
                </div>
              </template>
              <template v-else>
                <div class="text-xs text-depth-500">—</div>
                <div class="text-[10px] text-depth-600 mt-1">等待有缘人</div>
              </template>
            </div>
          </div>
          <!-- Actions -->
          <div v-if="currentTeam.status === 'recruiting'" class="flex gap-2">
            <button class="flex-1 py-2 text-xs rounded transition-colors"
                    style="background: rgba(212,165,116,0.1); border: 1px solid rgba(212,165,116,0.15); color: #d4a574;"
                    @click="handleRecruit">招募</button>
            <button v-if="isTeamLeader" class="flex-1 py-2 text-xs rounded transition-colors"
                    style="background: rgba(110,231,183,0.1); border: 1px solid rgba(110,231,183,0.15); color: #6ee7b7;"
                    @click="handleStartBattle">开始</button>
            <button class="flex-1 py-2 text-xs rounded transition-colors"
                    :style="{
                      background: isTeamLeader ? 'rgba(248,113,113,0.1)' : 'rgba(255,255,255,0.04)',
                      border: '1px solid ' + (isTeamLeader ? 'rgba(248,113,113,0.2)' : 'rgba(255,255,255,0.06)'),
                      color: isTeamLeader ? '#f87171' : '#a8a5a0',
                    }"
                    @click="handleLeaveTeam">{{ isTeamLeader ? '解散' : '退出' }}</button>
          </div>
          <div v-else class="flex gap-2">
            <button class="flex-1 py-2 text-xs rounded transition-colors"
                    style="background: rgba(110,231,183,0.12); border: 1px solid rgba(110,231,183,0.2); color: #6ee7b7;"
                    @click="router.push('/team-battle/' + currentTeam.teamId)">继续战斗</button>
            <button class="flex-1 py-2 text-xs rounded transition-colors"
                    :style="{
                      background: isTeamLeader ? 'rgba(248,113,113,0.1)' : 'rgba(255,255,255,0.04)',
                      border: '1px solid ' + (isTeamLeader ? 'rgba(248,113,113,0.2)' : 'rgba(255,255,255,0.06)'),
                      color: isTeamLeader ? '#f87171' : '#a8a5a0',
                    }"
                    @click="handleLeaveTeam">{{ isTeamLeader ? '解散' : '退出' }}</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Header -->
    <div class="flex items-center gap-3 animate-fade-in">
      <h1 class="text-xl font-ink font-bold text-gold-400">地 图</h1>
      <span class="text-xs text-depth-400">选择挑战区域</span>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <span class="text-depth-400 text-sm animate-breathe">加载中...</span>
    </div>

    <template v-else>
      <!-- Tab bar -->
      <div class="flex gap-0 border-b border-white/[0.06]">
        <button class="text-xs pb-2.5 mr-6 font-medium transition-colors relative"
                :class="poolTab === 'normal' ? 'text-depth-100' : 'text-depth-400 hover:text-depth-200'"
                @click="poolTab = 'normal'">
          凡间
          <span v-if="poolTab === 'normal'" class="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style="background: #6ee7b7"></span>
        </button>
        <button class="text-xs pb-2.5 font-medium transition-colors relative"
                :class="poolTab === 'heaven' ? 'text-depth-100' : 'text-depth-400 hover:text-depth-200'"
                @click="poolTab = 'heaven'">
          仙界
          <span v-if="poolTab === 'heaven'" class="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style="background: #d4a574"></span>
        </button>
      </div>

      <!-- 凡间 list -->
      <div v-if="poolTab === 'normal'" class="space-y-2 animate-fade-in">
        <div class="flex items-center gap-2 text-[10px] text-depth-400 mb-1">
          <span class="text-jade-400 font-medium">{{ normalMaps.filter(m => canChallenge(m)).length }}/{{ normalMaps.length }}</span>
          <span>已解锁 · 练气 → 道尊</span>
        </div>
        <div v-for="map in normalMaps" :key="map.id"
             class="group cursor-pointer rounded-lg border transition-all duration-200 flex items-center gap-4 px-4 py-3"
             :class="selectedMap?.id === map.id
               ? 'border-jade-400/25 bg-jade-400/05'
               : 'border-white/[0.06] hover:border-white/[0.12] hover:bg-white/[0.02]'"
             @click="handleMapClick(map)">
          <!-- Theme icon -->
          <div class="w-10 h-10 rounded-lg flex items-center justify-center text-base font-bold shrink-0 border"
               :style="{
                 borderColor: canChallenge(map) ? mapTheme(map.id).color + '33' : 'rgba(255,255,255,0.06)',
                 background: canChallenge(map) ? mapTheme(map.id).color + '12' : 'rgba(255,255,255,0.02)',
                 color: canChallenge(map) ? mapTheme(map.id).color : '#555',
               }">
            {{ mapTheme(map.id).char }}
          </div>
          <!-- Info -->
          <div class="flex-1 min-w-0">
            <div class="text-sm font-medium" :class="canChallenge(map) ? 'text-depth-100' : 'text-depth-500'">{{ map.name }}</div>
            <div class="text-[10px] text-depth-400 mt-0.5">×{{ map.monsterCount }} 怪物 · {{ map.unlockRealm }}</div>
          </div>
          <!-- Lock / Arrow -->
          <div v-if="!canChallenge(map)" class="shrink-0 flex items-center gap-1.5 text-depth-500">
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            <span class="text-[10px]">{{ map.unlockRealm }}</span>
          </div>
          <div v-else class="shrink-0 text-depth-400 group-hover:text-depth-200 transition-colors">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
          </div>
        </div>
      </div>

      <!-- 仙界 · 世界首领 -->
      <div v-if="poolTab === 'heaven'" class="animate-fade-in">
        <!-- Loading -->
        <div v-if="loadingBoss" class="flex items-center justify-center py-16">
          <span class="text-depth-400 text-sm animate-breathe">探测仙界气息...</span>
        </div>

        <template v-else-if="heavenBoss">
          <!-- Boss status badge -->
          <div class="flex items-center gap-2 text-[10px] text-depth-400 mb-3">
            <span v-if="heavenBoss.defeated" class="text-crimson-400/60">首领已被讨伐</span>
            <span v-else class="text-jade-400/60">首领降临，速去讨伐</span>
            <span class="text-depth-500">· {{ heavenBoss.tier }}</span>
          </div>

          <!-- Boss card (like map card) -->
          <div class="group cursor-pointer rounded-lg border transition-all duration-200 flex items-center gap-4 px-4 py-3 border-gold-400/15 hover:border-gold-400/25 bg-gold-400/05 hover:bg-gold-400/08"
               @click="openBossDetail">
            <!-- Boss icon -->
            <div class="w-10 h-10 rounded-lg flex items-center justify-center text-base font-bold shrink-0 border"
                 :style="{ borderColor: heavenBoss.defeated ? 'rgba(100,100,100,0.3)' : 'rgba(212,165,116,0.3)',
                           background: heavenBoss.defeated ? 'rgba(100,100,100,0.1)' : 'rgba(212,165,116,0.12)',
                           color: heavenBoss.defeated ? '#666' : '#d4a574' }">
              {{ heavenBoss.name?.charAt(0) || '?' }}
            </div>
            <!-- Info -->
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2">
                <div class="text-sm font-medium truncate" :class="heavenBoss.defeated ? 'text-depth-500' : 'text-depth-100'">
                  {{ heavenBoss.name }}
                </div>
                <template v-if="heavenBoss.defeated">
                  <span class="text-[10px] text-crimson-400/60 shrink-0">
                    <template v-if="bossCooldown > 0">刷新倒计时 {{ bossCooldownText }} · {{ heavenBoss.tier }}</template>
                    <template v-else>刷新中...</template>
                  </span>
                </template>
                <div v-else class="text-[10px] text-depth-400 shrink-0">
                  <span class="text-jade-400/70">▸</span> 正在讨伐 {{ heavenBoss.participantCount || 0 }} 人
                </div>
              </div>
            </div>
            <!-- Progress / Arrow -->
            <div class="shrink-0 flex items-center gap-3">
              <div v-if="!heavenBoss.defeated" class="flex items-center gap-2">
                <span class="text-[10px] text-depth-500 whitespace-nowrap">HP：{{ Math.max(0, 100 - (heavenBoss.progress || 0)).toFixed(0) }}%</span>
              </div>
              <svg class="w-4 h-4 text-depth-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </div>
          </div>

          <!-- Battle record / hint -->
          <div v-if="heavenBoss.wonBy" class="mt-3 text-[10px] text-depth-500 text-center">
            已被 <span class="text-gold-500/60">{{ heavenBoss.wonBy }}</span> 讨伐 · 新首领已刷新
          </div>
        </template>

        <!-- No boss data -->
        <div v-else class="flex flex-col items-center justify-center py-16 text-center">
          <div class="text-2xl mb-3 opacity-20">🏔</div>
          <p class="text-sm text-depth-400 mb-1">仙界深处</p>
          <p class="text-xs text-depth-500">混沌之气尚未凝聚，请耐心等待</p>
        </div>
      </div>

      <!-- ======== Map detail dialog ======== -->
      <Teleport to="body">
        <div v-if="selectedMap" class="fixed inset-0 z-50 flex items-center justify-center p-4"
             style="background: rgba(5,5,8,0.88)"
             @click.self="closeDetail">
          <div class="relative w-full max-w-lg animate-fade-in overflow-hidden rounded-lg border"
               :style="{
                 borderColor: (selectedMap.type === '仙界' ? 'rgba(212,165,116,0.15)' : 'rgba(255,255,255,0.06)'),
                 background: 'linear-gradient(160deg, rgba(17,17,24,0.98) 0%, rgba(10,10,15,0.99) 100%)',
               }">
            <!-- Colored top accent -->
            <div class="h-0.5" :style="{ background: mapTheme(selectedMap.id).color }"></div>

            <div class="p-5">
              <!-- Header row -->
              <div class="flex items-start justify-between mb-4">
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 rounded-lg flex items-center justify-center text-base font-bold border"
                       :style="{ borderColor: mapTheme(selectedMap.id).color + '44', background: mapTheme(selectedMap.id).color + '15', color: mapTheme(selectedMap.id).color }">
                    {{ mapTheme(selectedMap.id).char }}
                  </div>
                  <div>
                    <h3 class="text-sm font-bold text-depth-100">{{ selectedMap.name }}</h3>
                    <div class="flex items-center gap-3 text-[10px] text-depth-400 mt-0.5">
                      <span>{{ selectedMap.type }}</span>
                      <span>×{{ selectedMap.monsterCount }} 怪物</span>
                      <span :class="canChallenge(selectedMap) ? 'text-jade-400' : 'text-crimson-400'">
                        {{ selectedMap.unlockRealm }}{{ canChallenge(selectedMap) ? ' ✓' : '' }}
                      </span>
                    </div>
                  </div>
                </div>
                <button class="w-6 h-6 rounded flex items-center justify-center text-depth-400 hover:text-depth-200 hover:bg-white/[0.05] transition-colors" @click="closeDetail">
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>

              <!-- Description -->
              <p class="text-xs text-depth-300 leading-relaxed mb-4">{{ MAP_DESCRIPTIONS[selectedMap.id] || `${selectedMap.name}，${selectedMap.type}区域。` }}</p>

              <!-- Tabs -->
              <div class="flex gap-0 border-b border-white/[0.06] mb-4">
                <button class="text-[11px] pb-2.5 mr-5 font-medium transition-colors relative"
                        :class="detailTab === 'monsters' ? 'text-depth-100' : 'text-depth-400 hover:text-depth-200'"
                        @click="switchTab('monsters')">
                  怪物
                  <span v-if="detailTab === 'monsters'" class="absolute bottom-0 left-0 right-0 h-0.5 rounded-full"
                        :style="{ background: mapTheme(selectedMap.id).color }"></span>
                </button>
                <button class="text-[11px] pb-2.5 font-medium transition-colors relative"
                        :class="detailTab === 'drops' ? 'text-depth-100' : 'text-depth-400 hover:text-depth-200'"
                        @click="switchTab('drops')">
                  掉落
                  <span v-if="detailTab === 'drops'" class="absolute bottom-0 left-0 right-0 h-0.5 rounded-full"
                        :style="{ background: mapTheme(selectedMap.id).color }"></span>
                </button>
              </div>

              <!-- Monsters tab -->
              <div v-if="detailTab === 'monsters'" class="max-h-56 overflow-y-auto scroll-container -mx-1 px-1">
                <div v-if="loadingMonsters" class="text-xs text-depth-400 text-center py-6">加载中...</div>
                <div v-else-if="mapMonsters.length === 0" class="text-xs text-depth-400 text-center py-6">暂无怪物数据</div>
                <div v-else class="space-y-2">
                  <div v-for="m in mapMonsters" :key="m.id"
                       class="rounded-lg p-3 cursor-pointer transition-all duration-200 hover:bg-white/[0.05]"
                       style="background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.04)"
                       @click="openMonsterDetail(m)">
                    <div class="flex items-center justify-between mb-2">
                      <span class="text-sm font-bold text-depth-100">{{ m.name }}</span>
                      <svg class="w-3.5 h-3.5 text-depth-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
                    </div>
                    <div>
                      <div class="flex items-center justify-between text-[10px] mb-0.5">
                        <span class="text-crimson-400/70">HP</span>
                        <span class="text-depth-400">{{ m.hp }}</span>
                      </div>
                      <div class="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                        <div class="h-full rounded-full bg-gradient-to-r from-crimson-500 to-red-400" style="width:100%"></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Drops tab -->
              <div v-if="detailTab === 'drops'" class="max-h-56 overflow-y-auto scroll-container -mx-1 px-1">
                <div class="space-y-2 py-2">
                  <template v-for="(item, idx) in calcDropRates(selectedMap)" :key="idx">
                    <div v-if="item.type === 'section'"
                         class="flex items-center gap-2 pt-2 pb-1" :class="{ 'mt-1': idx > 0 }">
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                      <span class="text-[10px] font-bold tracking-wider text-depth-400">{{ item.label }}</span>
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                    </div>
                    <div v-else-if="item.quality"
                         class="flex items-center justify-between py-1 px-2 rounded ml-3" style="background:rgba(255,255,255,0.01)">
                      <span class="text-xs" :style="qualityTextStyle(item.quality)">{{ item.quality }}</span>
                      <span class="text-xs font-bold text-jade-400">{{ item.rate }}</span>
                    </div>
                    <div v-else
                         class="flex items-center justify-between py-1 px-2 rounded" style="background:rgba(255,255,255,0.015)">
                      <span class="text-xs text-depth-200">{{ item.label }}</span>
                      <span class="text-xs font-bold text-jade-400">{{ item.rate }}</span>
                    </div>
                  </template>
                </div>
              </div>
            </div>

            <!-- Action buttons -->
            <div class="px-5 pb-5 pt-1 flex gap-2">
              <button class="flex-1 py-2 text-sm font-medium rounded-lg transition-all duration-200"
                      :class="selectedMap.isUnlocked && (characterStore.character?.stamina || 0) >= 5
                        ? 'bg-white/[0.04] text-depth-200 border border-white/[0.06] hover:bg-white/[0.08]'
                        : 'bg-white/[0.04] text-depth-500 border border-white/[0.06] cursor-not-allowed opacity-40'"
                      :disabled="!selectedMap.isUnlocked || (characterStore.character?.stamina || 0) < 5"
                      @click="handleTeamCreate(selectedMap.id)">
                创建队伍
              </button>
              <button class="flex-1 py-2 text-sm font-medium rounded-lg transition-all duration-200"
                      :class="selectedMap.isUnlocked && (characterStore.character?.stamina || 0) >= 5
                        ? 'bg-white/[0.04] text-depth-200 border border-white/[0.06] hover:bg-white/[0.08]'
                        : 'bg-white/[0.04] text-depth-500 border border-white/[0.06] cursor-not-allowed opacity-40'"
                      :disabled="!selectedMap.isUnlocked || (characterStore.character?.stamina || 0) < 5"
                      @click="showRecruitingTeams(selectedMap.id)">
                加入队伍
              </button>
            </div>
          </div>
        </div>
      </Teleport>

      <!-- ======== Monster detail popup ======== -->
      <Teleport to="body">
        <div v-if="monsterDetail" class="fixed inset-0 z-[60] flex items-center justify-center p-4"
             style="background: rgba(5,5,8,0.85)" @click.self="closeMonsterDetail">
          <div class="w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
               :style="{ background: 'linear-gradient(160deg, rgba(17,17,24,0.98) 0%, rgba(10,10,15,0.99) 100%)' }"
               @click.stop>
            <div class="p-5">
              <!-- Header -->
              <div class="flex items-start justify-between mb-3">
                <div class="flex items-center gap-3">
                  <span class="text-2xl">{{ monsterDetail.name.charAt(0) }}</span>
                  <div>
                    <div class="text-sm font-bold text-depth-100">{{ monsterDetail.name }}</div>
                  </div>
                </div>
                <button class="w-6 h-6 flex items-center justify-center text-depth-400 hover:text-depth-200"
                        @click="closeMonsterDetail">✕</button>
              </div>

              <!-- Tabs -->
              <div class="flex gap-0 border-b border-white/[0.06] mb-3">
                <button class="text-[11px] pb-2 mr-5 font-medium transition-colors relative"
                        :class="monsterDetailTab === 'attributes' ? 'text-depth-100' : 'text-depth-400 hover:text-depth-200'"
                        @click="monsterDetailTab = 'attributes'">
                  怪物属性
                  <span v-if="monsterDetailTab === 'attributes'" class="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-jade-400"></span>
                </button>
                <button class="text-[11px] pb-2 font-medium transition-colors relative"
                        :class="monsterDetailTab === 'drops' ? 'text-depth-100' : 'text-depth-400 hover:text-depth-200'"
                        @click="monsterDetailTab = 'drops'">
                  掉落物
                  <span v-if="monsterDetailTab === 'drops'" class="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-jade-400"></span>
                </button>
              </div>

              <!-- Attributes tab -->
              <div v-if="monsterDetailTab === 'attributes'" class="max-h-80 overflow-y-auto scroll-container -mx-1 px-1">
                <!-- HP bar -->
                <div class="mb-3">
                  <div class="flex items-center justify-between text-[10px] mb-0.5">
                    <span class="text-crimson-400/70">气血</span>
                    <span class="text-depth-400">{{ monsterDetail.hp }}</span>
                  </div>
                  <div class="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                    <div class="h-full rounded-full bg-gradient-to-r from-crimson-500 to-red-400" style="width:100%"></div>
                  </div>
                </div>

                <!-- 8 Attributes grid -->
                <div class="grid grid-cols-4 gap-2 text-[11px] mb-3">
                  <div class="flex flex-col items-center p-1.5 rounded" style="background:rgba(255,255,255,0.02)">
                    <span class="text-orange-400/70 font-medium">普攻伤害</span>
                    <span class="text-depth-200 font-bold">{{ monsterDetail.attack || 0 }}</span>
                  </div>
                  <div class="flex flex-col items-center p-1.5 rounded" style="background:rgba(255,255,255,0.02)">
                    <span class="text-yellow-400/70 font-medium">技能伤害</span>
                    <span class="text-depth-200 font-bold">{{ monsterDetail.skill || 0 }}</span>
                  </div>
                  <div class="flex flex-col items-center p-1.5 rounded" style="background:rgba(255,255,255,0.02)">
                    <span class="text-depth-400/70 font-medium">防御</span>
                    <span class="text-depth-200 font-bold">{{ monsterDetail.defense || 0 }}</span>
                  </div>
                  <div class="flex flex-col items-center p-1.5 rounded" style="background:rgba(255,255,255,0.02)">
                    <span class="text-purple-400/70 font-medium">暴击率</span>
                    <span class="text-depth-200 font-bold">{{ ((monsterDetail.critRate || 0) * 100).toFixed(0) }}%</span>
                  </div>
                  <div class="flex flex-col items-center p-1.5 rounded" style="background:rgba(255,255,255,0.02)">
                    <span class="text-pink-400/70 font-medium">暴击伤害</span>
                    <span class="text-depth-200 font-bold">{{ ((monsterDetail.critDmg || 1.5) * 100).toFixed(0) }}%</span>
                  </div>
                  <div class="flex flex-col items-center p-1.5 rounded" style="background:rgba(255,255,255,0.02)">
                    <span class="text-jade-400/70 font-medium">闪避</span>
                    <span class="text-depth-200 font-bold">{{ ((monsterDetail.dodge || 0) * 100).toFixed(0) }}%</span>
                  </div>
                  <div class="flex flex-col items-center p-1.5 rounded" style="background:rgba(255,255,255,0.02)">
                    <span class="text-jade-400/70 font-medium">攻击速度</span>
                    <span class="text-depth-200 font-bold">{{ monsterDetail.speed || 0 }}/秒</span>
                  </div>
                  <div class="flex flex-col items-center p-1.5 rounded" style="background:rgba(255,255,255,0.02)">
                    <span class="text-crimson-400/70 font-medium">气血</span>
                    <span class="text-depth-200 font-bold">{{ monsterDetail.hp || 0 }}</span>
                  </div>
                </div>

                <!-- Active skills -->
                <div v-if="monsterDetail.activeSkills?.length" class="mb-2 p-3 rounded-lg" style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.04)">
                  <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-1.5">主动技能</div>
                  <div class="flex gap-1.5 flex-wrap">
                    <span v-for="as in monsterDetail.activeSkills" :key="as.name"
                          class="text-[10px] px-1.5 py-0.5 rounded" style="background:rgba(255,255,255,0.03)">
                      <span :style="qualityTextStyle(as.rarity)">{{ as.name }}</span>
                    </span>
                  </div>
                </div>

                <!-- Passive skills -->
                <div v-if="monsterDetail.passives?.length" class="p-3 rounded-lg" style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.04)">
                  <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-1.5">被动技能</div>
                  <div class="flex gap-1.5 flex-wrap">
                    <span v-for="p in monsterDetail.passives" :key="p.name"
                          class="text-[10px] px-1.5 py-0.5 rounded" style="background:rgba(255,255,255,0.03)">
                      <span :style="qualityTextStyle(p.rarity, '#999')">{{ p.name }}</span>
                    </span>
                  </div>
                </div>
              </div>

              <!-- Drops tab -->
              <div v-if="monsterDetailTab === 'drops'" class="max-h-80 overflow-y-auto scroll-container -mx-1 px-1">
                <div class="space-y-2">
                  <div class="p-3 rounded-lg" style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.04)">
                    <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-2">战斗奖励</div>
                    <div class="flex items-center justify-between text-xs">
                      <span class="text-depth-400">修为</span>
                      <span class="font-bold text-depth-100">{{ Math.floor((monsterDetail.expReward || 0) * 0.75) }}~{{ Math.floor((monsterDetail.expReward || 0) * 1.25) }}</span>
                    </div>
                    <div class="flex items-center justify-between text-xs mt-1.5">
                      <span class="text-depth-400">灵石</span>
                      <span class="font-bold text-gold-400">{{ Math.floor((monsterDetail.stoneReward || 0) * 0.75) }}~{{ Math.floor((monsterDetail.stoneReward || 0) * 1.25) }}</span>
                    </div>
                  </div>

                  <div v-if="selectedMap" class="p-3 rounded-lg" style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.04)">
                    <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-2">地图掉落（每次战斗）</div>
                    <div class="space-y-0.5">
                      <template v-for="(item, idx) in calcDropRates(selectedMap)" :key="idx">
                        <div v-if="item.type === 'section'"
                             class="flex items-center gap-2 pt-2 pb-1" :class="{ 'mt-1': idx > 0 }">
                          <div class="h-px flex-1 bg-white/[0.06]"></div>
                          <span class="text-[10px] font-bold tracking-wider text-depth-400">{{ item.label }}</span>
                          <div class="h-px flex-1 bg-white/[0.06]"></div>
                        </div>
                        <div v-else-if="item.quality"
                             class="flex items-center justify-between py-1 px-2 rounded ml-3" style="background:rgba(255,255,255,0.01)">
                          <span class="text-xs" :style="qualityTextStyle(item.quality)">{{ item.quality }}</span>
                          <span class="text-xs font-bold text-jade-400">{{ item.rate }}</span>
                        </div>
                        <div v-else
                             class="flex items-center justify-between py-1 px-2 rounded" style="background:rgba(255,255,255,0.015)">
                          <span class="text-xs text-depth-200">{{ item.label }}</span>
                          <span class="text-xs font-bold text-jade-400">{{ item.rate }}</span>
                        </div>
                      </template>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Teleport>

      <!-- ======== Heaven Boss detail dialog ======== -->
      <Teleport to="body">
        <div v-if="showBossDetail && heavenBoss" class="fixed inset-0 z-50 flex items-center justify-center p-4"
             style="background: rgba(5,5,8,0.88)"
             @click.self="closeBossDetail">
          <div class="relative w-full max-w-lg animate-fade-in overflow-hidden rounded-lg border"
               style="border-color: rgba(212,165,116,0.15); background: linear-gradient(160deg, rgba(17,17,24,0.98) 0%, rgba(10,10,15,0.99) 100%);">
            <!-- Gold top accent -->
            <div class="h-0.5" style="background: linear-gradient(90deg, transparent, #d4a574, transparent)"></div>

            <div class="p-5">
              <!-- Header row -->
              <div class="flex items-start justify-between mb-4">
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 rounded-lg flex items-center justify-center text-base font-bold border"
                       style="border-color: rgba(212,165,116,0.3); background: rgba(212,165,116,0.12); color: #d4a574;">
                    {{ heavenBoss.name?.charAt(0) || '?' }}
                  </div>
                  <div>
                    <h3 class="text-sm font-bold text-depth-100">{{ heavenBoss.name }}</h3>
                    <div class="flex items-center gap-3 text-[10px] text-depth-400 mt-0.5">
                      <span>仙界首领</span>
                      <span class="text-gold-400/70">{{ heavenBoss.tier }}</span>
                      <span class="text-crimson-400/70">HP {{ Math.floor(heavenBoss.maxHp).toLocaleString() }}</span>
                    </div>
                  </div>
                </div>
                <button class="w-6 h-6 rounded flex items-center justify-center text-depth-400 hover:text-depth-200 hover:bg-white/[0.05] transition-colors" @click="closeBossDetail">
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>

              <!-- Boss progress -->
              <div class="mb-4">
                <div class="flex items-center justify-between text-[10px] mb-0.5">
                  <span class="text-crimson-400/70">气血</span>
                  <span class="text-depth-400">{{ Math.floor(heavenBoss.hp).toLocaleString() }} / {{ Math.floor(heavenBoss.maxHp).toLocaleString() }}</span>
                </div>
                <div class="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                  <div class="h-full rounded-full bg-gradient-to-r from-crimson-500 to-red-400"
                       :style="{ width: (heavenBoss.hp > 0 ? (heavenBoss.hp / heavenBoss.maxHp) * 100 : 0) + '%' }"></div>
                </div>
              </div>

              <!-- Tabs -->
              <div class="flex gap-0 border-b border-white/[0.06] mb-4">
                <button class="text-[11px] pb-2.5 mr-5 font-medium transition-colors relative"
                        :class="bossDetailTab === 'info' ? 'text-depth-100' : 'text-depth-400 hover:text-depth-200'"
                        @click="switchBossTab('info')">
                  首领信息
                  <span v-if="bossDetailTab === 'info'" class="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style="background: #d4a574"></span>
                </button>
                <button class="text-[11px] pb-2.5 mr-5 font-medium transition-colors relative"
                        :class="bossDetailTab === 'drops' ? 'text-depth-100' : 'text-depth-400 hover:text-depth-200'"
                        @click="switchBossTab('drops')">
                  掉落
                  <span v-if="bossDetailTab === 'drops'" class="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style="background: #d4a574"></span>
                </button>
                <button class="text-[11px] pb-2.5 font-medium transition-colors relative"
                        :class="bossDetailTab === 'record' ? 'text-depth-100' : 'text-depth-400 hover:text-depth-200'"
                        @click="switchBossTab('record')">
                  上次战报
                  <span v-if="bossDetailTab === 'record'" class="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style="background: #d4a574"></span>
                </button>
              </div>

              <!-- Info tab -->
              <div v-if="bossDetailTab === 'info'" class="max-h-72 overflow-y-auto scroll-container -mx-1 px-1">
                <!-- 8 Attributes grid -->
                <div class="grid grid-cols-4 gap-2 text-[11px] mb-3">
                  <div v-for="key in bossAttrKeys" :key="key"
                       class="flex flex-col items-center p-1.5 rounded" style="background:rgba(255,255,255,0.02)">
                    <span class="text-depth-400/70 font-medium">{{ formatAttrLabel(key) }}</span>
                    <span class="text-depth-200 font-bold">{{ formatAttrValue(key, heavenBoss[key] || 0) }}</span>
                  </div>
                </div>

                <!-- Active skills -->
                <div v-if="heavenBoss.activeSkills?.length"
                     class="mb-2 p-3 rounded-lg" style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.04)">
                  <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-1.5">主动技能</div>
                  <div class="flex gap-1.5 flex-wrap">
                    <span v-for="as in heavenBoss.activeSkills" :key="as.name"
                          class="text-[10px] px-1.5 py-0.5 rounded" style="background:rgba(192,132,252,0.08); border:1px solid rgba(192,132,252,0.12)">
                      <span :style="qualityTextStyle(as.rarity)">{{ as.name }}</span>
                    </span>
                  </div>
                </div>

                <!-- Passive skills -->
                <div v-if="heavenBoss.passives?.length"
                     class="p-3 rounded-lg" style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.04)">
                  <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-1.5">被动技能</div>
                  <div class="flex gap-1.5 flex-wrap">
                    <span v-for="p in heavenBoss.passives" :key="p.name"
                          class="text-[10px] px-1.5 py-0.5 rounded" style="background:rgba(255,255,255,0.03)">
                      <span :style="qualityTextStyle(p.rarity, '#999')">{{ p.name }}</span>
                    </span>
                  </div>
                </div>
              </div>

              <!-- Drops tab -->
              <div v-if="bossDetailTab === 'drops'" class="max-h-72 overflow-y-auto scroll-container -mx-1 px-1">
                <div class="space-y-2">
                  <div class="p-3 rounded-lg" style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.04)">
                    <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-2">排行奖励</div>
                    <div class="space-y-1.5 text-[11px]">
                      <div class="flex items-center justify-between">
                        <span class="text-depth-300"><span class="text-crimson-400/80">最后一击</span> · 功法残卷/天机密令/挑战书 ×1</span>
                      </div>
                      <div class="flex items-center justify-between">
                        <span class="text-depth-300"><span class="text-gold-400/80">第 1~3 名</span> · 随机道具 ×3（含仙界令牌）</span>
                      </div>
                      <div class="flex items-center justify-between">
                        <span class="text-depth-300"><span class="text-jade-400/80">第 4~10 名</span> · 随机道具 ×1</span>
                      </div>
                      <div class="flex items-center justify-between">
                        <span class="text-depth-300"><span class="text-depth-400">其他</span> · 灵石 100~1000</span>
                      </div>
                    </div>
                  </div>

                  <div class="p-3 rounded-lg" style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.04)">
                    <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-2">道具掉落（必定掉落 2~4 种）</div>
                    <div class="space-y-1.5 text-xs text-depth-300">
                      <div class="flex items-center gap-2">
                        <span class="w-1.5 h-1.5 rounded-full bg-jade-400/60 shrink-0"></span>
                        <span class="text-jade-300/80">功法残卷</span>
                        <span class="text-depth-500">· 用于参悟功法</span>
                      </div>
                      <div class="flex items-center gap-2">
                        <span class="w-1.5 h-1.5 rounded-full bg-gold-400/60 shrink-0"></span>
                        <span class="text-gold-300/80">天机密令</span>
                        <span class="text-depth-500">· 用于炼制丹药</span>
                      </div>
                      <div class="flex items-center gap-2">
                        <span class="w-1.5 h-1.5 rounded-full bg-blue-400/60 shrink-0"></span>
                        <span class="text-blue-300/80">仙界令牌</span>
                        <span class="text-depth-500">· 挑战圣墟团本所需</span>
                      </div>
                      <div class="flex items-center gap-2">
                        <span class="w-1.5 h-1.5 rounded-full bg-purple-400/60 shrink-0"></span>
                        <span class="text-purple-300/80">挑战书</span>
                        <span class="text-depth-500">· 用于发起挑战</span>
                      </div>
                    </div>
                  </div>

                  <div class="p-3 rounded-lg" style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.04)">
                    <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-2">说明</div>
                    <div class="text-[11px] text-depth-400 leading-relaxed">
                      · 每次刷新首领属性与技能随机生成<br>
                      · 全服共享血量，按伤害排行发放奖励<br>
                      · 击败后 60 秒冷却，冷却结束后刷新新首领
                    </div>
                  </div>
                </div>
              </div>

              <!-- 上次战报 tab -->
              <div v-if="bossDetailTab === 'record'" class="max-h-72 overflow-y-auto scroll-container -mx-1 px-1">
                <div v-if="loadingRecord" class="text-center py-8 text-[11px] text-depth-400">加载中...</div>
                <div v-else-if="!battleRecord" class="text-center py-8 text-[11px] text-depth-400">暂无战报</div>
                <template v-else>
                  <!-- Header -->
                  <div class="p-3 rounded-lg mb-2" style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.04)">
                    <div class="text-[11px] text-depth-300">
                      <span class="text-gold-400/80 font-bold">{{ battleRecord.bossName }}</span>
                      <span class="text-depth-500"> · {{ battleRecord.bossTier }}</span>
                    </div>
                    <div class="text-[10px] text-depth-500 mt-1">
                      共 {{ battleRecord.totalParticipants }} 人参战 · 已被
                      <span class="text-crimson-400/70">{{ battleRecord.killedByName }}</span> 讨伐
                    </div>
                  </div>

                  <!-- Rankings list -->
                  <div class="space-y-1">
                    <div v-for="entry in battleRecord.entries" :key="entry.characterId"
                         class="p-2.5 rounded-lg" style="background:rgba(255,255,255,0.015); border:1px solid rgba(255,255,255,0.03)">
                      <div class="flex items-center justify-between">
                        <div class="flex items-center gap-2">
                          <span class="text-[11px] font-bold font-mono"
                                :class="entry.rank === 1 ? 'text-gold-400' : entry.rank <= 3 ? 'text-jade-400' : 'text-depth-400'">
                            #{{ entry.rank }}
                          </span>
                          <span class="text-[12px] text-depth-200">{{ entry.characterName }}</span>
                          <span v-if="entry.isLastHit" class="text-[9px] px-1.5 py-0.5 rounded"
                                style="background:rgba(220,76,60,0.12); color:#dc4c3c; border:1px solid rgba(220,76,60,0.15)">最后一击</span>
                        </div>
                        <span class="text-[10px] text-depth-500">{{ entry.totalDamage.toLocaleString() }} 伤害</span>
                      </div>
                      <!-- Rewards -->
                      <div class="flex flex-wrap gap-1 mt-1.5 ml-5">
                        <template v-if="entry.rewards?.length">
                          <span v-for="(item, ii) in entry.rewards" :key="ii"
                                class="text-[10px] px-1.5 py-0.5 rounded"
                                style="background:rgba(212,165,116,0.08); color:#d4a574">
                            {{ item.name }} ×{{ item.quantity }}
                          </span>
                        </template>
                        <span v-if="entry.spiritStoneReward > 0"
                              class="text-[10px] px-1.5 py-0.5 rounded"
                              style="background:rgba(110,231,183,0.08); color:#6ee7b7">
                          灵石 ×{{ entry.spiritStoneReward }}
                        </span>
                      </div>
                    </div>
                  </div>
                </template>
              </div>
            </div>

            <!-- Action buttons -->
            <div class="px-5 pb-5 pt-1 flex gap-2">
              <button class="flex-1 py-2.5 text-sm font-medium rounded-lg transition-all duration-200"
                      :class="!heavenBoss.defeated
                        ? 'bg-jade-400/10 text-jade-400 border border-jade-400/15 hover:bg-jade-400/15 hover:border-jade-400/25'
                        : 'bg-white/[0.04] text-depth-500 border border-white/[0.06] cursor-not-allowed opacity-40'"
                      :disabled="heavenBoss.defeated"
                      @click="challengeBoss">
                {{ heavenBoss.defeated ? '首领已被讨伐' : '前往讨伐' }}
              </button>
              <button class="flex-1 py-2.5 text-sm font-medium rounded-lg transition-all duration-200"
                      style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06); color: #a8a5a0;"
                      @click="closeBossDetail">
                关闭
              </button>
            </div>
          </div>
        </div>
      </Teleport>
    </template>

    <!-- Team list dialog -->
    <Teleport to="body">
      <div v-if="showTeamList" class="fixed inset-0 z-50 flex items-center justify-center"
           style="background: rgba(5,5,8,0.85);">
        <div class="card w-full max-w-sm mx-4 p-6 animate-fade-in">
          <h2 class="text-sm font-bold text-depth-100 mb-4 text-center">招募中的队伍</h2>
          <div class="divider mb-4"></div>
          <div v-if="availableTeams.length === 0" class="text-depth-400 text-xs text-center py-6">暂无可加入的队伍</div>
          <div v-else class="space-y-2 max-h-60 overflow-y-auto scroll-container">
            <div v-for="t in availableTeams" :key="t.teamId"
                 class="flex items-center justify-between p-3 rounded" style="background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.05)">
              <div>
                <div class="text-sm text-depth-100 font-medium">{{ t.leaderName }} 的队伍</div>
                <div class="text-xs text-depth-400 mt-0.5">成员: {{ t.memberCount }}/4</div>
              </div>
              <button class="text-xs px-3 py-1.5 rounded transition-opacity" :disabled="joiningTeamId === t.teamId"
                      :style="{
                        background: joiningTeamId === t.teamId ? 'rgba(255,255,255,0.05)' : 'rgba(212,165,116,0.1)',
                        border: '1px solid ' + (joiningTeamId === t.teamId ? 'rgba(255,255,255,0.08)' : 'rgba(212,165,116,0.15)'),
                        color: joiningTeamId === t.teamId ? '#666' : '#d4a574',
                        cursor: joiningTeamId === t.teamId ? 'not-allowed' : 'pointer',
                      }"
                      @click="handleJoinTeam(t.teamId)">{{ joiningTeamId === t.teamId ? '加入队伍中...' : '加入队伍' }}</button>
            </div>
          </div>
          <button class="w-full mt-4 py-2 text-sm rounded" style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06); color: #a8a5a0;" @click="showTeamList = false">关闭</button>
        </div>
      </div>
    </Teleport>

    <!-- Player Profile Modal -->
    <PlayerInfoModal :character-id="viewingCharacterId" @close="closeMemberProfile" />

    <!-- Battle result dialog -->
    <Teleport to="body">
      <div v-if="battleResult" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: rgba(5,5,8,0.88)"
           @click.self="battleResult = null">
        <div class="relative w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border p-6"
             :style="{
               borderColor: battleResult.victory ? 'rgba(110,231,183,0.2)' : 'rgba(248,113,113,0.2)',
               background: 'linear-gradient(160deg, rgba(17,17,24,0.98) 0%, rgba(10,10,15,0.99) 100%)',
             }">
          <!-- Header -->
          <div class="text-center mb-5">
            <div class="text-xl font-bold mb-1"
                 :class="battleResult.victory ? 'text-jade-400' : 'text-crimson-400'">
              {{ battleResult.victory ? '胜' : '败' }}
            </div>
            <h3 class="text-lg font-bold" :class="battleResult.victory ? 'text-jade-400' : 'text-crimson-400'">
              {{ battleResult.victory ? '战斗胜利' : '战斗失败' }}
            </h3>
          </div>
          <!-- Rewards -->
          <div v-if="battleResult.victory && battleResult.rewards" class="space-y-3">
            <div class="flex items-center justify-between py-2 px-3 rounded" style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.05)">
              <span class="text-xs text-depth-300">修为</span>
              <span class="text-sm font-bold text-jade-400">+{{ battleResult.rewards.expPerMember }}</span>
            </div>
            <div class="flex items-center justify-between py-2 px-3 rounded" style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.05)">
              <span class="text-xs text-depth-300">灵石</span>
              <span class="text-sm font-bold text-gold-400">+{{ battleResult.rewards.totalStones || 0 }}</span>
            </div>
            <!-- Items -->
            <div v-if="dropItems.length" class="pt-1">
              <div class="text-xs text-depth-400 mb-2">掉落物品</div>
              <div v-for="(item, idx) in dropItems" :key="idx"
                   class="text-xs py-1.5 px-3 rounded mb-1"
                   style="background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.04)">
                <span class="text-gold-400">{{ item.memberName }}</span> 获得了
                <span v-if="item.type === 'equipment'" :style="qualityTextStyle(item.quality)">{{ item.name }}</span>
                <span v-else class="text-jade-400">{{ item.name }}</span>
              </div>
            </div>
          </div>
          <div v-else-if="!battleResult.victory" class="text-center text-xs text-depth-400 py-3">
            全军覆没，下次再战！
          </div>
          <button class="w-full mt-5 py-2 text-sm rounded transition-colors"
                  :style="{
                    background: battleResult.victory ? 'rgba(110,231,183,0.1)' : 'rgba(248,113,113,0.1)',
                    border: '1px solid ' + (battleResult.victory ? 'rgba(110,231,183,0.15)' : 'rgba(248,113,113,0.15)'),
                    color: battleResult.victory ? '#6ee7b7' : '#f87171',
                  }"
                  @click="battleResult = null">
            确 认
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
