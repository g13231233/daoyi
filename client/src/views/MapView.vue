<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { getMaps, getCurrentTeam, createTeam, leaveTeam, listTeams, joinTeam, getMapMonsters, getHeavenBossCurrent, getHeavenBossBattleRecord, getDaoYiStatus, daoYiOccupy, daoYiStartBattle, daoYiBattleTick, daoYiFinishBattle, daoYiExchange } from '../services/gameApi'
import { getSocket } from '../services/socket'
import { QUALITY_HEX, qualityTextStyle, MAP_NAMES, getEquipImage, FARM_HERB_QUALITIES, ITEM_QUALITIES, ENCHANT_MATERIALS } from '../utils/constants'
import PlayerInfoModal from '../components/PlayerInfoModal.vue'
import MonsterUnit from '../components/battle/MonsterUnit.vue'
import PlayerUnit from '../components/battle/PlayerUnit.vue'
import SkillBar from '../components/battle/SkillBar.vue'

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
const shengxuMaps = computed(() => maps.value.filter(m => m.type === '圣墟'))

// Map detail (inline)
const poolTab = ref<'normal' | 'heaven' | 'shengxu' | 'daoyi'>('normal')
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
const socketCleanups: (() => void)[] = []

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
  const h = Math.floor(bossCooldown.value / 3600)
  const m = Math.floor((bossCooldown.value % 3600) / 60)
  const s = bossCooldown.value % 60
  return h > 0 ? `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}` : `${m}:${s.toString().padStart(2, '0')}`
})

