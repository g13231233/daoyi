<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { getSetBonuses, getEquipment, getBag, getSkills, uploadAvatar, unequipSkill, unequipAllSkills, saveSkillScheme, switchSkillScheme, unequipItem } from '../services/gameApi'
import { formatNumber } from '../utils/format'
import { QUALITY_HEX, qualityTextStyle, affixTextStyle, getEquipImage, REALMS, EQUIPMENT_SLOTS, SLOT_PIECE_NAMES, PILL_QUALITIES, computeEquipPower, qBorder, getTierFromSet, tierBadgeStyle } from '../utils/constants'
import { useNameEffect } from '../composables/useNameEffect'

const characterStore = useCharacterStore()
const ui = useUiStore()
const { effectClass, hasSparkles, effectOn } = useNameEffect()
const char = computed(() => characterStore.character)

// Avatar upload
const avatarInput = ref<HTMLInputElement | null>(null)
const uploading = ref(false)

function triggerAvatarPick() {
  avatarInput.value?.click()
}

async function handleAvatarFile(e: Event) {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    ui.showToast('请选择图片文件', 'error')
    return
  }
  if (file.size > 500 * 1024) {
    ui.showToast('图片不能超过500KB', 'error')
    return
  }
  uploading.value = true
  try {
    const reader = new FileReader()
    const base64 = await new Promise<string>((resolve, reject) => {
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
    const r: any = await uploadAvatar(base64)
    if (r.code === 0 && characterStore.character) {
      characterStore.character.avatar = r.data.avatar
      ui.showToast('头像已更新', 'success')
    }
  } catch {
    ui.showToast('上传失败', 'error')
  } finally {
    uploading.value = false
    target.value = ''
  }
}

const setBonuses = ref<any[]>([])
const activeBuffs = ref<any[]>([])
const allSkills = ref<any[]>([])
const equipment = ref<any[]>([])
const equippedMap = computed(() => {
  const map: Record<number, any> = {}
  for (const eq of equipment.value) {
    if (eq.isEquipped) {
      map[eq.equipSlot] = eq
    }
  }
  return map
})

const SLOT_CHARS: Record<number, string> = {
  0: '⚔', 1: '⛨', 2: '冠', 3: '甲', 4: '掌', 5: '履', 6: '靴',
}

const MAX_SKILL_SLOTS = 5
const MAX_ACTIVE_SLOTS = 1
const MAX_PASSIVE_SLOTS = 4
const MAX_PILL_SLOTS = 5

const pillSlots = computed(() => {
  const slots = []
  for (let i = 0; i < MAX_PILL_SLOTS; i++) {
    slots.push(activeBuffs.value[i] || null)
  }
  return slots
})

const selectedEquip = ref<any>(null)
function selectEquip(eq: any) {
  if (!eq) return
  selectedEquip.value = eq
}
function closeEquipDetail() { selectedEquip.value = null }
async function hUnequipEquip() {
  const eq = selectedEquip.value
  if (!eq) return
  try {
    await unequipItem(eq._id)
    selectedEquip.value = null
    ui.showToast('卸下成功', 'success')
    await Promise.all([characterStore.fetchCharacter(), loadEquipment(), loadSetBonuses()])
  } catch (e: any) {
    ui.showToast(e?.message || '卸下失败', 'error')
  }
}

const selectedSkill = ref<any>(null)
function selectSkill(skill: any) {
  if (!skill) return
  selectedSkill.value = skill
}
function closeSkillDetail() { selectedSkill.value = null }

async function hUnequipSkill(skillId: string) {
  try {
    await unequipSkill(skillId)
    selectedSkill.value = null
    await characterStore.fetchCharacter()
    await autoSaveScheme()
    await loadSkills()
  } catch (e: any) {
    ui.showToast(e?.message || '卸下失败', 'error')
  }
}

const selectedBuff = ref<any>(null)
function selectBuff(buff: any) {
  if (!buff) return
  selectedBuff.value = buff
}
function closeBuffDetail() { selectedBuff.value = null }

const PILL_DESC: Record<string, string> = {
  '突破丹': '提高突破概率，每颗+5%成功率',
  '疏经丹': '增加20%修为获取速度',
  '活血丹': '战斗中每秒恢复1%最大气血',
  '攻法丹': '增加10%普攻伤害和技能伤害',
  '防法丹': '受到的所有伤害减少10%',
  '龙涎丹': '在血量掉到10%自动恢复30%最大气血',
  '浩元丹': '在血量掉到10%自动恢复100%最大气血',
  '云虚丹': '获得10000经验值',
  '玄清丹': '获得升至下一级所需的全部经验',
  '金鼎丹': '战斗中获得护盾，护盾值为最大气血的20%',
  '辟邪丹': '开局损失30%当前气血，增加20%普攻伤害',
  '体力丹': '恢复10体力',
}

const BUFF_EFFECT_NAMES: Record<string, string> = {
  expBoost: '经验获取', hpRegen: '气血恢复', attackBoost: '普攻伤害',
  skillBoost: '技能伤害', defenseBoost: '伤害减免', breakthroughRate: '突破概率',
  healPct: '气血恢复', expGain: '经验值', expToNext: '升级经验',
  shieldPct: '护盾', hpCostPct: '气血消耗', battleHpCostPct: '气血消耗',
  battleAtkBoostPct: '普攻伤害', staminaGain: '体力恢复',
}

function formatBuffEffect(key: string, val: number): string {
  const name = BUFF_EFFECT_NAMES[key] || key
  if (['expBoost', 'hpRegen', 'attackBoost', 'skillBoost', 'defenseBoost',
       'breakthroughRate', 'healPct', 'shieldPct', 'hpCostPct',
       'battleHpCostPct', 'battleAtkBoostPct'].includes(key)) {
    return `${name} +${(val * 100)}%`
  }
  return `${name} +${val}`
}

const SLOT_PIECE_NAMES: Record<number, string> = {
  0: '武器', 1: '头冠', 2: '胸甲', 3: '手套', 4: '护腿', 5: '战靴',
  6: '法器', 7: '披风',
}

function eqSlotStyle(slotIdx: number) {
  const eq = equippedMap.value[slotIdx]
  if (eq) {
    return {
      background: QUALITY_HEX[eq.quality] + '0a',
      ...qBorder(eq.quality, '1.5px'),
    }
  }
  return {
    background: 'rgba(var(--color-overlay-rgb), 0.015)',
    border: '1.5px dashed rgba(var(--color-overlay-rgb), 0.06)',
  }
}

function formatAffixName(type: string): string {
  const map: Record<string, string> = {
    attack: '普攻伤害', skill: '技能伤害', defense: '防御',
    hp: '气血上限', dodge: '闪避',
    critRate: '暴击率', critDmg: '暴击伤害',
    crit_rate: '暴击率', crit_dmg: '暴击伤害',
    lifeSteal: '生命偷取', controlImmune: '免疫控制',
    block: '格挡', thorns: '反震', penetrate: '穿透', healAmplify: '治疗加深',
    '气血': '气血上限', '防御力': '防御', '攻速': '攻击速度',
  }
  return map[type] || type
}

function stripSetSuffix(name: string): string {
  if (!name) return ''
  return name.replace('套装', '')
}

const equippedSetBonusMap = computed(() => {
  const map: Record<number, any> = {}
  for (const eq of equipment.value) {
    if (eq.isEquipped && eq.setName) {
      const set = setBonuses.value.find((s: any) => s.setName === eq.setName)
      if (set) {
        map[eq.equipSlot] = {
          setName: set.setName,
          count: set.count,
          bonuses: Object.entries(set.bonuses || {})
            .map(([tier, info]: [string, any]) => ({
              tier, desc: info.desc || info,
              unlocked: info.unlocked ?? (set.count >= parseInt(tier)),
            }))
            .sort((a, b) => parseInt(a.tier) - parseInt(b.tier)),
        }
      }
    }
  }
  return map
})

const equippedSkillList = computed(() => {
  const equippedIds = char.value?.equippedSkills || []
  return allSkills.value.filter((s: any) => equippedIds.includes(s._id))
})

const skillSlots = computed(() => {
  if (!char.value) return []
  const realmIdx = REALMS.indexOf(char.value.realm)
  const unlockedSlots = Math.min(realmIdx + 1, MAX_SKILL_SLOTS)
  const equipped = equippedSkillList.value

  // Separate active and passive
  const activeSkill = equipped.find((s: any) => s.skillType === 'active') || null
  const passives = equipped.filter((s: any) => s.skillType === 'passive')

  const unlockRealms = ['练气', '筑基', '金丹', '元婴', '化神']
  const slots = []
  // Slot 0: Active (always slot 1)
  slots.push({
    unlocked: unlockedSlots >= 1,
    skill: activeSkill,
    label: unlockRealms[0],
    slotLabel: '主动',
  })
  // Slots 1-4: Passive (slots 2-5)
  for (let i = 0; i < MAX_PASSIVE_SLOTS; i++) {
    slots.push({
      unlocked: unlockedSlots >= (i + 2),
      skill: passives[i] || null,
      label: unlockRealms[i + 1] || '',
      slotLabel: `被动${i + 1}`,
    })
  }
  return slots
})

const attributeList = computed(() => {
  if (!char.value) return []
  const a = char.value.attributes
  return [
    { label: '气血上限', value: a.maxHp, color: 'text-depth-100' },
    { label: '普攻伤害', value: a.attack, color: 'text-depth-100' },
    { label: '技能伤害', value: a.skill, color: 'text-depth-100' },
    { label: '防御', value: a.defense, color: 'text-depth-100' },
    { label: '暴击率', value: a.critRate + '%', color: 'text-depth-100' },
    { label: '暴击伤害', value: a.critDmg + '%', color: 'text-depth-100' },
    { label: '闪避', value: a.dodge + '%', color: 'text-depth-100' },
    { label: '命中', value: a.hit + '%', color: 'text-depth-100' },
    { label: '福缘', value: a.fortune + '', color: 'text-depth-100' },
    { label: '攻击速度', value: a.speed + '/秒', color: 'text-depth-100' },
    { label: '生命偷取', value: a.lifeSteal + '%', color: 'text-depth-100' },
    { label: '免疫控制', value: a.controlImmune + '%', color: 'text-depth-100' },
    { label: '格挡', value: a.block + '%', color: 'text-depth-100' },
    { label: '反震', value: a.thorns + '%', color: 'text-depth-100' },
    { label: '穿透', value: a.penetrate + '%', color: 'text-depth-100' },
    { label: '治疗加深', value: a.healAmplify + '%', color: 'text-depth-100' },
  ]
})

onMounted(async () => {
  await characterStore.fetchCharacter()
  await Promise.all([
    loadSetBonuses(),
    loadEquipment(),
    loadActiveBuffs(),
    loadSkills(),
  ])
})

// Re-fetch skills when character data is reloaded (e.g. equip/unequip from BagPanel)
watch(() => characterStore.character, () => {
  if (!characterStore.character) return
  loadSkills()
})

async function loadSetBonuses() {
  try { const r: any = await getSetBonuses(); if (r.code === 0 && r.data) setBonuses.value = r.data } catch { /* ignore */ }
}
async function loadEquipment() {
  try { const r: any = await getEquipment(); equipment.value = r.data || [] } catch { /* ignore */ }
}
async function loadActiveBuffs() {
  try { const r: any = await getBag(); activeBuffs.value = r.data?.activeBuffs || [] } catch { /* ignore */ }
}
async function loadSkills() {
  try { const r: any = await getSkills(); allSkills.value = r.data?.skills || []; schemes.value = r.data?.schemes || [] } catch { /* ignore */ }
}

const schemes = ref<any[]>([])

// 当前选中的方案
const activeSchemeIndex = ref(1)
watch(() => char.value?.skillSchemeIndex, (val) => {
  if (val !== null && val !== undefined) activeSchemeIndex.value = val
}, { immediate: true })

async function hSelectScheme(index: number) {
  activeSchemeIndex.value = index
  try {
    await switchSkillScheme(index)
    selectedSkill.value = null
    await Promise.all([loadSkills(), characterStore.fetchCharacter()])
  } catch (e: any) {
    ui.showToast(e?.message || '切换失败', 'error')
  }
}

async function hUnequipAll() {
  const ids = char.value?.equippedSkills || []
  if (ids.length === 0) {
    ui.showToast('当前方案没有装备功法', 'info')
    return
  }
  try {
    await unequipAllSkills()
    selectedSkill.value = null
    await characterStore.fetchCharacter()
    await autoSaveScheme()
    await loadSkills()
  } catch (e: any) {
    ui.showToast(e?.message || '卸下失败', 'error')
  }
}

async function autoSaveScheme() {
  const index = activeSchemeIndex.value
  const current = schemes.value.find(s => s.schemeIndex === index)
  const name = (current?.name && current.name !== '默认方案') ? current.name : `方案${index}`
  const ids = char.value?.equippedSkills || []
  try {
    await saveSkillScheme(index, name, ids)
  } catch { /* 自动保存失败不影响主操作 */ }
}

const showNamingDialog = ref(false)
const schemeNameInput = ref('')
const nameInputRef = ref<HTMLInputElement | null>(null)

function hOpenNaming() {
  const current = schemes.value.find(s => s.schemeIndex === activeSchemeIndex.value)
  const storedName = current?.name
  schemeNameInput.value = (storedName && storedName !== '默认方案') ? storedName : ''
  showNamingDialog.value = true
  nextTick(() => nameInputRef.value?.focus())
}

async function hConfirmNaming() {
  const name = schemeNameInput.value.trim()
  if (name.length < 2 || name.length > 3) {
    ui.showToast('方案名称需为2-3个字', 'error')
    return
  }
  const ids = char.value?.equippedSkills || []
  const index = activeSchemeIndex.value
  try {
    await saveSkillScheme(index, name, ids)
    ui.showToast('命名成功', 'success')
    showNamingDialog.value = false
    await Promise.all([loadSkills(), characterStore.fetchCharacter()])
  } catch (e: any) {
    ui.showToast(e?.message || '命名失败', 'error')
  }
}
</script>

<template>
  <div class="character-view-root">
    <div v-if="char" class="max-w-5xl mx-auto space-y-5 pb-6">

      <!-- ========================================================== -->
      <!-- MOBILE LAYOUT (< lg) — 完整的角色界面                      -->
      <!-- ========================================================== -->
      <div class="lg:hidden">
        <!-- Mobile Profile Header -->
        <div class="card card-jade p-4 animate-fade-in relative">
          <div class="flex items-center gap-4 mb-3">
            <div class="relative shrink-0" @click="triggerAvatarPick">
              <div class="w-14 h-14 rounded-xl overflow-hidden border-2 border-jade-400/20 flex items-center justify-center cursor-pointer transition-all duration-200 hover:border-jade-400/40 hover:shadow-lg hover:shadow-jade-400/05 active:scale-95"
                   :style="{ background: char.avatar ? 'transparent' : 'linear-gradient(135deg, rgba(110,231,183,0.12), rgba(110,231,183,0.04))' }">
                <img v-if="char.avatar" :src="char.avatar" class="w-full h-full object-cover" alt="" />
                <span v-else class="text-xl font-bold text-jade-400 font-ink">{{ char.name[0] }}</span>
              </div>
              <div class="absolute inset-0 rounded-xl flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity duration-200 cursor-pointer"
                   style="background: var(--bg-dark-overlay)">
                <svg v-if="!uploading" class="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="17 8 12 3 7 8"/>
                  <line x1="12" y1="3" x2="12" y2="15"/>
                </svg>
                <svg v-else class="w-5 h-5 text-white animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                  <circle cx="12" cy="12" r="10" stroke-dasharray="32" stroke-dashoffset="32"/>
                </svg>
              </div>
            </div>
            <input ref="avatarInput" type="file" accept="image/*" class="hidden" @change="handleAvatarFile" />
            <div class="flex-1 min-w-0">
              <div :class="['text-base font-bold truncate font-ink', effectOn ? effectClass : 'text-depth-100']">
                {{ char.name }}<span class="text-depth-400 ml-1 text-base font-bold">{{ char.gender === 'male' ? '男' : '女' }}</span>
              </div>
              <div class="realm-badge-sm mt-1 inline-block">{{ characterStore.realmDisplay }}</div>
            </div>
          </div>
          <div>
            <div class="flex items-center justify-between text-[10px] mb-1">
              <span class="text-jade-400/80 font-medium">体 力</span>
              <span class="text-depth-300 font-bold">{{ char.stamina }} / {{ char.maxStamina }}</span>
            </div>
            <div class="spirit-bar">
              <div class="spirit-bar-fill" :style="{ width: characterStore.staminaPercent + '%' }"></div>
            </div>
          </div>
        </div>

        <!-- Mobile: Equipment -->
        <div class="card card-gold p-5 md:p-6 mt-5">
          <h2 class="card-title flex items-center gap-2">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M20 6h-4V4c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2z"/>
            </svg>
            装备
          </h2>
          <div class="pt-4 pb-2 select-none">
            <div class="grid grid-cols-4 gap-y-4 gap-x-3 justify-items-center">
              <div v-for="si in [0, 1, 2, 3, 4, 5, 6, 7]" :key="si" class="flex flex-col items-center gap-1">
                <div class="w-[68px] h-[68px] rounded-lg overflow-hidden transition-all duration-200 cursor-pointer relative" :style="eqSlotStyle(si)" @click="selectEquip(equippedMap[si])">
                  <div v-if="equippedMap[si]" class="w-full h-full">
                    <img :src="getEquipImage(equippedMap[si].itemName)" class="absolute inset-0 w-full h-full object-cover" alt="" />
                    <span v-if="getTierFromSet(equippedMap[si].setName)"
                          class="absolute top-0 left-0 text-[7px] font-bold px-1 py-[1px] rounded-br z-10 leading-none"
                          :style="tierBadgeStyle(getTierFromSet(equippedMap[si].setName)!)">T{{ getTierFromSet(equippedMap[si].setName) }}</span>
                    <div v-if="equippedMap[si].enhanceLevel > 0" class="absolute top-0.5 right-0.5 text-[6px] font-bold text-gold-400 bg-depth-900/80 px-1 rounded border border-gold-400/20 leading-tight z-10">+{{ equippedMap[si].enhanceLevel }}</div>
                    <div class="absolute bottom-0 left-0 right-0 text-center text-[9px] font-bold leading-tight truncate px-1 pb-0.5" :style="qualityTextStyle(equippedMap[si].quality)">{{ equippedMap[si].itemName }}</div>
                  </div>
                </div>
                <span class="text-[7px] md:text-[8px] text-depth-500 tracking-wider">{{ SLOT_PIECE_NAMES[si] }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Mobile: Attributes + Skills + Buffs -->
        <div class="space-y-5 mt-5">
          <div class="card card-gold p-5 md:p-6">
            <h2 class="card-title flex items-center gap-2">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
              属性
            </h2>
            <div class="grid grid-cols-2 gap-1">
              <div v-for="attr in attributeList" :key="attr.label"
                   class="rounded px-2.5 py-1.5 flex items-center justify-between"
                   style="background: var(--bg-section)">
                <span class="text-xs text-depth-400 tracking-wide">{{ attr.label }}</span>
                <span class="text-sm font-bold ml-2" :class="attr.color">{{ attr.value }}</span>
              </div>
            </div>
          </div>

          <div class="card card-gold p-5 md:p-6">
            <div class="flex items-center justify-between">
              <h2 class="card-title flex items-center gap-2">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                功法
              </h2>
              <div class="flex items-center gap-1">
                <button class="text-[9px] px-1.5 py-0.5 rounded text-depth-400 border border-white/[0.12] hover:bg-white/[0.05] transition-all duration-200 leading-tight" @click="hOpenNaming">
                  方案命名
                </button>
                <button class="text-[9px] px-1.5 py-0.5 rounded text-depth-400 border border-white/[0.12] hover:bg-white/[0.05] transition-all duration-200 leading-tight" @click="hUnequipAll">
                  一键卸下
                </button>
              </div>
            </div>
            <div class="flex gap-1 flex-nowrap">
              <template v-for="(slot, idx) in skillSlots" :key="idx">
                <span v-if="slot.unlocked && slot.skill"
                      class="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded cursor-pointer transition-all duration-200 hover:brightness-125 min-w-0 flex-1 justify-center"
                      style="background: rgba(var(--color-overlay-rgb), 0.03)" @click="selectSkill(slot.skill)">
                  <span class="truncate max-w-full" :style="qualityTextStyle(slot.skill.rarity, '#999')">{{ slot.skill.skillName }}</span>
                </span>
                <span v-else-if="slot.unlocked && !slot.skill"
                      class="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded border border-dashed border-white/[0.08] text-depth-500 select-none min-w-0 flex-1 justify-center">空位</span>
                <span v-else
                      class="relative group inline-flex items-center text-[10px] px-1.5 py-0.5 rounded text-depth-600 select-none cursor-help min-w-0 flex-1 justify-center"
                      style="background: var(--bg-section)">
                  <svg class="w-2.5 h-2.5 mr-0.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  <span class="truncate">锁定</span>
                  <div class="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 rounded-lg shadow-2xl whitespace-nowrap invisible group-hover:visible opacity-0 group-hover:opacity-100 transition-all duration-200 z-20 min-w-[110px] pointer-events-none"
                       style="background: var(--bg-tooltip); border: 1px solid rgba(var(--color-overlay-rgb), 0.1)">
                    <div class="text-xs text-gold-400 text-center">{{ slot.label }} 解锁</div>
                  </div>
                </span>
              </template>
            </div>
            <!-- Mobile: Scheme bar -->
            <div class="flex items-center gap-1 mt-3 pt-3" style="border-top: var(--border-section-strong)">
              <button v-for="i in 5" :key="i"
                class="flex-1 text-[9px] px-1.5 py-0.5 rounded transition-all duration-200 leading-tight text-center"
                :class="activeSchemeIndex === i ? 'text-gold-400 bg-gold-400/10 border border-gold-400/30' : 'text-depth-400 hover:text-depth-200 bg-white/[0.02] border border-white/[0.06] hover:border-white/[0.12]'"
                @click="hSelectScheme(i)">
                {{ (schemes.find(s => s.schemeIndex === i)?.name === '默认方案' ? null : schemes.find(s => s.schemeIndex === i)?.name) || `方案${i}` }}
              </button>
            </div>
          </div>

          <div class="card card-gold p-5 md:p-6">
            <h2 class="card-title flex items-center gap-2">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
              丹药效果
            </h2>
            <div class="flex gap-1 flex-nowrap">
              <template v-for="(buff, idx) in pillSlots" :key="idx">
                <span v-if="buff"
                      class="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded cursor-pointer transition-all duration-200 hover:brightness-125 min-w-0 flex-1 justify-center"
                      :style="{ background: (QUALITY_HEX[PILL_QUALITIES[buff.name] || '白色'] || '#6ee7b7') + '15', border: '1px solid ' + (QUALITY_HEX[PILL_QUALITIES[buff.name] || '白色'] || '#6ee7b7') }"
                      @click="selectBuff(buff)">
                  <span :style="{ color: QUALITY_HEX[PILL_QUALITIES[buff.name] || '白色'] || '#6ee7b7' }">{{ buff.name }}</span>
                </span>
                <span v-else
                      class="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded border border-dashed border-white/[0.08] text-depth-500 select-none min-w-0 flex-1 justify-center">空位</span>
              </template>
            </div>
          </div>
        </div>
      </div>

      <!-- ========================================================== -->
      <!-- DESKTOP LAYOUT (lg+) — 完整的角色信息                      -->
      <!-- ========================================================== -->
      <div class="hidden lg:block max-w-5xl mx-auto space-y-5 pt-4">
        <!-- Profile summary card -->
        <div class="card card-gold p-6 md:p-8 animate-fade-in">
          <div class="flex items-center gap-6">
            <div class="relative shrink-0" @click="triggerAvatarPick">
              <div class="w-24 h-24 rounded-2xl overflow-hidden border-2 border-jade-400/20 flex items-center justify-center cursor-pointer transition-all duration-200 hover:border-jade-400/40 hover:shadow-xl hover:shadow-jade-400/05 active:scale-95"
                   :style="{ background: char.avatar ? 'transparent' : 'linear-gradient(135deg, rgba(110,231,183,0.12), rgba(110,231,183,0.04))' }">
                <img v-if="char.avatar" :src="char.avatar" class="w-full h-full object-cover" alt="" />
                <span v-else class="text-4xl font-bold text-jade-400 font-ink">{{ char.name[0] }}</span>
              </div>
              <div class="absolute inset-0 rounded-2xl flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity duration-200 cursor-pointer"
                   style="background: var(--bg-dark-overlay)">
                <svg v-if="!uploading" class="w-6 h-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="17 8 12 3 7 8"/>
                  <line x1="12" y1="3" x2="12" y2="15"/>
                </svg>
                <svg v-else class="w-6 h-6 text-white animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                  <circle cx="12" cy="12" r="10" stroke-dasharray="32" stroke-dashoffset="32"/>
                </svg>
              </div>
            </div>
            <input ref="avatarInput" type="file" accept="image/*" class="hidden" @change="handleAvatarFile" />
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-4">
                <h1 class="text-2xl font-ink font-bold" :class="effectOn ? effectClass : 'text-gold-400'">
                  {{ char.name }}</h1>
                <div class="realm-badge">{{ characterStore.realmDisplay }}</div>
              </div>
              <div class="flex items-center gap-6 mt-3 text-sm text-depth-300">
                <span>灵石 · <span class="text-gold-400 font-medium">{{ formatNumber(char.spiritStones) }}</span></span>
                <span>体力 · <span class="text-jade-400 font-medium">{{ char.stamina }}/{{ char.maxStamina }}</span></span>
              </div>
              <div class="mt-3 grid grid-cols-2 gap-x-8 gap-y-1.5">
                <div>
                  <div class="flex items-center justify-between text-[10px] mb-0.5">
                    <span class="text-crimson-400/80 font-medium">气 血</span>
                    <span class="text-depth-300 font-bold">{{ Math.max(0, Math.floor(char.currentHp ?? char.attributes.maxHp)) }}<span class="text-depth-500 text-[9px]">/{{ char.attributes.maxHp }}</span></span>
                  </div>
                  <div class="hp-bar h-2 bar-thin">
                    <div class="hp-bar-fill" :style="{ width: characterStore.hpPercent + '%', background: characterStore.hpPercent > 50 ? 'linear-gradient(90deg, #34d399, #10b981)' : characterStore.hpPercent > 25 ? 'linear-gradient(90deg, #fbbf24, #f59e0b)' : 'linear-gradient(90deg, #f87171, #ef4444)' }"></div>
                  </div>
                </div>
                <div>
                  <div class="flex items-center justify-between text-[10px] mb-0.5">
                    <span class="text-jade-400/80 font-medium">体 力</span>
                    <span class="text-depth-300 font-bold">{{ char.stamina }} / {{ char.maxStamina }}</span>
                  </div>
                  <div class="spirit-bar h-2 bar-thin">
                    <div class="spirit-bar-fill" :style="{ width: characterStore.staminaPercent + '%' }"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Two-column: Equipment + Attributes -->
        <div class="grid grid-cols-2 gap-5">
          <!-- Equipment -->
          <div class="card card-gold p-5">
            <h2 class="card-title flex items-center gap-2">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <path d="M20 6h-4V4c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2z"/>
              </svg>
              装备
            </h2>
            <div class="pt-4 pb-2 select-none">
              <div class="grid grid-cols-4 gap-y-4 gap-x-3 justify-items-center">
                <div v-for="si in [0, 1, 2, 3, 4, 5, 6, 7]" :key="si" class="flex flex-col items-center gap-1">
                  <div class="w-[72px] h-[72px] rounded-lg overflow-hidden transition-all duration-200 cursor-pointer relative" :style="eqSlotStyle(si)" @click="selectEquip(equippedMap[si])">
                    <div v-if="equippedMap[si]" class="w-full h-full">
                      <img :src="getEquipImage(equippedMap[si].itemName)" class="absolute inset-0 w-full h-full object-cover" alt="" />
                      <span v-if="getTierFromSet(equippedMap[si].setName)"
                            class="absolute top-0 left-0 text-[7px] font-bold px-1 py-[1px] rounded-br z-10 leading-none"
                            :style="tierBadgeStyle(getTierFromSet(equippedMap[si].setName)!)">T{{ getTierFromSet(equippedMap[si].setName) }}</span>
                      <div v-if="equippedMap[si].enhanceLevel > 0" class="absolute top-0.5 right-0.5 text-[7px] font-bold text-gold-400 bg-depth-900/80 px-1 rounded border border-gold-400/20 leading-tight z-10">+{{ equippedMap[si].enhanceLevel }}</div>
                      <div class="absolute bottom-0 left-0 right-0 text-center text-[10px] font-bold leading-tight truncate px-1 pb-0.5" :style="qualityTextStyle(equippedMap[si].quality)">{{ equippedMap[si].itemName }}</div>
                    </div>
                  </div>
                  <span class="text-[8px] text-depth-500 tracking-wider">{{ SLOT_PIECE_NAMES[si] }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Attributes -->
          <div class="card card-gold p-5">
            <h2 class="card-title flex items-center gap-2">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
              属性
            </h2>
            <div class="grid grid-cols-2 gap-1">
              <div v-for="attr in attributeList" :key="attr.label"
                   class="rounded px-2.5 py-1.5 flex items-center justify-between"
                   style="background: var(--bg-section)">
                <span class="text-xs text-depth-400 tracking-wide">{{ attr.label }}</span>
                <span class="text-sm font-bold ml-2" :class="attr.color">{{ attr.value }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Bottom row: Skills + Buffs -->
        <div class="grid grid-cols-2 gap-5">
          <div class="card card-gold p-5">
            <div class="flex items-center justify-between">
              <h2 class="card-title flex items-center gap-2">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                功法
              </h2>
              <div class="flex items-center gap-1">
                <button class="text-[10px] px-2 py-0.5 rounded text-depth-400 border border-white/[0.12] hover:bg-white/[0.05] transition-all duration-200" @click="hOpenNaming">
                  方案命名
                </button>
                <button class="text-[10px] px-2 py-0.5 rounded text-depth-400 border border-white/[0.12] hover:bg-white/[0.05] transition-all duration-200" @click="hUnequipAll">
                  一键卸下
                </button>
              </div>
            </div>
            <div class="flex gap-1.5 flex-wrap">
              <template v-for="(slot, idx) in skillSlots" :key="idx">
                <span v-if="slot.unlocked && slot.skill"
                      class="inline-flex items-center text-[11px] px-2 py-0.5 rounded cursor-pointer transition-all duration-200 hover:brightness-125"
                      style="background: rgba(var(--color-overlay-rgb), 0.03)" @click="selectSkill(slot.skill)">
                  <span :style="qualityTextStyle(slot.skill.rarity, '#999')">{{ slot.skill.skillName }}</span>
                </span>
                <span v-else-if="slot.unlocked && !slot.skill"
                      class="inline-flex items-center text-[11px] px-2 py-0.5 rounded border border-dashed border-white/[0.08] text-depth-500 select-none">空位</span>
                <span v-else
                      class="relative group inline-flex items-center text-[11px] px-2 py-0.5 rounded text-depth-600 select-none cursor-help"
                      style="background: var(--bg-section)">
                  <svg class="w-3 h-3 mr-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  锁定
                  <div class="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 rounded-lg shadow-2xl whitespace-nowrap invisible group-hover:visible opacity-0 group-hover:opacity-100 transition-all duration-200 z-20 min-w-[110px] pointer-events-none"
                       style="background: var(--bg-tooltip); border: 1px solid rgba(var(--color-overlay-rgb), 0.1)">
                    <div class="text-xs text-gold-400 text-center">{{ slot.label }} 解锁</div>
                  </div>
                </span>
              </template>
            </div>
            <!-- Desktop: Scheme bar -->
            <div class="flex items-center gap-1 mt-3 pt-3" style="border-top: var(--border-section-strong)">
              <button v-for="i in 5" :key="i"
                class="flex-1 text-[10px] px-2 py-0.5 rounded transition-all duration-200 text-center"
                :class="activeSchemeIndex === i ? 'text-gold-400 bg-gold-400/10 border border-gold-400/30' : 'text-depth-400 hover:text-depth-200 bg-white/[0.02] border border-white/[0.06] hover:border-white/[0.12]'"
                @click="hSelectScheme(i)">
                {{ (schemes.find(s => s.schemeIndex === i)?.name === '默认方案' ? null : schemes.find(s => s.schemeIndex === i)?.name) || `方案${i}` }}
              </button>
            </div>
          </div>

          <div class="card card-gold p-5">
            <h2 class="card-title flex items-center gap-2">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
              丹药效果
            </h2>
            <div v-if="activeBuffs.length === 0" class="text-xs text-depth-400 py-2">当前无活跃丹药效果</div>
            <div v-else class="flex gap-1.5 flex-wrap">
              <span v-for="buff in activeBuffs" :key="buff.name"
                    class="inline-flex items-center text-[11px] px-2 py-0.5 rounded cursor-pointer transition-all duration-200 hover:brightness-125"
                    :style="{ background: (QUALITY_HEX[PILL_QUALITIES[buff.name] || '白色'] || '#6ee7b7') + '15', color: QUALITY_HEX[PILL_QUALITIES[buff.name] || '白色'] || '#6ee7b7' }" @click="selectBuff(buff)">{{ buff.name }}</span>
            </div>
          </div>
        </div>
      </div>

    </div>

    <!-- Loading -->
    <div v-else class="flex items-center justify-center h-full text-depth-400 text-sm">
      <span class="animate-breathe">加载中...</span>
    </div>

    <!-- ===== Detail Dialogs ===== -->
    <Teleport to="body">
      <div v-if="selectedBuff" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)" @click.self="closeBuffDetail">
        <div class="w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
             :style="{ background: 'var(--bg-modal-content)' }" @click.stop>
          <div class="p-5">
            <div class="flex items-start justify-between mb-4">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-lg flex items-center justify-center bg-jade-400/10 border border-jade-400/15">
                  <svg class="w-4 h-4 text-jade-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 4.5l9 9a3.5 3.5 0 0 1-5 5l-9-9a3.5 3.5 0 0 1 5-5z"/><line x1="4.5" y1="13.5" x2="13.5" y2="4.5"/></svg>
                </div>
                <div>
                  <div class="text-sm font-bold" :style="qualityTextStyle(PILL_QUALITIES[selectedBuff.name] || '白色')">{{ selectedBuff.name }}</div>
                  <div class="text-[10px] text-depth-400 mt-0.5">剩余 {{ Math.ceil(selectedBuff.remainingMs / 60000) }} 分钟</div>
                </div>
              </div>
              <button class="w-6 h-6 flex items-center justify-center text-depth-400 hover:text-depth-200" @click="closeBuffDetail">✕</button>
            </div>
            <div class="p-3 rounded-lg" style="background: var(--bg-section); border: var(--border-section)">
              <div class="text-xs text-depth-200 leading-relaxed">{{ PILL_DESC[selectedBuff.name] || '暂无描述' }}</div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <Teleport to="body">
      <div v-if="selectedSkill" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)" @click.self="closeSkillDetail">
        <div class="w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border"
             :style="{ ...qBorder(selectedSkill.rarity), background: 'var(--bg-modal-content)' }" @click.stop>
          <div class="p-5">
            <div class="flex items-start justify-between mb-3">
              <div class="flex items-center gap-3">
                <div class="w-12 h-12 rounded-lg flex items-center justify-center border"
                     :style="{ ...qBorder(selectedSkill.rarity), background: QUALITY_HEX[selectedSkill.rarity] + '11' }">
                  <span class="text-lg">📜</span>
                </div>
                <div>
                  <div class="text-sm font-bold" :style="qualityTextStyle(selectedSkill.rarity)">{{ selectedSkill.skillName }}</div>
                </div>
              </div>
              <button class="w-6 h-6 rounded flex items-center justify-center text-depth-400 hover:text-depth-200 hover:bg-white/[0.05] transition-colors shrink-0 ml-2" @click="closeSkillDetail">
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
            <div v-if="selectedSkill.description" class="mb-3 p-3 rounded-lg" style="background: var(--bg-section); border: var(--border-section)">
              <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-2">功法描述</div>
              <div class="text-xs text-depth-200 leading-relaxed">{{ selectedSkill.description }}</div>
            </div>
            <div class="flex gap-2 pt-3" style="border-top: var(--border-section-strong)">
              <button class="btn-secondary text-xs px-4 py-2" @click="hUnequipSkill(selectedSkill._id)">卸下</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <Teleport to="body">
      <div v-if="selectedEquip" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)" @click.self="closeEquipDetail">
        <div class="w-full max-w-lg animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
             :style="{ background: 'var(--bg-modal-content)' }" @click.stop>
          <div class="p-5">
            <div class="flex items-start justify-between mb-3">
              <div class="flex items-center gap-3">
                <div class="w-[52px] h-[52px] rounded overflow-hidden border border-dashed border-white/[0.12] flex items-center justify-center bg-white/[0.02] relative">
                  <img :src="getEquipImage(selectedEquip.itemName || stripSetSuffix(selectedEquip.setName))" class="absolute inset-0 w-full h-full object-cover" alt="" />
                  <span v-if="getTierFromSet(selectedEquip.setName)"
                        class="absolute top-0 left-0 text-[8px] font-bold px-1 py-[1px] rounded-br z-10 leading-none"
                        :style="tierBadgeStyle(getTierFromSet(selectedEquip.setName)!)">T{{ getTierFromSet(selectedEquip.setName) }}</span>
                </div>
                <div>
                  <div class="text-sm font-bold flex items-center gap-2 flex-wrap" :style="qualityTextStyle(selectedEquip.quality)">
                    <span>{{ selectedEquip.itemName || stripSetSuffix(selectedEquip.setName) }}</span>
                    <span v-if="selectedEquip.enhanceLevel > 0" class="text-[11px] font-bold text-gold-400 bg-depth-800/90 px-1.5 rounded border border-gold-400/20">+{{ selectedEquip.enhanceLevel }}</span>
                    <button class="text-[10px] px-2 py-0.5 rounded font-normal border transition-all duration-200 hover:brightness-125"
                            style="color: #f87171; border-color: rgba(248,113,113,0.3); background: rgba(248,113,113,0.08)"
                            @click.stop="hUnequipEquip">卸下</button>
                  </div>
                  <div class="text-[10px] text-depth-400 mt-0.5">{{ SLOT_PIECE_NAMES[selectedEquip.equipSlot] || EQUIPMENT_SLOTS[selectedEquip.equipSlot] || '未知部位' }}</div>
                  <!-- Power display -->
                  <div class="flex items-center gap-1.5 mt-1">
                    <span class="text-[9px] text-depth-500">战力</span>
                    <span class="text-[11px] font-bold text-gold-400">{{ computeEquipPower(selectedEquip) }}</span>
                  </div>
                </div>
              </div>
              <button class="w-6 h-6 flex items-center justify-center text-depth-400 hover:text-depth-200" @click="closeEquipDetail">✕</button>
            </div>
            <div class="mb-3 p-3 rounded-lg" style="background: var(--bg-section); border: var(--border-section)">
              <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-2">基础属性</div>
              <div class="space-y-1">
                <div v-for="attr in [{ key:'attack', label:'普攻伤害', val: selectedEquip.baseAttr?.attack },{ key:'skill', label:'技能伤害', val: selectedEquip.baseAttr?.skill },{ key:'defense', label:'防御', val: selectedEquip.baseAttr?.defense },{ key:'hp', label:'气血上限', val: selectedEquip.baseAttr?.hp },{ key:'dodge', label:'闪避', val: selectedEquip.baseAttr?.dodge }]" :key="attr.key">
                  <div v-if="attr.val" class="flex items-center justify-between text-xs"><span class="text-depth-400">{{ attr.label }}</span><span class="font-bold text-depth-100">+{{ attr.key === 'dodge' ? Math.round(attr.val * 100) + '%' : attr.val }}</span></div>
                </div>
              </div>
            </div>
            <div v-if="selectedEquip.affixes?.length" class="mb-3 p-3 rounded-lg" style="background: var(--bg-section); border: var(--border-section)">
              <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-1.5">随机词条</div>
              <div v-for="affix in selectedEquip.affixes" :key="affix.type" class="flex items-center justify-between text-xs"><span class="text-depth-400">{{ formatAffixName(affix.type) }}</span><span class="font-bold" :style="affixTextStyle(affix.value)">+{{ affix.value }}{{ affix.type === '暴击率' || affix.type === '暴击伤害' || affix.type === '攻击速度' || affix.type === '闪避' || affix.type === '生命偷取' || affix.type === '免疫控制' || affix.type === '格挡' || affix.type === '反震' || affix.type === '穿透' || affix.type === '治疗加深' ? '%' : '' }}</span></div>
            </div>
            <div v-if="equippedSetBonusMap[selectedEquip.equipSlot]" class="p-3 rounded-lg" style="background: var(--bg-section); border: var(--border-section)">
              <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-1.5">套装属性</div>
              <div class="text-[10px] text-depth-400 mb-1">{{ stripSetSuffix(equippedSetBonusMap[selectedEquip.equipSlot].setName) }} {{ equippedSetBonusMap[selectedEquip.equipSlot].count }}/8</div>
              <div v-for="b in equippedSetBonusMap[selectedEquip.equipSlot].bonuses" :key="b.tier" class="flex items-center gap-2 text-xs" :class="b.unlocked ? 'text-jade-400' : 'text-depth-500'">
                <span class="w-4 h-4 rounded-full flex items-center justify-center text-[9px]" :class="b.unlocked ? 'bg-jade-400/15' : 'bg-white/[0.04]'">{{ b.unlocked ? '✓' : '' }}</span>
                <span>{{ b.tier }}件：{{ b.desc }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

  <!-- ============================================================ -->
  <!-- 方案命名弹窗                                                   -->
  <!-- ============================================================ -->
  <Teleport to="body">
    <div v-if="showNamingDialog" class="fixed inset-0 z-50 flex items-center justify-center p-4"
         style="background: var(--bg-modal-overlay)" @click.self="showNamingDialog = false">
      <div class="w-full max-w-xs animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
           :style="{ background: 'var(--bg-modal-content)' }"
           @click.stop>
        <div class="p-5">
          <div class="text-sm font-bold text-gold-400 mb-4 text-center tracking-wider">— 方案命名 —</div>
          <input v-model="schemeNameInput" maxlength="3"
            class="w-full px-3 py-2 text-sm rounded border text-depth-200 bg-depth-800/80 outline-none transition-colors duration-200 text-center"
            :style="{ borderColor: 'rgba(110,231,183,0.3)' }"
            placeholder="2-3个字"
            @keyup.enter="hConfirmNaming"
            @keyup.escape="showNamingDialog = false"
            ref="nameInputRef" />
          <div class="flex gap-2 mt-4">
            <button class="flex-1 text-xs px-3 py-1.5 rounded text-depth-400 border border-white/[0.12] hover:bg-white/[0.05] transition-all duration-200" @click="showNamingDialog = false">
              取消
            </button>
            <button class="flex-1 text-xs px-3 py-1.5 rounded text-jade-400 border border-jade-400/30 hover:bg-jade-400/10 transition-all duration-200" @click="hConfirmNaming">
              确认
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
  </div>
</template>