function startBossCooldownTimer() {
  stopBossCooldownTimer()
  bossCooldownTimer = setInterval(() => {
    if (!heavenBoss.value?.defeated || !heavenBoss.value?.defeatedAt) {
      bossCooldown.value = 0
      return
    }
    const elapsed = Date.now() - heavenBoss.value.defeatedAt
    const remaining = Math.max(0, Math.ceil((3600000 - elapsed) / 1000))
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

// ── DaoYi Arena (道奕) ──
const daoYiStatus = ref<any>(null)
const daoYiLoading = ref(false)
const daoYiCountdown = ref(0)
const daoYiCooldownCountdown = ref(0)
let daoYiTimer: ReturnType<typeof setInterval> | null = null

// Battle state
const daoYiBattleActive = ref(false)
const daoYiBattleLoading = ref(false)
const daoYiPlayer = ref<any>(null)
const daoYiDefender = ref<any>(null)
const daoYiSkills = ref<any[]>([])
const daoYiPassiveSkills = ref<any[]>([])
const daoYiDefenderName = ref('')
const daoYiPendingSkill = ref<number | undefined>(undefined)
const daoYiBattleResult = ref<any>(null)
const daoYiActiveFloats = ref<any[]>([])
let daoYiBattleTimer: ReturnType<typeof setTimeout> | null = null

// Shop
const daoYiShowShop = ref(false)
const daoYiExchanging = ref(false)

const daoYiCountdownText = computed(() => {
  if (daoYiCountdown.value <= 0) return '00:00'
  const m = Math.floor(daoYiCountdown.value / 60)
  const s = daoYiCountdown.value % 60
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
})

const daoYiCooldownText = computed(() => {
  if (daoYiCooldownCountdown.value <= 0) return ''
  const m = Math.floor(daoYiCooldownCountdown.value / 60)
  const s = daoYiCooldownCountdown.value % 60
  return `${m}分${s}秒`
})

async function loadDaoYiStatus() {
  daoYiLoading.value = true
  try {
    const r: any = await getDaoYiStatus()
    if (r.code === 0 && r.data) {
      daoYiStatus.value = r.data
      // Update countdowns
      if (r.data.holder?.holdRemaining > 0) {
        daoYiCountdown.value = Math.ceil(r.data.holder.holdRemaining / 1000)
      } else {
        daoYiCountdown.value = 0
      }
      if (r.data.cooldownRemaining > 0) {
        daoYiCooldownCountdown.value = Math.ceil(r.data.cooldownRemaining / 1000)
      } else {
        daoYiCooldownCountdown.value = 0
      }
    }
  } catch { /* ignore */ }
  finally { daoYiLoading.value = false }
}

function startDaoYiTimers() {
  stopDaoYiTimers()
  daoYiTimer = setInterval(() => {
    // Decrease countdown
    if (daoYiCountdown.value > 0) {
      daoYiCountdown.value--
      if (daoYiCountdown.value <= 0) {
        loadDaoYiStatus() // trigger reward distribution
      }
    }
    // Decrease cooldown
    if (daoYiCooldownCountdown.value > 0) {
      daoYiCooldownCountdown.value--
      if (daoYiCooldownCountdown.value <= 0) {
        loadDaoYiStatus()
      }
    }
  }, 1000)
}

function stopDaoYiTimers() {
  if (daoYiTimer !== null) {
    clearInterval(daoYiTimer)
    daoYiTimer = null
  }
}

async function handleDaoYiOccupy() {
  if (daoYiBattleActive.value) return
  try {
    const r: any = await daoYiOccupy()
    if (r.code === 0) {
      ui.showToast('占领成功，开始坚守！', 'success')
      loadDaoYiStatus()
    }
  } catch (e: any) {
    ui.showToast(e?.message || '占领失败', 'error')
  }
}

async function handleDaoYiChallenge() {
  if (daoYiBattleActive.value) return
  daoYiBattleLoading.value = true
  try {
    const r: any = await daoYiStartBattle()
    if (r.code === 0 && r.data) {
      daoYiPlayer.value = r.data.player
      daoYiDefender.value = r.data.monsters[0]
      daoYiSkills.value = r.data.skills || []
      daoYiPassiveSkills.value = r.data.passiveSkills || []
      daoYiDefenderName.value = r.data.defenderName
      daoYiBattleActive.value = true
      daoYiBattleResult.value = null
      daoYiActiveFloats.value = []
      startDaoYiBattleLoop()
    }
  } catch (e: any) {
    ui.showToast(e?.message || '挑战失败', 'error')
  }
  finally { daoYiBattleLoading.value = false }
}

function startDaoYiBattleLoop() {
  stopDaoYiBattleLoop()
  const loop = async () => {
    if (!daoYiBattleActive.value || !daoYiPlayer.value || !daoYiDefender.value) return
    try {
      const r: any = await daoYiBattleTick(
        daoYiPlayer.value,
        [daoYiDefender.value],
        daoYiSkills.value,
        daoYiPendingSkill.value,
      )
      if (r.code === 0 && r.data) {
        daoYiPendingSkill.value = undefined
        daoYiPlayer.value = r.data.player
        if (r.data.monsters?.[0]) {
          daoYiDefender.value = r.data.monsters[0]
        }
        // Process float numbers
        processDaoYiDamageNumbers(r.data.damageNumbers)
        if (r.data.finished) {
          await handleDaoYiBattleFinish(r.data.victory)
          return
        }
      }
    } catch { /* ignore */ }
    // Schedule next tick
    if (daoYiBattleActive.value) {
      const speed = daoYiPlayer.value?.speed || 1
      const interval = Math.max(600, 1000 / speed)
      daoYiBattleTimer = setTimeout(loop, interval)
    }
  }
  // First tick after a short delay
  daoYiBattleTimer = setTimeout(loop, 600)
}

function stopDaoYiBattleLoop() {
  if (daoYiBattleTimer !== null) {
    clearTimeout(daoYiBattleTimer)
    daoYiBattleTimer = null
  }
}

function handleDaoYiSkillClick(index: number) {
  const skill = daoYiSkills.value[index]
  if (!skill || skill.remainingCooldown > 0) return
  daoYiPendingSkill.value = index
}

// Float system
let daoYiFloatId = 0
const DAOYI_X_OFFSETS = [-80, 80, -50, 50, -25, 25, -105, 105, 0]

function addDaoYiFloat(text: string, type: string, target: string, targetIdx: number = 0) {
  const id = ++daoYiFloatId
  const sameTarget = daoYiActiveFloats.value.filter((f: any) => f.target === target && f.targetIdx === targetIdx)
  const xOffset = DAOYI_X_OFFSETS[sameTarget.length % DAOYI_X_OFFSETS.length]
  daoYiActiveFloats.value.push({ id, text, type, target, targetIdx, xOffset })
  setTimeout(() => {
    daoYiActiveFloats.value = daoYiActiveFloats.value.filter(f => f.id !== id)
  }, 1200)
}

function processDaoYiDamageNumbers(numbers: any[]) {
  if (!numbers) return
  for (const dn of numbers) {
    // Dodge
    if (dn.isDodge) {
      if (dn.type === 'player_attack') {
        addDaoYiFloat('闪避', 'dodge', 'monster', 0)
      } else {
        addDaoYiFloat('闪避', 'dodge', 'player', 0)
      }
      continue
    }
    // Status text (value=0 with label): 禁疗!, 灼烧, 寒蚀!, 木灵 etc.
    if (dn.value <= 0 && dn.label) {
      const t = dn.target === -1 ? 'player' : 'monster'
      const st = dn.type === 'regen' ? 'heal' : dn.type
      addDaoYiFloat(dn.label, st, t, 0)
      continue
    }
    if (dn.value <= 0) continue

    if (dn.type === 'player_attack') {
      if (dn.isCrit) {
        addDaoYiFloat(`暴击 ${dn.value}`, 'crit', 'monster', 0)
      } else {
        addDaoYiFloat(`${dn.value}`, 'player_attack', 'monster', 0)
      }
    } else if (dn.type === 'monster_attack') {
      const prefix = dn.label ? `${dn.label} ` : ''
      if (dn.isCrit) {
        addDaoYiFloat(`${prefix}暴击 ${dn.value}`, 'crit', 'player', 0)
      } else {
        addDaoYiFloat(`${prefix}${dn.value}`, 'monster_attack', 'player', 0)
      }
    } else if (dn.type === 'skill' && dn.value > 0) {
      addDaoYiFloat(`${dn.label || ''} ${dn.value}`.trim(), 'skill', 'monster', 0)
    } else if (dn.type === 'burn' && dn.value > 0) {
      const t = dn.target === -1 ? 'player' : 'monster'
      addDaoYiFloat(`${dn.label || ''} ${dn.value}`.trim(), 'burn', t, 0)
    } else if (dn.type === 'regen' && dn.value > 0) {
      const t = dn.target === -1 ? 'player' : 'monster'
      addDaoYiFloat(`${dn.label || ''} ${dn.value}`.trim(), 'heal', t, 0)
    } else if (dn.type === 'shield' && dn.value > 0) {
      const t = dn.target === -1 ? 'player' : 'monster'
      addDaoYiFloat(`${dn.label || ''} ${dn.value}`.trim(), 'shield', t, 0)
    } else if (dn.type === 'passive') {
      const t = dn.target === -1 ? 'player' : 'monster'
      addDaoYiFloat(`${dn.label || ''} ${dn.value}`.trim(), 'passive', t, 0)
    }
  }
}

function daoYiDefenderFloats() {
  return daoYiActiveFloats.value.filter((f: any) => f.target === 'monster')
}

function daoYiPlayerFloatsFn() {
  return daoYiActiveFloats.value.filter((f: any) => f.target === 'player')
}

const daoYiPlayerName = computed(() => characterStore.character?.name || '道友')

async function handleDaoYiBattleFinish(victory: boolean) {
  stopDaoYiBattleLoop()
  try {
    const r: any = await daoYiFinishBattle(victory)
    if (r.code === 0 && r.data) {
      daoYiBattleResult.value = r.data
      // Update character store
      if (r.data.expGained) {
        characterStore.character!.exp = (characterStore.character!.exp || 0) + r.data.expGained
      }
      if (r.data.stonesGained) {
        characterStore.character!.spiritStones = (characterStore.character!.spiritStones || 0) + r.data.stonesGained
      }
      if (r.data.arenaPoints) {
        // Points refresh when status reloads
      }
      ui.showToast(r.data.message || (victory ? '挑战成功' : '挑战失败'), victory ? 'success' : 'error')
    }
  } catch (e: any) {
    ui.showToast(e?.message || '结算失败', 'error')
  }
}

function closeDaoYiBattle() {
  stopDaoYiBattleLoop()
  daoYiBattleActive.value = false
  daoYiPlayer.value = null
  daoYiDefender.value = null
  daoYiSkills.value = []
  daoYiBattleResult.value = null
  daoYiActiveFloats.value = []
  loadDaoYiStatus()
}

async function handleDaoYiExchange(itemName: string) {
  if (daoYiExchanging.value) return
  daoYiExchanging.value = true
  try {
    const r: any = await daoYiExchange(itemName)
    if (r.code === 0) {
      ui.showToast(`兑换${itemName}成功`, 'success')
      loadDaoYiStatus()
    }
  } catch (e: any) {
    ui.showToast(e?.message || '兑换失败', 'error')
  }
  finally { daoYiExchanging.value = false }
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
    hit: '命中',
    block: '格挡',
    thorns: '反震',
    lifeSteal: '吸血',
    penetrate: '穿透',
  }
  return labels[attr] || attr
}

function formatAttrColor(attr: string): string {
  const colors: Record<string, string> = {
    attack: 'text-orange-400/70',
    skill: 'text-yellow-400/70',
    defense: 'text-depth-400/70',
    critRate: 'text-purple-400/70',
    critDmg: 'text-pink-400/70',
    dodge: 'text-jade-400/70',
    speed: 'text-jade-400/70',
    hp: 'text-crimson-400/70',
    hit: 'text-cyan-400/70',
    block: 'text-amber-400/70',
    thorns: 'text-red-400/70',
    lifeSteal: 'text-crimson-400/70',
    penetrate: 'text-purple-400/70',
  }
  return colors[attr] || 'text-depth-400/70'
}

function formatAttrValue(key: string, val: number): string {
  if (key === 'critRate' || key === 'dodge' || key === 'hit' || key === 'block' || key === 'thorns' || key === 'lifeSteal' || key === 'penetrate') return (val * 100).toFixed(1) + '%'
  if (key === 'critDmg') return (val * 100).toFixed(0) + '%'
  if (key === 'speed') return val.toFixed(1) + '/秒'
  return Math.floor(val).toLocaleString()
}

const monsterAttrKeys = ['attack', 'skill', 'defense', 'critRate', 'critDmg', 'dodge', 'speed', 'hp', 'hit', 'block', 'thorns', 'lifeSteal', 'penetrate']
const bossAttrKeys = ['attack', 'skill', 'defense', 'critRate', 'critDmg', 'dodge', 'speed', 'hp', 'hit', 'block', 'thorns', 'lifeSteal', 'penetrate']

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
  2: '灵气充沛的山谷，遍野生长的低阶灵草引来成群妖兽守护，可采集白色草药、灵泉和异火。',
  3: '废弃的玄铁矿脉，洞中盘踞着以矿石为食的铁甲妖兽，击杀后可获取精良的绿色装备。',
  4: '上古丹修遗留的药园，灵草化妖，可采集绿色草药、灵泉和异火。',
  5: '万丈瀑布冲刷出的深涧，水灵气浓郁，栖息着通灵水兽，出产各类蓝色装备。',
  6: '五彩丹霞笼罩的山峰，地火旺盛，引来火属性妖兽守护灵药，可采集蓝色草药、灵泉和异火。',
  7: '阴气森森的幽谷，煞气凝聚成魔物，此地出产上乘的紫色装备。',
  8: '传说中药神飞升前留下的秘境，藏有大量珍稀仙草，可采集紫色草药、灵泉和异火。',
  9: '九天雷池之下的试炼台，常年被天雷淬炼，凶险万分，出产金色装备。',
  10: '天界药师在凡间修建的行宫，藏有大量仙品草药，可采集金色草药、灵泉和异火。',
  11: '远古大能陨落之地，遗迹中弥漫着苍凉的大道气息，出产红色装备。',
  12: '混沌边缘的神秘药墟，混沌初开时第一批灵药在此生长，可采集红色草药、灵泉和异火。',
  14: '混沌深渊，万物的终点与起点。圣墟最深处，无尽混沌中孕育着终极造物，出产彩色装备与全品质草药、灵泉和异火。',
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
  14: { char: '渊', color: '#818cf8' },
}

function mapTheme(id: number) { return MAP_THEMES[id] || MAP_THEMES[1] }
function canChallenge(map: any) { return map.isUnlocked }
function canEnterMap(map: any) {
  if (!map?.isUnlocked) return false
  const needStamina = map.type === '圣墟' ? 10 : 5
  if ((characterStore.character?.stamina || 0) < needStamina) return false
  if (map.type === '圣墟' && (!characterStore.character?.heavenTokens || characterStore.character.heavenTokens < 1)) return false
  return true
}

function getSlotStyle(member: any): Record<string, string> {
  if (member) {
    return member.isLeader
      ? { border: '1px solid rgba(212,165,116,0.25)', background: 'rgba(212,165,116,0.08)' }
      : { border: '1px solid rgba(var(--color-overlay-rgb), 0.1)', background: 'rgba(var(--color-overlay-rgb), 0.03)' }
  }
  return { border: '1px dashed rgba(var(--color-overlay-rgb), 0.1)', background: 'rgba(var(--color-overlay-rgb), 0.01)' }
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

const QUALITY_SET_MAP: Record<string, string> = {
  '白色': '粗布套装',
  '绿色': '青铜套装',
  '蓝色': '精钢套装',
  '紫色': '玄铁套装',
  '金色': '灵玉套装',
  '红色': '天罡套装',
  '彩色': '混沌套装',
}

// 地图ID → 固定套装主题（与服务端 MAP_SET_THEME 一致）
const MAP_SET_THEME: Record<number, string> = {
  1: '粗布套装',
  3: '青铜套装',
  5: '精钢套装',
  7: '玄铁套装',
  9: '灵玉套装',
  11: '天罡套装',
  14: '混沌套装',
}

// 装备部位名称映射（与服务端 EQUIPMENT_PIECE_NAMES 一致）
const PIECE_NAMES: Record<string, Record<string, string>> = {
  '粗布套装': { '武器': '木剑', '头部': '粗布巾', '胸部': '粗布衣', '手部': '粗布手套', '腿部': '粗布裤', '脚部': '粗布鞋', '法器': '桃木符', '披风': '粗布披风' },
  '青铜套装': { '武器': '青铜剑', '头部': '青铜盔', '胸部': '青铜甲', '手部': '青铜护手', '腿部': '青铜腿甲', '脚部': '青铜靴', '法器': '青铜铃', '披风': '青铜披风' },
  '精钢套装': { '武器': '精钢剑', '头部': '精钢盔', '胸部': '精钢甲', '手部': '精钢护手', '腿部': '精钢腿甲', '脚部': '精钢靴', '法器': '镇魂环', '披风': '精钢披风' },
  '玄铁套装': { '武器': '玄铁剑', '头部': '玄铁盔', '胸部': '玄铁甲', '手部': '玄铁护手', '腿部': '玄铁腿甲', '脚部': '玄铁靴', '法器': '玄铁印', '披风': '玄铁披风' },
  '灵玉套装': { '武器': '灵玉剑', '头部': '灵玉冠', '胸部': '灵玉袍', '手部': '灵玉护手', '腿部': '灵玉裤', '脚部': '灵玉靴', '法器': '灵玉珠', '披风': '灵玉披风' },
  '天罡套装': { '武器': '天罡剑', '头部': '天罡盔', '胸部': '天罡甲', '手部': '天罡护手', '腿部': '天罡腿甲', '脚部': '天罡靴', '法器': '天罡镜', '披风': '天罡披风' },
  '混沌套装': { '武器': '混沌剑', '头部': '混沌冠', '胸部': '混沌袍', '手部': '混沌护手', '腿部': '混沌裤', '脚部': '混沌靴', '法器': '混沌钟', '披风': '混沌披风' },
}

const herbDropItems = computed(() => {
  if (!selectedMap.value?.herbDropRate || !selectedMap.value?.herbQualityRatio) return []
  const items: Array<{ name: string; quality: string }> = []
  for (const quality of Object.keys(selectedMap.value.herbQualityRatio)) {
    const herbs = Object.entries(FARM_HERB_QUALITIES)
      .filter(([, q]) => q === quality)
      .map(([name]) => name)
    for (const herbName of herbs) {
      items.push({ name: herbName, quality })
    }
  }
  // Add 灵泉 and 异火 as universal drops
  items.push({ name: '灵泉', quality: ITEM_QUALITIES['灵泉'] || '金色' })
  items.push({ name: '异火', quality: ITEM_QUALITIES['异火'] || '金色' })
  return items
})

const equipDropItems = computed(() => {
  if (!selectedMap.value?.equipDropRate || !selectedMap.value?.qualityRatio) return []
  const items: Array<{ name: string; quality: string; image: string }> = []
  const theme = MAP_SET_THEME[selectedMap.value.id] || QUALITY_SET_MAP[Object.keys(selectedMap.value.qualityRatio)[0]]
  if (!theme || !PIECE_NAMES[theme]) return []
  for (const quality of Object.keys(selectedMap.value.qualityRatio)) {
    for (const pieceName of Object.values(PIECE_NAMES[theme])) {
      items.push({ name: pieceName, quality, image: getEquipImage(pieceName) })
    }
  }
  return items
})

const skillDropItems = computed(() => {
  if (!selectedMap.value?.skillDropRate || !selectedMap.value?.skillQualityRatio) return []
  const items: Array<{ name: string; quality: string }> = []
  const skillNames = ['玄雷天诀', '焚焱天诀', '玄冰天诀', '厚土天诀', '金刚天诀', '青木天诀', '太阴冥咒', '玄甲真经', '五气朝元', '吸星大法', '金钟神笈', '回春要术', '化血魔功', '崔金断玉', '万剑朝宗', '法天象地', '破甲秘术', '普渡众仙', '仁心真经', '五色神诀', '御火秘典']
  for (const quality of Object.keys(selectedMap.value.skillQualityRatio)) {
    for (const skillName of skillNames) {
      items.push({ name: skillName, quality })
    }
  }
  return items
})

const specialDropItems = computed(() => {
  if (!selectedMap.value) return []
  const items: Array<{ name: string; quality: string }> = []
  if (selectedMap.value.type === '凡间') {
    items.push({ name: '挑战书', quality: '金色' })
  }
  if (selectedMap.value.type === '圣墟') {
    items.push({ name: '功法残卷', quality: '紫色' })
    items.push({ name: '天机密令', quality: '紫色' })
    items.push({ name: '仙界令牌', quality: '金色' })
    items.push({ name: '挑战书', quality: '金色' })
  }
  return items
})

const currentEnchantMaterials = computed(() => {
  if (!selectedMap.value) return []
  return ENCHANT_MATERIALS.filter(m => m.mapId === selectedMap.value.id)
})

// ── Solo challenge drops (凡间 only) ──
const showSoloDrops = ref(false)

const soloEquipDropItems = computed(() => {
  if (!selectedMap.value?.equipDropRate) return []
  const theme = MAP_SET_THEME[selectedMap.value.id] || QUALITY_SET_MAP[Object.keys(selectedMap.value.qualityRatio || {})[0]]
  if (!theme || !PIECE_NAMES[theme]) return []
  const items: Array<{ name: string; quality: string; image: string }> = []
  for (const quality of ['白色', '绿色', '蓝色']) {
    for (const pieceName of Object.values(PIECE_NAMES[theme])) {
      items.push({ name: pieceName, quality, image: getEquipImage(pieceName) })
    }
  }
  return items
})

const soloHerbDropItems = computed(() => {
  if (!selectedMap.value?.herbDropRate) return []
  const items: Array<{ name: string; quality: string }> = []
  const whiteHerbs = Object.entries(FARM_HERB_QUALITIES)
    .filter(([, q]) => q === '白色')
    .map(([name]) => name)
  for (const herbName of whiteHerbs) {
    items.push({ name: herbName, quality: '白色' })
  }
  return items // No 灵泉/异火 for solo
})

const soloSkillDropItems = computed(() => {
  if (!selectedMap.value?.skillDropRate) return []
  const items: Array<{ name: string; quality: string }> = []
  const skillNames = ['玄雷天诀', '焚焱天诀', '玄冰天诀', '厚土天诀', '金刚天诀', '青木天诀', '太阴冥咒', '玄甲真经', '五气朝元', '吸星大法', '金钟神笈', '回春要术', '化血魔功', '崔金断玉', '万剑朝宗', '法天象地', '破甲秘术', '普渡众仙', '仁心真经', '五色神诀', '御火秘典']
  for (const skillName of skillNames) {
    items.push({ name: skillName, quality: '白色' })
  }
  return items
})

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

  // Clear any stale handlers from previous mount
  socketCleanups.forEach(fn => fn())
  socketCleanups.length = 0

  const socket = getSocket()
  if (socket) {
    const onMemberJoined = (data: any) => {
      ui.showToast(`${data.member?.name || data.memberName || '新成员'} 加入了队伍`, 'info')
      loadTeam()
    }
    socket.on('team:member_joined', onMemberJoined)
    socketCleanups.push(() => socket.off('team:member_joined', onMemberJoined))

    const onDisbanded = () => { currentTeam.value = null; showTeamPanel.value = false; ui.showToast('队伍已解散','info') }
    socket.on('team:disbanded', onDisbanded)
    socketCleanups.push(() => socket.off('team:disbanded', onDisbanded))

    const onMemberLeft = () => { loadTeam() }
    socket.on('team:member_left', onMemberLeft)
    socketCleanups.push(() => socket.off('team:member_left', onMemberLeft))

    const onBattleResult = (data: any) => {
      battleResult.value = data
      loadTeam()
      loadMaps() // Refresh map unlock states after team battle
    }
    socket.on('team:battle_result', onBattleResult)
    socketCleanups.push(() => socket.off('team:battle_result', onBattleResult))

    const onBattleEnd = () => { loadTeam() }
    socket.on('team:battleEnd', onBattleEnd)
    socketCleanups.push(() => socket.off('team:battleEnd', onBattleEnd))

    // Handle battle start errors — restore team panel so user sees feedback
    const onError = (e: any) => {
      if (e.code === 8010 || e.code === 8004 || e.code === 7002) {
        ui.showToast(e.message, 'error')
        showTeamPanel.value = true
        loadTeam()
      }
    }
    socket.on('error', onError)
    socketCleanups.push(() => socket.off('error', onError))

    // Navigate all team members to the real-time battle view
    let navigatingToBattle = false
    const onBattleStarted = (data: any) => {
      if (data.teamId && !navigatingToBattle && router.currentRoute.value.path !== '/team-battle/' + data.teamId) {
        navigatingToBattle = true
        currentTeam.value = null
        showTeamPanel.value = false
        router.push(`/team-battle/${data.teamId}`).finally(() => { navigatingToBattle = false })
      }
    }
    socket.on('team:battleStarted', onBattleStarted)
    socketCleanups.push(() => socket.off('team:battleStarted', onBattleStarted))

    // Rejoin team room after socket reconnection (room membership lost on reconnect)
    const onReconnect = () => {
      if (currentTeam.value) {
        socket.emit('team:create', { teamId: currentTeam.value.teamId })
      }
    }
    socket.on('connect', onReconnect)
    socketCleanups.push(() => socket.off('connect', onReconnect))

    // DaoYi arena update — refresh status when holder changes
    const onDaoYiUpdate = () => {
      if (poolTab.value === 'daoyi') {
        loadDaoYiStatus()
      }
    }
    socket.on('daoyi:update', onDaoYiUpdate)
    socketCleanups.push(() => socket.off('daoyi:update', onDaoYiUpdate))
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
  if (tab === 'daoyi') {
    loadDaoYiStatus()
    startDaoYiTimers()
  } else {
    stopDaoYiTimers()
    if (daoYiBattleActive.value) {
      closeDaoYiBattle()
    }
  }
})

onUnmounted(() => {
  stopBossCooldownTimer()
  stopDaoYiTimers()
  stopDaoYiBattleLoop()
  socketCleanups.forEach(fn => fn())
  socketCleanups.length = 0
})


function handleSoloBattle(mapId: number) {
  const map = maps.value.find(m => m.id === mapId)
  if (!map) return
  const needStamina = map.type === '圣墟' ? 10 : 5
  if (!characterStore.character || characterStore.character.stamina < needStamina) { ui.showToast(`体力不足，需要${needStamina}点体力`, 'error'); return }
  if (!map?.isUnlocked) { ui.showToast('地图未解锁', 'error'); return }
  if (map.type === '圣墟' && (!characterStore.character.heavenTokens || characterStore.character.heavenTokens < 1)) {
    ui.showToast('仙界令牌不足，挑战圣墟需要 1 个仙界令牌', 'error'); return
  }
  if (currentTeam.value) {
    ui.showToast('请先退出当前队伍', 'error'); return
  }
  closeDetail()
  router.push(`/battle/${mapId}`)
}

async function handleTeamCreate(mapId: number) {
  const map = maps.value.find(m => m.id === mapId)
  const needStamina = map?.type === '圣墟' ? 10 : 5
  if (!characterStore.character || characterStore.character.stamina < needStamina) { ui.showToast(`体力不足，需要${needStamina}点体力`, 'error'); return }
  if (!map?.isUnlocked) { ui.showToast('地图未解锁', 'error'); return }
  // 圣墟额外检查
  if (map.type === '圣墟' && (!characterStore.character.heavenTokens || characterStore.character.heavenTokens < 1)) {
    ui.showToast('仙界令牌不足，挑战圣墟需要 1 个仙界令牌', 'error'); return
  }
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
    const msg = e?.message || ''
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
  const socket = getSocket()
  if (!socket) {
    ui.showToast('网络连接异常，无法发送招募', 'error')
    return
  }
  const mapCfg = maps.value.find(m => m.id === currentTeam.value.mapId)
  socket.emit('team:recruit', { teamId: currentTeam.value.teamId, mapName: mapCfg?.name || `地图${currentTeam.value.mapId}` })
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
  } catch(e: any) { ui.showToast(e?.message || '操作失败','error') }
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
  const map = maps.value.find(m => m.id === mapId)
  const needStamina = map?.type === '圣墟' ? 10 : 5
  if (!characterStore.character || characterStore.character.stamina < needStamina) { ui.showToast(`体力不足，需要${needStamina}点体力`, 'error'); return }
  if (!map?.isUnlocked) { ui.showToast('地图未解锁', 'error'); return }
  // 圣墟额外检查
  if (map.type === '圣墟' && (!characterStore.character.heavenTokens || characterStore.character.heavenTokens < 1)) {
    ui.showToast('仙界令牌不足，挑战圣墟需要 1 个仙界令牌', 'error'); return
  }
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
  } catch(e: any) { ui.showToast(e?.message || '加入失败','error') }
  finally { joiningTeamId.value = null }
}
</script>

<template>
  <div class="max-w-5xl mx-auto space-y-5 pb-6">
    <!-- Team dialog (4 slots) -->
    <Teleport to="body">
      <div v-if="currentTeam && showTeamPanel" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)"
           @click.self="showTeamPanel = false">
        <div class="relative w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border p-5"
             style="border-color: rgba(212,165,116,0.15); background: var(--bg-modal-content);">
          <!-- Header -->
          <div class="text-center mb-4">
            <div class="text-xs text-depth-400 mb-1">
              队伍 · {{ maps.find(m => m.id === currentTeam.mapId)?.name || '' }}
            </div>
            <div v-if="maps.find(m => m.id === currentTeam.mapId)?.type === '圣墟' && currentTeam.status === 'recruiting'"
                 class="text-[10px] text-gold-400/70 mb-1">消耗 仙界令牌×1 + 体力×10</div>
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
                       style="background: rgba(var(--color-overlay-rgb), 0.06); border: 1px solid rgba(220,76,60,0.15);">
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
                      background: isTeamLeader ? 'rgba(248,113,113,0.1)' : 'rgba(var(--color-overlay-rgb), 0.04)',
                      border: '1px solid ' + (isTeamLeader ? 'rgba(248,113,113,0.2)' : 'rgba(var(--color-overlay-rgb), 0.06)'),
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
                      background: isTeamLeader ? 'rgba(248,113,113,0.1)' : 'rgba(var(--color-overlay-rgb), 0.04)',
                      border: '1px solid ' + (isTeamLeader ? 'rgba(248,113,113,0.2)' : 'rgba(var(--color-overlay-rgb), 0.06)'),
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
        <button class="text-xs pb-2.5 ml-6 font-medium transition-colors relative"
                :class="poolTab === 'shengxu' ? 'text-depth-100' : 'text-depth-400 hover:text-depth-200'"
                @click="poolTab = 'shengxu'">
          圣墟
          <span v-if="poolTab === 'shengxu'" class="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style="background: #f472b6"></span>
        </button>
        <button class="text-xs pb-2.5 ml-6 font-medium transition-colors relative"
                :class="poolTab === 'daoyi' ? 'text-depth-100' : 'text-depth-400 hover:text-depth-200'"
                @click="poolTab = 'daoyi'">
          道奕
          <span v-if="poolTab === 'daoyi'" class="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style="background: #c084fc"></span>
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
                 borderColor: canChallenge(map) ? mapTheme(map.id).color + '33' : 'rgba(var(--color-overlay-rgb), 0.06)',
                 background: canChallenge(map) ? mapTheme(map.id).color + '12' : 'rgba(var(--color-overlay-rgb), 0.02)',
                 color: canChallenge(map) ? mapTheme(map.id).color : '#555',
               }">
            {{ mapTheme(map.id).char }}
          </div>
          <!-- Info -->
          <div class="flex-1 min-w-0">
            <div class="text-sm font-medium" :class="canChallenge(map) ? 'text-depth-100' : 'text-depth-500'">{{ map.name }}</div>
            <div class="text-[10px] text-depth-400 mt-0.5">×{{ map.monsterCount }} 怪物 · {{ map.unlockRealm }}</div>
            <div class="text-[9px] text-jade-400/60 mt-0.5">挑战成功消耗5体力，失败不消耗体力</div>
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

      <!-- 圣墟 list -->
      <div v-if="poolTab === 'shengxu'" class="space-y-2 animate-fade-in">
        <div class="flex items-center gap-2 text-[10px] text-depth-400 mb-1">
          <span class="text-[#f472b6] font-medium">{{ shengxuMaps.filter(m => canChallenge(m)).length }}/{{ shengxuMaps.length }}</span>
          <span>已解锁 · 终极之地</span>
        </div>
        <div v-for="map in shengxuMaps" :key="map.id"
             class="group cursor-pointer rounded-lg border transition-all duration-200 flex items-center gap-4 px-4 py-3"
             :class="selectedMap?.id === map.id
               ? 'border-[#f472b6]/25 bg-[#f472b6]/05'
               : 'border-white/[0.06] hover:border-[#f472b6]/20 hover:bg-[#f472b6]/03'"
             @click="handleMapClick(map)">
          <!-- Theme icon -->
          <div class="w-10 h-10 rounded-lg flex items-center justify-center text-base font-bold shrink-0 border"
               :style="{
                 borderColor: canChallenge(map) ? mapTheme(map.id).color + '44' : 'rgba(var(--color-overlay-rgb), 0.06)',
                 background: canChallenge(map) ? mapTheme(map.id).color + '15' : 'rgba(var(--color-overlay-rgb), 0.02)',
                 color: canChallenge(map) ? mapTheme(map.id).color : '#555',
               }">
            {{ mapTheme(map.id).char }}
          </div>
          <!-- Info -->
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2">
              <div class="text-sm font-medium" :class="canChallenge(map) ? 'text-depth-100' : 'text-depth-500'">{{ map.name }}</div>
              <span class="text-[9px] px-1.5 py-0.5 rounded border"
                    style="background:rgba(244,114,182,0.1); border-color:rgba(244,114,182,0.2); color:#f472b6;">圣墟</span>
            </div>
            <div class="text-[10px] text-depth-400 mt-0.5">×{{ map.monsterCount }} 怪物 · 消耗仙界令牌 ×1 + 体力 ×10</div>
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

      <!-- 道奕 · 擂台 -->
      <div v-if="poolTab === 'daoyi'" class="animate-fade-in">
        <div v-if="daoYiLoading" class="flex items-center justify-center py-16">
          <span class="text-depth-400 text-sm animate-breathe">探测道奕擂台...</span>
        </div>
        <template v-else-if="daoYiStatus">
          <!-- Status badge -->
          <div class="flex items-center gap-2 text-[10px] text-depth-400 mb-3">
            <template v-if="daoYiStatus.isCooldown">
              <span class="text-[#c084fc]/60">休战中</span>
              <span class="text-depth-500">· {{ daoYiCooldownText }}后开启</span>
            </template>
            <template v-else-if="daoYiStatus.isOccupied">
              <span class="text-[#c084fc]/60">擂台已开启</span>
              <span class="text-depth-500">· 坚守倒计时</span>
              <span v-if="daoYiStatus.battleInProgress" class="text-[#f59e0b]/80 ml-2">⚔ 有人正在挑战</span>
            </template>
            <template v-else>
              <span class="text-jade-400/60">擂台空置</span>
              <span class="text-depth-500">· 速来占领</span>
            </template>
          </div>

          <!-- Arena card -->
          <div class="rounded-lg border p-5"
               :style="{
                 borderColor: daoYiStatus.isCooldown ? 'rgba(192,132,252,0.1)' : 'rgba(192,132,252,0.2)',
                 background: daoYiStatus.isCooldown ? 'rgba(192,132,252,0.02)' : 'rgba(192,132,252,0.05)',
               }">
            <!-- Holder info -->
            <div class="flex items-center gap-4">
              <!-- Arena icon -->
              <div class="w-12 h-12 rounded-lg flex items-center justify-center text-lg font-bold shrink-0 border overflow-hidden"
                   :style="{
                     borderColor: daoYiStatus.isCooldown ? 'rgba(100,100,100,0.3)' : (daoYiStatus.holder?.avatar ? 'rgba(110,231,183,0.2)' : 'rgba(192,132,252,0.3)'),
                     background: daoYiStatus.isCooldown ? 'rgba(100,100,100,0.1)' : (daoYiStatus.holder?.avatar ? 'transparent' : 'rgba(192,132,252,0.12)'),
                     color: daoYiStatus.isCooldown ? '#666' : '#c084fc',
                   }">
                <img v-if="daoYiStatus.holder?.avatar" :src="daoYiStatus.holder.avatar" class="w-full h-full object-cover" alt="" />
                <span v-else>{{ daoYiStatus.isCooldown ? '休' : (daoYiStatus.holder ? (daoYiStatus.holder.name?.[0] || '?') : '奕') }}</span>
              </div>
              <div class="flex-1 min-w-0">
                <template v-if="daoYiStatus.isCooldown">
                  <div class="text-sm font-medium text-depth-400">休战中</div>
                  <div class="text-xs text-depth-500 mt-0.5">奖励已发放，擂台暂时封闭</div>
                  <div class="text-[10px] text-[#c084fc]/60 mt-1">{{ daoYiCooldownText }}后重新开启</div>
                </template>
                <template v-else-if="daoYiStatus.holder">
                  <div class="flex items-center gap-2">
                    <div class="text-sm font-bold text-depth-100">{{ daoYiStatus.holder.name }}</div>
                    <span class="realm-badge-sm inline-block">
                      {{ daoYiStatus.holder.realm }}{{ ['一','二','三','四','五','六','七','八','九'][(daoYiStatus.holder.realmLevel||1)-1] }}重
                    </span>
                    <button class="text-[10px] px-1.5 py-0.5 rounded transition-colors"
                            style="background: rgba(192,132,252,0.08); border: 1px solid rgba(192,132,252,0.15); color: #c084fc;"
                            @click.stop="viewingCharacterId = daoYiStatus.holder.id">
                      查看
                    </button>
                  </div>
                  <div class="mt-2">
                    <div class="flex items-center gap-2 text-xs">
                      <span class="text-depth-400">坚守倒计时</span>
                      <span class="text-gold-400 font-mono font-bold">{{ daoYiCountdownText }}</span>
                    </div>
                    <div class="relative w-full h-1.5 mt-1 rounded-full overflow-hidden"
                         style="background: rgba(var(--color-overlay-rgb), 0.08)">
                      <div class="absolute inset-y-0 left-0 rounded-full transition-all duration-1000"
                           :style="{
                             width: (daoYiStatus.holder.holdElapsed / 1800000 * 100) + '%',
                             background: 'linear-gradient(90deg, #c084fc, #6ee7b7)',
                           }"></div>
                    </div>
                  </div>
                </template>
                <template v-else>
                  <div class="text-sm font-medium text-depth-300">无人占领</div>
                  <div class="text-xs text-depth-500 mt-0.5">消耗1本挑战书即可挑战擂台，坚守30分钟获得最终奖励</div>
                </template>
              </div>
            </div>

            <!-- Action buttons -->
            <div class="mt-4 flex gap-2">
              <template v-if="daoYiStatus.isCooldown">
                <button class="flex-1 py-2 text-xs rounded transition-colors cursor-not-allowed"
                        style="background: rgba(var(--color-overlay-rgb), 0.04); border: 1px solid rgba(var(--color-overlay-rgb), 0.06); color: #666;">
                  休战中
                </button>
              </template>
              <template v-else-if="!daoYiStatus.isOccupied">
                <button class="flex-1 py-2 text-xs rounded transition-colors"
                        style="background: rgba(192,132,252,0.12); border: 1px solid rgba(192,132,252,0.2); color: #c084fc;"
                        @click="handleDaoYiOccupy">
                  占领擂台
                </button>
              </template>
              <template v-else-if="!daoYiStatus.isHolder">
                <button v-if="daoYiStatus.battleInProgress"
                        class="flex-1 py-2 text-xs rounded cursor-not-allowed"
                        style="background: rgba(var(--color-overlay-rgb), 0.04); border: 1px solid rgba(var(--color-overlay-rgb), 0.06); color: #666;">
                  挑战中，请稍后
                </button>
                <button v-else class="flex-1 py-2 text-xs rounded transition-colors relative"
                        :style="{
                          background: daoYiBattleLoading ? 'rgba(var(--color-overlay-rgb), 0.04)' : 'rgba(192,132,252,0.12)',
                          border: '1px solid rgba(192,132,252,0.2)',
                          color: daoYiBattleLoading ? '#666' : '#c084fc',
                        }"
                        :disabled="daoYiBattleLoading"
                        @click="handleDaoYiChallenge">
                  {{ daoYiBattleLoading ? '挑战中...' : '挑战擂台' }}
                </button>
              </template>
            </div>
          </div>

          <!-- Points & Shop -->
          <div class="mt-4 flex items-center justify-between rounded-lg border px-4 py-3"
               style="border-color: rgba(192,132,252,0.1); background: rgba(192,132,252,0.03);">
            <div class="flex items-center gap-2 text-xs">
              <span class="text-depth-400">擂台积分</span>
              <span class="text-gold-400 font-bold">{{ daoYiStatus.myPoints || 0 }}</span>
            </div>
            <button class="text-xs px-3 py-1.5 rounded transition-colors"
                    style="background: rgba(192,132,252,0.1); border: 1px solid rgba(192,132,252,0.15); color: #c084fc;"
                    @click="daoYiShowShop = true">
              积分商店
            </button>
          </div>

          <!-- Challenge Log -->
          <div v-if="daoYiStatus.challengeLog?.length" class="mt-3 rounded-lg border px-4 py-3"
               style="border-color: rgba(var(--color-overlay-rgb), 0.06); background: rgba(var(--color-overlay-rgb), 0.01);">
            <div class="text-[10px] tracking-wider text-depth-500 font-medium mb-2">挑战记录</div>
            <div class="space-y-1 max-h-32 overflow-y-auto scroll-container">
              <div v-for="(log, idx) in daoYiStatus.challengeLog" :key="idx"
                   class="flex items-center justify-between text-[11px]">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="text-depth-300 truncate">{{ log.challengerName }}</span>
                  <span class="text-depth-500 text-[10px]">vs</span>
                  <span class="text-jade-300 truncate font-medium">{{ log.holderName }}</span>
                  <span class="shrink-0" :class="log.result === 'win' ? 'text-jade-400' : 'text-crimson-400'">
                    {{ log.result === 'win' ? '胜' : '负' }}
                  </span>
                </div>
                <span class="text-depth-500 shrink-0 ml-2">{{ new Date(log.timestamp).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) }}</span>
              </div>
            </div>
          </div>
        </template>

        <!-- No data -->
        <div v-else class="flex flex-col items-center justify-center py-16 text-center">
          <div class="text-2xl mb-3 opacity-20">⚔</div>
          <p class="text-sm text-depth-400 mb-1">道奕擂台</p>
          <p class="text-xs text-depth-500">天道酬勤，强者居之</p>
        </div>
      </div>

      <!-- ======== Map detail dialog ======== -->
      <Teleport to="body">
        <div v-if="selectedMap" class="fixed inset-0 z-50 flex items-center justify-center p-4"
             style="background: var(--bg-modal-overlay)"
             @click.self="closeDetail">
          <div class="relative w-full max-w-lg animate-fade-in overflow-hidden rounded-lg border"
               :style="{
                 borderColor: selectedMap.type === '仙界' ? 'rgba(212,165,116,0.15)' : selectedMap.type === '圣墟' ? 'rgba(244,114,182,0.2)' : 'rgba(var(--color-overlay-rgb), 0.06)',
                 background: 'var(--bg-modal-content)',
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
                       style="background: var(--bg-section); border: var(--border-section)"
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
              <div v-if="detailTab === 'drops'" class="max-h-56 overflow-y-auto scroll-container -mx-1 px-1 space-y-3">
                <!-- Solo/Team toggle for 凡间 maps -->
                <div v-if="selectedMap.type === '凡间'" class="flex gap-2 pt-1">
                  <button class="text-[11px] px-3 py-1 rounded font-medium transition-colors"
                          :class="!showSoloDrops
                            ? 'bg-jade-400/12 text-jade-400 border border-jade-400/20'
                            : 'text-depth-400 border border-white/[0.06] hover:text-depth-200'"
                          @click="showSoloDrops = false">
                    组队掉落
                  </button>
                  <button class="text-[11px] px-3 py-1 rounded font-medium transition-colors"
                          :class="showSoloDrops
                            ? 'bg-jade-400/12 text-jade-400 border border-jade-400/20'
                            : 'text-depth-400 border border-white/[0.06] hover:text-depth-200'"
                          @click="showSoloDrops = true">
                    单人挑战
                  </button>
                </div>

                <!-- ═══ TEAM DROPS (full) ═══ -->
                <template v-if="!showSoloDrops">
                  <!-- Equipment drops -->
                  <template v-if="equipDropItems.length > 0">
                    <div class="flex items-center gap-2 pt-2">
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                      <span class="text-[10px] font-bold tracking-wider text-depth-400">装备掉落</span>
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                    </div>
                    <div class="grid grid-cols-4 gap-1.5">
                      <div v-for="item in equipDropItems" :key="item.name"
                           class="rounded overflow-hidden border-2 border-solid bg-white/[0.02] bg-cover bg-center relative aspect-square flex flex-col items-center justify-end cursor-default"
                           :style="item.quality === '彩色'
    ? { border: '2px solid transparent', borderImage: 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc) 1', backgroundImage: 'url(' + item.image + ')' }
    : { borderColor: QUALITY_HEX[item.quality], backgroundImage: 'url(' + item.image + ')' }">
                        <span class="text-[10px] font-medium leading-tight truncate w-full text-center px-0.5 pb-0.5 bg-depth-900/60"
                              :style="qualityTextStyle(item.quality)">
                          {{ item.name }}
                        </span>
                      </div>
                    </div>
                  </template>

                  <!-- Herb + 灵泉 + 异火 drops -->
                  <template v-if="herbDropItems.length > 0">
                    <div class="flex items-center gap-2 pt-1">
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                      <span class="text-[10px] font-bold tracking-wider text-depth-400">草药掉落</span>
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                    </div>
                    <div class="grid grid-cols-4 gap-1.5">
                      <div v-for="item in herbDropItems" :key="item.name"
                           class="rounded overflow-hidden border-2 border-solid bg-white/[0.02] bg-cover bg-center relative aspect-square flex flex-col items-center justify-end cursor-default"
                           :style="item.quality === '彩色'
    ? { border: '2px solid transparent', borderImage: 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc) 1', backgroundImage: 'url(' + getEquipImage(item.name) + ')' }
    : { borderColor: QUALITY_HEX[item.quality], backgroundImage: 'url(' + getEquipImage(item.name) + ')' }">
                        <span class="text-[10px] font-medium leading-tight truncate w-full text-center px-0.5 pb-0.5 bg-depth-900/60"
                              :style="qualityTextStyle(item.quality)">
                          {{ item.name }}
                        </span>
                      </div>
                    </div>
                  </template>

                  <!-- Skill drops -->
                  <template v-if="skillDropItems.length > 0">
                    <div class="flex items-center gap-2 pt-1">
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                      <span class="text-[10px] font-bold tracking-wider text-depth-400">功法掉落</span>
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                    </div>
                    <div class="grid grid-cols-4 gap-1.5">
                      <div v-for="sk in skillDropItems" :key="sk.name + sk.quality"
                           class="rounded overflow-hidden border-2 border-solid bg-white/[0.02] bg-cover bg-center relative aspect-square flex flex-col items-center justify-end cursor-default"
                           :style="sk.quality === '彩色'
    ? { border: '2px solid transparent', borderImage: 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc) 1', backgroundImage: 'url(/img/gongfa.png)' }
    : { borderColor: QUALITY_HEX[sk.quality], backgroundImage: 'url(/img/gongfa.png)' }">
                        <span class="text-[10px] font-medium leading-tight truncate w-full text-center px-0.5 pb-0.5 bg-depth-900/60"
                              :style="qualityTextStyle(sk.quality)">
                          {{ sk.name }}
                        </span>
                      </div>
                    </div>
                  </template>

                  <!-- Special drops -->
                  <template v-if="specialDropItems.length > 0">
                    <div class="flex items-center gap-2 pt-1">
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                      <span class="text-[10px] font-bold tracking-wider text-depth-400">特殊掉落</span>
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                    </div>
                    <div class="grid grid-cols-4 gap-1.5">
                      <div v-for="sp in specialDropItems" :key="sp.name"
                           class="rounded overflow-hidden border-2 border-solid bg-white/[0.02] bg-cover bg-center relative aspect-square flex flex-col items-center justify-end cursor-default"
                           :style="sp.quality === '彩色'
    ? { border: '2px solid transparent', borderImage: 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc) 1', backgroundImage: 'url(' + getEquipImage(sp.name) + ')' }
    : { borderColor: QUALITY_HEX[sp.quality], backgroundImage: 'url(' + getEquipImage(sp.name) + ')' }">
                        <span class="text-[10px] font-medium leading-tight truncate w-full text-center px-0.5 pb-0.5 bg-depth-900/60"
                              :style="qualityTextStyle(sp.quality)">
                          {{ sp.name }}
                        </span>
                      </div>
                    </div>
                  </template>

                  <!-- Enchant material -->
                  <template v-if="currentEnchantMaterials.length > 0">
                    <div class="flex items-center gap-2 pt-1">
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                      <span class="text-[10px] font-bold tracking-wider text-depth-400">附魔材料</span>
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                    </div>
                    <div class="grid grid-cols-4 gap-1.5">
                      <div v-for="mat in currentEnchantMaterials" :key="mat.materialName"
                           class="group rounded overflow-hidden border-2 border-solid bg-white/[0.02] bg-cover bg-center relative aspect-square flex flex-col items-center justify-end cursor-default"
                           :style="{ borderColor: QUALITY_HEX['金色'], backgroundImage: 'url(' + getEquipImage(mat.materialName) + ')' }">
                        <span class="text-[10px] font-medium leading-tight truncate w-full text-center px-0.5 pb-0.5 bg-depth-900/60"
                              :style="qualityTextStyle('金色')">
                          {{ mat.materialName }}
                        </span>
                        <!-- Tooltip on hover -->
                        <div class="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 rounded text-[10px] leading-relaxed pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-10"
                             style="background:rgba(10,10,15,0.95); border:1px solid rgba(212,165,116,0.2); color:#c4c1ba;">
                          <div class="text-gold-400 font-bold mb-1">{{ mat.materialName }}</div>
                          <div class="text-depth-400 mb-1">{{ mat.description }}</div>
                          <div class="text-depth-500">击败 <span class="text-jade-400/70">{{ mat.bossName }}</span> 后获得 · 50% 概率</div>
                        </div>
                      </div>
                    </div>
                  </template>
                </template>

                <!-- ═══ SOLO DROPS (reduced) ═══ -->
                <template v-if="showSoloDrops">
                  <!-- Solo equipment drops (white-blue) -->
                  <template v-if="soloEquipDropItems.length > 0">
                    <div class="flex items-center gap-2 pt-2">
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                      <span class="text-[10px] font-bold tracking-wider text-depth-400">装备掉落</span>
                      <span class="text-[9px] text-depth-500">白~蓝</span>
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                    </div>
                    <div class="grid grid-cols-4 gap-1.5">
                      <div v-for="item in soloEquipDropItems" :key="item.name + item.quality"
                           class="rounded overflow-hidden border-2 border-solid bg-white/[0.02] bg-cover bg-center relative aspect-square flex flex-col items-center justify-end cursor-default"
                           :style="{ borderColor: QUALITY_HEX[item.quality], backgroundImage: 'url(' + item.image + ')' }">
                        <span class="text-[10px] font-medium leading-tight truncate w-full text-center px-0.5 pb-0.5 bg-depth-900/60"
                              :style="qualityTextStyle(item.quality)">
                          {{ item.name }}
                        </span>
                      </div>
                    </div>
                  </template>

                  <!-- Solo herb drops (white only, no 灵泉/异火) -->
                  <template v-if="soloHerbDropItems.length > 0">
                    <div class="flex items-center gap-2 pt-1">
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                      <span class="text-[10px] font-bold tracking-wider text-depth-400">草药掉落</span>
                      <span class="text-[9px] text-depth-500">白色</span>
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                    </div>
                    <div class="grid grid-cols-4 gap-1.5">
                      <div v-for="item in soloHerbDropItems" :key="item.name"
                           class="rounded overflow-hidden border-2 border-solid bg-white/[0.02] bg-cover bg-center relative aspect-square flex flex-col items-center justify-end cursor-default"
                           :style="{ borderColor: QUALITY_HEX[item.quality], backgroundImage: 'url(' + getEquipImage(item.name) + ')' }">
                        <span class="text-[10px] font-medium leading-tight truncate w-full text-center px-0.5 pb-0.5 bg-depth-900/60"
                              :style="qualityTextStyle(item.quality)">
                          {{ item.name }}
                        </span>
                      </div>
                    </div>
                  </template>

                  <!-- Solo skill drops (white only) -->
                  <template v-if="soloSkillDropItems.length > 0">
                    <div class="flex items-center gap-2 pt-1">
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                      <span class="text-[10px] font-bold tracking-wider text-depth-400">功法掉落</span>
                      <span class="text-[9px] text-depth-500">白色</span>
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                    </div>
                    <div class="grid grid-cols-4 gap-1.5">
                      <div v-for="sk in soloSkillDropItems" :key="sk.name"
                           class="rounded overflow-hidden border-2 border-solid bg-white/[0.02] bg-cover bg-center relative aspect-square flex flex-col items-center justify-end cursor-default"
                           :style="{ borderColor: QUALITY_HEX[sk.quality], backgroundImage: 'url(/img/gongfa.png)' }">
                        <span class="text-[10px] font-medium leading-tight truncate w-full text-center px-0.5 pb-0.5 bg-depth-900/60"
                              :style="qualityTextStyle(sk.quality)">
                          {{ sk.name }}
                        </span>
                      </div>
                    </div>
                  </template>

                  <!-- Solo: 挑战书 -->
                  <template v-if="selectedMap.type === '凡间'">
                    <div class="flex items-center gap-2 pt-1">
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                      <span class="text-[10px] font-bold tracking-wider text-depth-400">特殊掉落</span>
                      <div class="h-px flex-1 bg-white/[0.06]"></div>
                    </div>
                    <div class="grid grid-cols-4 gap-1.5">
                      <div class="rounded overflow-hidden border-2 border-solid bg-white/[0.02] bg-cover bg-center relative aspect-square flex flex-col items-center justify-end cursor-default"
                           :style="{ borderColor: QUALITY_HEX['金色'], backgroundImage: 'url(/img/tiaozhanshu.png)' }">
                        <span class="text-[10px] font-medium leading-tight truncate w-full text-center px-0.5 pb-0.5 bg-depth-900/60"
                              :style="qualityTextStyle('金色')">
                          挑战书
                        </span>
                      </div>
                    </div>
                  </template>

                  <!-- Solo hint -->
                  <div class="text-[10px] text-depth-500 italic text-center pt-1 pb-1">
                    单人挑战只掉落以上物品 · 组队可获得完整掉落
                  </div>
                </template>

                <!-- Consumption -->
                <div class="flex items-center gap-2 pt-1">
                  <div class="h-px flex-1 bg-white/[0.06]"></div>
                  <span class="text-[10px] font-bold tracking-wider text-depth-400">消耗</span>
                  <div class="h-px flex-1 bg-white/[0.06]"></div>
                </div>
                <div class="flex items-center gap-2 text-xs text-depth-400 px-1 pb-1">
                  <span>体力：<span class="text-jade-400 font-medium">{{ selectedMap.type === '圣墟' ? '10' : '5' }}/次</span></span>
                  <span v-if="selectedMap.type === '圣墟'" class="text-depth-500">·</span>
                  <span v-if="selectedMap.type === '圣墟'">仙界令牌：<span class="text-gold-400 font-medium">×1/次</span></span>
                </div>
              </div>
            </div>

            <!-- Action buttons -->
            <div class="px-5 pb-5 pt-1 flex gap-2">
              <button class="flex-1 py-2 text-sm font-medium rounded-lg transition-all duration-200"
                      :class="canEnterMap(selectedMap)
                        ? 'bg-jade-400/10 text-jade-400 border border-jade-400/15 hover:bg-jade-400/15 hover:border-jade-400/25'
                        : 'bg-white/[0.04] text-depth-500 border border-white/[0.06] cursor-not-allowed opacity-40'"
                      :disabled="!canEnterMap(selectedMap)"
                      @click="handleSoloBattle(selectedMap.id)">
                单人挑战
              </button>
              <button class="flex-1 py-2 text-sm font-medium rounded-lg transition-all duration-200"
                      :class="canEnterMap(selectedMap)
                        ? 'bg-white/[0.04] text-depth-200 border border-white/[0.06] hover:bg-white/[0.08]'
                        : 'bg-white/[0.04] text-depth-500 border border-white/[0.06] cursor-not-allowed opacity-40'"
                      :disabled="!canEnterMap(selectedMap)"
                      @click="handleTeamCreate(selectedMap.id)">
                创建队伍
              </button>
              <button class="flex-1 py-2 text-sm font-medium rounded-lg transition-all duration-200"
                      :class="canEnterMap(selectedMap)
                        ? 'bg-white/[0.04] text-depth-200 border border-white/[0.06] hover:bg-white/[0.08]'
                        : 'bg-white/[0.04] text-depth-500 border border-white/[0.06] cursor-not-allowed opacity-40'"
                      :disabled="!canEnterMap(selectedMap)"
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
             style="background: var(--bg-modal-overlay)" @click.self="closeMonsterDetail">
          <div class="w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
               :style="{ background: 'var(--bg-modal-content)' }"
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
              </div>

              <!-- Attributes content -->
              <div class="max-h-80 overflow-y-auto scroll-container -mx-1 px-1">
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

                <!-- Attributes grid -->
                <div class="grid grid-cols-4 gap-2 text-[11px] mb-3">
                  <div v-for="key in monsterAttrKeys" :key="key"
                       class="flex flex-col items-center p-1.5 rounded" style="background: rgba(var(--color-overlay-rgb), 0.02)">
                    <span class="font-medium" :class="formatAttrColor(key)">{{ formatAttrLabel(key) }}</span>
                    <span class="text-depth-200 font-bold">{{ formatAttrValue(key, monsterDetail[key] || 0) }}</span>
                  </div>
                </div>

                <!-- Active skills -->
                <div v-if="monsterDetail.activeSkills?.length" class="mb-2 p-3 rounded-lg" style="background: rgba(var(--color-overlay-rgb), 0.02); border: 1px solid rgba(var(--color-overlay-rgb), 0.04)">
                  <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-1.5">主动技能</div>
                  <div class="flex gap-1.5 flex-wrap">
                    <span v-for="as in monsterDetail.activeSkills" :key="as.name"
                          class="text-[10px] px-1.5 py-0.5 rounded" style="background: rgba(var(--color-overlay-rgb), 0.03)">
                      <span :style="qualityTextStyle(as.rarity)">{{ as.name }}</span>
                    </span>
                  </div>
                </div>

                <!-- Passive skills -->
                <div v-if="monsterDetail.passives?.length" class="p-3 rounded-lg" style="background: rgba(var(--color-overlay-rgb), 0.02); border: 1px solid rgba(var(--color-overlay-rgb), 0.04)">
                  <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-1.5">被动技能</div>
                  <div class="flex gap-1.5 flex-wrap">
                    <span v-for="p in monsterDetail.passives" :key="p.name"
                          class="text-[10px] px-1.5 py-0.5 rounded" style="background: rgba(var(--color-overlay-rgb), 0.03)">
                      <span :style="qualityTextStyle(p.rarity, '#999')">{{ p.name }}</span>
                    </span>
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
             style="background: var(--bg-modal-overlay)"
             @click.self="closeBossDetail">
          <div class="relative w-full max-w-lg animate-fade-in overflow-hidden rounded-lg border"
               style="border-color: rgba(212,165,116,0.15); background: var(--bg-modal-content);">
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
                       class="flex flex-col items-center p-1.5 rounded" style="background: rgba(var(--color-overlay-rgb), 0.02)">
                    <span class="text-depth-400/70 font-medium">{{ formatAttrLabel(key) }}</span>
                    <span class="text-depth-200 font-bold">{{ formatAttrValue(key, heavenBoss[key] || 0) }}</span>
                  </div>
                </div>

                <!-- Active skills -->
                <div v-if="heavenBoss.activeSkills?.length"
                     class="mb-2 p-3 rounded-lg" style="background: rgba(var(--color-overlay-rgb), 0.02); border: 1px solid rgba(var(--color-overlay-rgb), 0.04)">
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
                     class="p-3 rounded-lg" style="background: rgba(var(--color-overlay-rgb), 0.02); border: 1px solid rgba(var(--color-overlay-rgb), 0.04)">
                  <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-1.5">被动技能</div>
                  <div class="flex gap-1.5 flex-wrap">
                    <span v-for="p in heavenBoss.passives" :key="p.name"
                          class="text-[10px] px-1.5 py-0.5 rounded" style="background: rgba(var(--color-overlay-rgb), 0.03)">
                      <span :style="qualityTextStyle(p.rarity, '#999')">{{ p.name }}</span>
                    </span>
                  </div>
                </div>
              </div>

              <!-- Drops tab -->
              <div v-if="bossDetailTab === 'drops'" class="max-h-72 overflow-y-auto scroll-container -mx-1 px-1">
                <div class="space-y-2">
                  <div class="p-3 rounded-lg" style="background: rgba(var(--color-overlay-rgb), 0.02); border: 1px solid rgba(var(--color-overlay-rgb), 0.04)">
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

                  <div class="p-3 rounded-lg" style="background: rgba(var(--color-overlay-rgb), 0.02); border: 1px solid rgba(var(--color-overlay-rgb), 0.04)">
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

                  <div class="p-3 rounded-lg" style="background: rgba(var(--color-overlay-rgb), 0.02); border: 1px solid rgba(var(--color-overlay-rgb), 0.04)">
                    <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-2">说明</div>
                    <div class="text-[11px] text-depth-400 leading-relaxed">
                      · 每次刷新首领属性与技能随机生成<br>
                      · 全服共享血量，按伤害排行发放奖励<br>
                      · 击败后 1 小时冷却，冷却结束后刷新新首领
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
                  <div class="p-3 rounded-lg mb-2" style="background: rgba(var(--color-overlay-rgb), 0.02); border: 1px solid rgba(var(--color-overlay-rgb), 0.04)">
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
                         class="p-2.5 rounded-lg" style="background: rgba(var(--color-overlay-rgb), 0.015); border: 1px solid rgba(var(--color-overlay-rgb), 0.03)">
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

            <!-- Cost hint -->
            <div class="px-5 pb-2 flex items-center justify-center gap-2 text-[10px] text-depth-400">
              <span class="text-jade-400/60">首次免费</span>
              <span class="text-depth-500">·</span>
              <span class="text-gold-400/60">再次挑战消耗</span>
              <span class="text-gold-400 font-medium">挑战书 ×1</span>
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
                      style="background: rgba(var(--color-overlay-rgb), 0.03); border: var(--border-section-strong); color: #a8a5a0;"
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
           style="background: var(--bg-modal-overlay);">
        <div class="card w-full max-w-sm mx-4 p-6 animate-fade-in">
          <h2 class="text-sm font-bold text-depth-100 mb-4 text-center">招募中的队伍</h2>
          <div class="divider mb-4"></div>
          <div v-if="availableTeams.length === 0" class="text-depth-400 text-xs text-center py-6">暂无可加入的队伍</div>
          <div v-else class="space-y-2 max-h-60 overflow-y-auto scroll-container">
            <div v-for="t in availableTeams" :key="t.teamId"
                 class="flex items-center justify-between p-3 rounded" style="background: var(--bg-section); border: 1px solid rgba(var(--color-overlay-rgb), 0.05)">
              <div>
                <div class="text-sm text-depth-100 font-medium">{{ t.leaderName }} 的队伍</div>
                <div class="text-xs text-depth-400 mt-0.5">成员: {{ t.memberCount }}/4</div>
              </div>
              <button class="text-xs px-3 py-1.5 rounded transition-opacity" :disabled="joiningTeamId === t.teamId"
                      :style="{
                        background: joiningTeamId === t.teamId ? 'rgba(var(--color-overlay-rgb), 0.05)' : 'rgba(212,165,116,0.1)',
                        border: '1px solid ' + (joiningTeamId === t.teamId ? 'rgba(var(--color-overlay-rgb), 0.08)' : 'rgba(212,165,116,0.15)'),
                        color: joiningTeamId === t.teamId ? '#666' : '#d4a574',
                        cursor: joiningTeamId === t.teamId ? 'not-allowed' : 'pointer',
                      }"
                      @click="handleJoinTeam(t.teamId)">{{ joiningTeamId === t.teamId ? '加入队伍中...' : '加入队伍' }}</button>
            </div>
          </div>
          <button class="w-full mt-4 py-2 text-sm rounded" style="background: rgba(var(--color-overlay-rgb), 0.03); border: var(--border-section-strong); color: #a8a5a0;" @click="showTeamList = false">关闭</button>
        </div>
      </div>
    </Teleport>

    <!-- Player Profile Modal -->
    <PlayerInfoModal :character-id="viewingCharacterId" @close="closeMemberProfile" />

    <!-- Battle result dialog -->
    <Teleport to="body">
      <div v-if="battleResult" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)"
           @click.self="battleResult = null">
        <div class="relative w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border p-6"
             :style="{
               borderColor: battleResult.victory ? 'rgba(110,231,183,0.2)' : 'rgba(248,113,113,0.2)',
               background: 'var(--bg-modal-content)',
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
            <div class="flex items-center justify-between py-2 px-3 rounded" style="background: rgba(var(--color-overlay-rgb), 0.03); border: 1px solid rgba(var(--color-overlay-rgb), 0.05)">
              <span class="text-xs text-depth-300">修为</span>
              <span class="text-sm font-bold text-jade-400">+{{ battleResult.rewards.expPerMember }}</span>
            </div>
            <div class="flex items-center justify-between py-2 px-3 rounded" style="background: rgba(var(--color-overlay-rgb), 0.03); border: 1px solid rgba(var(--color-overlay-rgb), 0.05)">
              <span class="text-xs text-depth-300">灵石</span>
              <span class="text-sm font-bold text-gold-400">+{{ battleResult.rewards.totalStones || 0 }}</span>
            </div>
            <!-- Items -->
            <div v-if="dropItems.length" class="pt-1">
              <div class="text-xs text-depth-400 mb-2">掉落物品</div>
              <div v-for="(item, idx) in dropItems" :key="idx"
                   class="text-xs py-1.5 px-3 rounded mb-1"
                   style="background: var(--bg-section); border: var(--border-section)">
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

    <!-- 道奕 · 积分商店 -->
    <Teleport to="body">
      <div v-if="daoYiShowShop" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)"
           @click.self="daoYiShowShop = false">
        <div class="relative w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border p-5"
             style="border-color: rgba(192,132,252,0.15); background: var(--bg-modal-content);">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-sm font-bold text-depth-100">
              <span class="text-[#c084fc]">奕</span> 积分商店
            </h3>
            <div class="text-xs text-depth-400">
              积分: <span class="text-gold-400 font-bold">{{ daoYiStatus?.myPoints || 0 }}</span>
            </div>
          </div>
          <div class="space-y-2">
            <div v-for="item in (daoYiStatus?.shop || [])" :key="item.name"
                 class="flex items-center justify-between p-3 rounded-lg"
                 style="background: rgba(var(--color-overlay-rgb), 0.03); border: 1px solid rgba(var(--color-overlay-rgb), 0.06);">
              <div class="flex items-center gap-3">
                <div class="text-sm text-depth-100">{{ item.name }}</div>
                <div class="text-xs text-depth-400">{{ item.price }} 积分</div>
              </div>
              <button class="text-xs px-3 py-1.5 rounded transition-colors"
                      :disabled="daoYiExchanging || (daoYiStatus?.myPoints || 0) < item.price"
                      :style="{
                        background: (daoYiStatus?.myPoints || 0) >= item.price ? 'rgba(192,132,252,0.1)' : 'rgba(var(--color-overlay-rgb), 0.03)',
                        border: '1px solid ' + ((daoYiStatus?.myPoints || 0) >= item.price ? 'rgba(192,132,252,0.2)' : 'rgba(var(--color-overlay-rgb), 0.06)'),
                        color: (daoYiStatus?.myPoints || 0) >= item.price ? '#c084fc' : '#555',
                        cursor: (daoYiStatus?.myPoints || 0) >= item.price ? 'pointer' : 'not-allowed',
                      }"
                      @click="handleDaoYiExchange(item.name)">
                {{ daoYiExchanging ? '兑换中...' : '兑换' }}
              </button>
            </div>
          </div>
          <button class="w-full mt-4 py-2 text-xs rounded transition-colors"
                  style="background: rgba(var(--color-overlay-rgb), 0.04); border: 1px solid rgba(var(--color-overlay-rgb), 0.06); color: #a8a5a0;"
                  @click="daoYiShowShop = false">
            关闭
          </button>
        </div>
      </div>
    </Teleport>

    <!-- ===== 道奕 · 战斗覆盖层 ===== -->
    <Teleport to="body">
      <div v-if="daoYiBattleActive || daoYiBattleResult" class="daoyi-battle-overlay">
        <div class="daoyi-battle-container">
          <!-- TopBar -->
          <div class="daoyi-topbar">
            <div class="daoyi-topbar__left">
              <span class="text-xs px-2 py-0.5 rounded-full"
                    :style="{
                      background: daoYiBattleResult ? 'rgba(var(--color-overlay-rgb), 0.03)' : 'rgba(110,231,183,0.1)',
                      border: '1px solid ' + (daoYiBattleResult ? 'rgba(var(--color-overlay-rgb), 0.08)' : 'rgba(110,231,183,0.15)'),
                      color: daoYiBattleResult ? 'rgba(var(--color-overlay-rgb), 0.4)' : '#6ee7b7',
                    }">
                <span v-if="!daoYiBattleResult" class="inline-block w-1.5 h-1.5 rounded-full bg-jade-400 mr-1 animate-pulse"></span>
                {{ daoYiBattleResult ? '结束' : '战斗中' }}
              </span>
              <h1 class="daoyi-topbar__title">道奕 · 挑战</h1>
            </div>
            <div class="daoyi-topbar__right">
              <button v-if="!daoYiBattleResult" class="daoyi-topbar__close-btn" @click="closeDaoYiBattle">✕</button>
            </div>
          </div>

          <!-- Arena -->
          <div class="daoyi-field">
            <!-- Defender (Holder) -->
            <div class="daoyi-field__monsters">
              <div v-if="daoYiDefender" class="entity-cell">
                <MonsterUnit :monster="daoYiDefender" :index="0" :is-dead="daoYiDefender.hp <= 0" />
                <div class="entity-floats">
                  <div v-for="f in daoYiDefenderFloats()" :key="f.id"
                       class="float-num" :class="'fn-' + f.type"
                       :style="{ '--x': (f.xOffset || 0) + 'px' }">{{ f.text }}</div>
                </div>
              </div>
              <div v-else class="flex items-center justify-center py-8">
                <span class="text-depth-400 text-sm animate-breathe">加载中...</span>
              </div>
            </div>

            <!-- VS divider -->
            <div class="daoyi-field__vs">
              <span class="daoyi-field__vs-line"></span>
              <span class="daoyi-field__vs-text">VS</span>
              <span class="daoyi-field__vs-line"></span>
            </div>

            <!-- Challenger (Player) -->
            <div class="daoyi-field__player-area">
              <div class="entity-cell">
                <PlayerUnit v-if="daoYiPlayer" :player="daoYiPlayer" :name="daoYiPlayerName" />
                <div class="entity-floats">
                  <div v-for="f in daoYiPlayerFloatsFn()" :key="f.id"
                       class="float-num" :class="'fn-' + f.type"
                       :style="{ '--x': (f.xOffset || 0) + 'px' }">{{ f.text }}</div>
                </div>
              </div>
            </div>
          </div>

          <!-- SkillBar -->
          <SkillBar v-if="daoYiBattleActive && daoYiPlayer"
                    :skills="daoYiSkills" :passive-skills="daoYiPassiveSkills"
                    :auto-battle="false" :battle-active="daoYiBattleActive"
                    :battle-result="daoYiBattleResult" hide-controls stack-passives
                    @skill-click="(idx: number) => { if ((daoYiSkills[idx]?.remainingCooldown || 0) <= 0) daoYiPendingSkill = idx }" />

          <!-- Result Modal -->
          <div v-if="daoYiBattleResult" class="daoyi-result-overlay">
            <div class="daoyi-result" :class="daoYiBattleResult.victory ? 'daoyi-result--victory' : 'daoyi-result--defeat'">
              <button class="daoyi-result__close" @click="closeDaoYiBattle">✕</button>
              <div class="daoyi-result__icon" :class="daoYiBattleResult.victory ? 'icon-victory' : 'icon-defeat'">
                {{ daoYiBattleResult.victory ? '胜' : '败' }}
              </div>
              <h2 class="daoyi-result__title" :class="daoYiBattleResult.victory ? 'title-victory' : 'title-defeat'">
                {{ daoYiBattleResult.victory ? '挑战成功' : '挑战失败' }}
              </h2>
              <div class="daoyi-result__rewards">
                <div class="daoyi-result__reward-row">
                  <span class="daoyi-result__reward-label">修为</span>
                  <span class="daoyi-result__reward-value daoyi-result__reward-value--jade">+{{ daoYiBattleResult.expGained || 0 }}</span>
                </div>
                <div class="daoyi-result__reward-row">
                  <span class="daoyi-result__reward-label">灵石</span>
                  <span class="daoyi-result__reward-value">+{{ daoYiBattleResult.stonesGained || 0 }}</span>
                </div>
                <div class="daoyi-result__reward-row">
                  <span class="daoyi-result__reward-label">擂台积分</span>
                  <span class="daoyi-result__reward-value">+{{ daoYiBattleResult.arenaPoints || 0 }}</span>
                </div>
              </div>
              <div class="daoyi-result__actions">
                <button @click="closeDaoYiBattle" class="daoyi-btn daoyi-btn--primary">
                  确 认
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
/* ===== DaoYi Battle Overlay ===== */
.daoyi-battle-overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-modal-overlay);
  backdrop-filter: blur(10px);
  animation: arena-fade-in 0.3s ease;
  padding: 16px;
}
.daoyi-battle-container {
  width: 100%;
  max-width: 640px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.daoyi-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: var(--bg-modal-content);
  border: var(--border-section);
  border-radius: 0.5rem;
  gap: 8px;
}
.daoyi-topbar__left { display: flex; align-items: center; gap: 10px; }
.daoyi-topbar__right { display: flex; align-items: center; gap: 10px; }
.daoyi-topbar__title {
  font-size: 15px; font-weight: 700;
  color: #d4a574;
  font-family: 'Noto Serif SC', 'STSong', serif;
  letter-spacing: 0.12em;
}
.daoyi-topbar__close-btn {
  width: 28px; height: 28px;
  display: flex; align-items: center; justify-content: center;
  border: none; border-radius: 4px;
  background: rgba(var(--color-overlay-rgb), 0.04);
  color: rgba(var(--color-overlay-rgb), 0.3);
  font-size: 14px; cursor: pointer;
  transition: all 0.2s; font-family: inherit;
}
.daoyi-topbar__close-btn:hover {
  background: rgba(var(--color-overlay-rgb), 0.08);
  color: rgba(var(--color-overlay-rgb), 0.6);
}
.daoyi-field {
  position: relative;
  border-radius: 0.5rem;
  background: var(--bg-modal-content);
  border: var(--border-section);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
  padding: 28px 16px;
  overflow: hidden;
}
.daoyi-field__monsters { display: flex; justify-content: center; min-height: 80px; }
.daoyi-field__vs {
  display: flex; align-items: center; justify-content: center;
  gap: 12px; padding: 8px 0; margin: 8px 0 4px;
}
.daoyi-field__vs-line {
  flex: 1; height: 1px;
  background: linear-gradient(90deg, transparent, rgba(192,132,252,0.2), transparent);
}
.daoyi-field__vs-text {
  font-size: 12px; font-weight: 700; letter-spacing: 0.15em;
  color: rgba(192,132,252,0.4);
}
.daoyi-field__player-area { display: flex; justify-content: center; min-height: 60px; margin-top: 4px; }
.entity-cell { position: relative; display: flex; flex-direction: column; align-items: center; }
.entity-floats { position: absolute; bottom: 100%; left: 50%; pointer-events: none; z-index: 30; width: 0; height: 0; }
.float-num {
  position: absolute; bottom: 0; left: 0; font-weight: 800; white-space: nowrap;
  font-family: 'Noto Serif SC', serif; pointer-events: none;
  will-change: transform, opacity; transform: translateZ(0);
}

/* ===== Float Animations ===== */
.fn-player_attack { font-size: 17px; color: #d4a574; text-shadow: 0 2px 12px rgba(212,165,116,0.3),0 0 24px rgba(0,0,0,0.8); animation: anim-attack 0.9s ease-out both; }
.fn-monster_attack { font-size: 17px; color: #dc4c3c; text-shadow: 0 2px 12px rgba(220,76,60,0.35),0 0 24px rgba(0,0,0,0.8); animation: anim-damage 0.8s ease-out both; }
.fn-crit { font-size: 23px; color: #facc15; text-shadow: 0 0 20px rgba(250,204,21,0.5),0 0 40px rgba(250,204,21,0.2),0 2px 8px rgba(0,0,0,0.9); animation: anim-crit 1.0s ease-out both; }
.fn-skill { font-size: 17px; color: #c084fc; text-shadow: 0 2px 16px rgba(192,132,252,0.35),0 0 24px rgba(0,0,0,0.8); animation: anim-skill 1.1s ease-out both; }
.fn-heal { font-size: 17px; color: #6ee7b7; text-shadow: 0 2px 16px rgba(110,231,183,0.3),0 0 24px rgba(0,0,0,0.8); animation: anim-heal 1.3s ease-out both; }
.fn-shield { font-size: 17px; color: #60a5fa; text-shadow: 0 2px 16px rgba(96,165,250,0.3),0 0 24px rgba(0,0,0,0.8); animation: anim-shield 1.0s ease-out both; }
.fn-burn { font-size: 16px; color: #fb923c; text-shadow: 0 2px 12px rgba(251,146,60,0.3),0 0 20px rgba(0,0,0,0.8); animation: anim-burn 1.0s ease-out both; }
.fn-passive { font-size: 14px; color: #34d399; text-shadow: 0 1px 8px rgba(52,211,153,0.25),0 0 16px rgba(0,0,0,0.8); animation: anim-passive 1.0s ease-out both; }
.fn-dodge { font-size: 15px; color: #a8a5a0; text-shadow: 0 0 12px rgba(168,165,160,0.25),0 0 20px rgba(0,0,0,0.8); animation: anim-dodge 0.85s ease-out both; }

@keyframes anim-attack {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(14px) scale(0.5); }
  12% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) translateY(-3px) scale(1.18); }
  28% { transform: translateZ(0) translateX(var(--x,0px)) translateY(0) scale(1); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-32px) scale(0.88); }
}
@keyframes anim-damage {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)); }
  8% { opacity: 1; transform: translateZ(0) translateX(calc(var(--x,0px) - 4px)); }
  16% { transform: translateZ(0) translateX(calc(var(--x,0px) + 4px)); }
  24% { transform: translateZ(0) translateX(calc(var(--x,0px) - 2px)); }
  32% { transform: translateZ(0) translateX(var(--x,0px)); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-28px); }
}
@keyframes anim-crit {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) scale(0.2); }
  10% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) scale(1.45); }
  22% { transform: translateZ(0) translateX(var(--x,0px)) scale(1.08); }
  35% { transform: translateZ(0) translateX(var(--x,0px)) scale(1.18); }
  65% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) translateY(-12px) scale(1.08); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-38px) scale(0.75); }
}
@keyframes anim-skill {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-24px) scale(0.6); }
  18% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) translateY(2px) scale(1.12); }
  32% { transform: translateZ(0) translateX(var(--x,0px)) translateY(0) scale(1); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-28px) scale(0.82); }
}
@keyframes anim-heal {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(6px); }
  18% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) translateY(-2px); }
  40% { transform: translateZ(0) translateX(calc(var(--x,0px) - 5px)) translateY(-8px); }
  65% { transform: translateZ(0) translateX(calc(var(--x,0px) + 4px)) translateY(-16px); }
  100% { opacity: 0; transform: translateZ(0) translateX(calc(var(--x,0px) - 2px)) translateY(-32px); }
}
@keyframes anim-shield {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) scale(0.4); }
  14% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) scale(1.25); }
  30% { transform: translateZ(0) translateX(var(--x,0px)) scale(1); }
  70% { opacity: 0.9; transform: translateZ(0) translateX(var(--x,0px)) scale(0.95); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) scale(0.85) translateY(-12px); }
}
@keyframes anim-burn {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)); }
  10% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)); }
  25% { opacity: 0.7; transform: translateZ(0) translateX(var(--x,0px)) translateY(-6px); }
  40% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) translateY(-10px); }
  55% { opacity: 0.6; transform: translateZ(0) translateX(var(--x,0px)) translateY(-14px); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-32px); }
}
@keyframes anim-passive {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(4px); }
  15% { opacity: 0.85; transform: translateZ(0) translateX(var(--x,0px)) translateY(0); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-22px); }
}
@keyframes anim-dodge {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(4px) scale(0.7); }
  10% { opacity: 0.9; transform: translateZ(0) translateX(calc(var(--x,0px) - 6px)) translateY(-2px) scale(1.05); }
  30% { opacity: 0.7; transform: translateZ(0) translateX(calc(var(--x,0px) + 4px)) translateY(-8px) scale(0.95); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-28px) scale(0.8); }
}
@keyframes arena-fade-in { from { opacity: 0; } to { opacity: 1; } }
.daoyi-result-overlay {
  position: absolute; inset: 0;
  display: flex; align-items: center; justify-content: center;
  z-index: 20;
  background: rgba(0,0,0,0.55); backdrop-filter: blur(4px);
}
.daoyi-result {
  width: calc(100% - 32px); max-width: 320px;
  border-radius: 0.75rem; padding: 32px 24px 24px;
  text-align: center; animation: arena-fade-in 0.3s ease;
  position: relative;
}
.daoyi-result--victory { background: var(--bg-modal-content); border: 1px solid rgba(110,231,183,0.25); }
.daoyi-result--defeat { background: var(--bg-modal-content); border: 1px solid rgba(220,76,60,0.25); }
.daoyi-result__close {
  position: absolute; top: 8px; right: 8px;
  width: 24px; height: 24px; border: none; border-radius: 4px;
  background: transparent; color: rgba(var(--color-overlay-rgb), 0.3);
  cursor: pointer; font-size: 14px;
  display: flex; align-items: center; justify-content: center;
}
.daoyi-result__close:hover { background: rgba(var(--color-overlay-rgb), 0.06); color: rgba(var(--color-overlay-rgb), 0.5); }
.daoyi-result__icon {
  width: 52px; height: 52px; margin: 0 auto 10px;
  display: flex; align-items: center; justify-content: center;
  font-size: 24px; font-weight: 800; border-radius: 50%;
}
.daoyi-result__icon.icon-victory { background: rgba(110,231,183,0.12); color: #6ee7b7; border: 2px solid rgba(110,231,183,0.2); }
.daoyi-result__icon.icon-defeat { background: rgba(220,76,60,0.12); color: #dc4c3c; border: 2px solid rgba(220,76,60,0.2); }
.daoyi-result__title { font-size: 18px; font-weight: 700; font-family: 'Noto Serif SC', 'STSong', serif; letter-spacing: 0.1em; }
.title-victory { color: #6ee7b7; }
.title-defeat { color: #dc4c3c; }
.daoyi-result__rewards { margin-top: 12px; }
.daoyi-result__reward-row {
  display: flex; align-items: center; justify-content: space-between;
  padding: 6px 12px; background: rgba(var(--color-overlay-rgb), 0.02);
  border-radius: 6px; margin-bottom: 4px;
}
.daoyi-result__reward-label { font-size: 12px; color: rgba(var(--color-overlay-rgb), 0.4); }
.daoyi-result__reward-value { font-size: 13px; font-weight: 700; color: #d4a574; }
.daoyi-result__reward-value--jade { color: #6ee7b7; }
.daoyi-result__actions { margin-top: 16px; }
.daoyi-btn {
  display: inline-block; padding: 10px 32px; font-size: 13px;
  font-weight: 600; border-radius: 6px; border: none;
  cursor: pointer; transition: all 0.15s; font-family: inherit;
}
.daoyi-btn--primary { background: rgba(192,132,252,0.1); border: 1px solid rgba(192,132,252,0.2); color: #c084fc; }
.daoyi-btn--primary:hover { background: rgba(192,132,252,0.15); }
</style>
