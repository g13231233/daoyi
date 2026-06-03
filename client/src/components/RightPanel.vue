<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { useAuthStore } from '../stores/auth'
import { getSetBonuses, getEquipment, getBag, getSkills, uploadAvatar, unequipSkill, unequipAllSkills, saveSkillScheme, switchSkillScheme, unequipItem } from '../services/gameApi'
import { QUALITY_HEX, qualityTextStyle, affixTextStyle, getEquipImage, SLOT_PIECE_NAMES, EQUIPMENT_SLOTS, REALMS, PILL_QUALITIES, titleTextStyle, computeEquipPower, qBorder, getTierFromSet, tierBadgeStyle } from '../utils/constants'
import { useMonthlyCardStore } from '../stores/monthlyCard'
import { useNameEffect } from '../composables/useNameEffect'
import { formatNumber } from '../utils/format'

const characterStore = useCharacterStore()
const char = computed(() => characterStore.character)
const ui = useUiStore()
const auth = useAuthStore()

const monthlyCard = useMonthlyCardStore()
const { effectClass, effectOn } = useNameEffect()
const nameContainerClass = computed(() => {
  if (!effectOn.value) return 'text-base font-bold leading-tight truncate text-gold-400'
  return `text-base font-bold leading-tight truncate ${effectClass.value}`
})

const cardBadgeLabel = computed(() => {
  if (!monthlyCard.isActive || monthlyCard.cardType === 'none') return ''
  const map: Record<string, string> = { monthly: '月卡', quarterly: '季卡', yearly: '年卡' }
  return map[monthlyCard.cardType] || ''
})

const equipment = ref<any[]>([])
const setBonuses = ref<any[]>([])
const activeBuffs = ref<any[]>([])
const allSkills = ref<any[]>([])
const selectedEquip = ref<any>(null)
const selectedSkill = ref<any>(null)
const selectedBuff = ref<any>(null)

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

const equippedMap = computed(() => {
  const map: Record<number, any> = {}
  for (const eq of equipment.value) {
    if (eq.isEquipped) {
      map[eq.equipSlot] = eq
    }
  }
  return map
})

const ALL_SLOTS = [0, 1, 2, 3, 4, 5, 6, 7]
const slotNames: Record<number, string> = {
  0: '武器', 1: '头冠', 2: '胸甲', 3: '手套', 4: '护腿', 5: '战靴',
  6: '法器', 7: '披风',
}

const attributesList = computed(() => {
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

const realmDisplay = computed(() => {
  if (!char.value) return ''
  return `${char.value.realm}${['一','二','三','四','五','六','七','八','九'][char.value.realmLevel - 1]}重`
})

onMounted(async () => {
  await Promise.all([
    loadEquipment(),
    loadSetBonuses(),
    loadActiveBuffs(),
    loadSkills(),
  ])
})

// Re-fetch whenever character data is reloaded (e.g. after equipping from BagPanel)
watch(() => characterStore.character, () => {
  if (!characterStore.character) return
  Promise.all([
    loadEquipment(),
    loadSetBonuses(),
    loadActiveBuffs(),
    loadSkills(),
  ])
})

async function loadEquipment() {
  try { const r: any = await getEquipment(); equipment.value = r.data || [] } catch { /* ignore */ }
}

async function loadSetBonuses() {
  try { const r: any = await getSetBonuses(); if (r.code === 0 && r.data) setBonuses.value = r.data } catch { /* ignore */ }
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
  if (val) activeSchemeIndex.value = val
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

const equippedSkills = computed(() => {
  if (!char.value?.equippedSkills) return []
  return allSkills.value.filter((s: any) => char.value?.equippedSkills?.includes(s._id))
})

const unequippedSkills = computed(() => {
  if (!char.value?.equippedSkills) return allSkills.value
  return allSkills.value.filter((s: any) => !char.value?.equippedSkills?.includes(s._id))
})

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

const skillSlots = computed(() => {
  if (!char.value) return []
  const realmIdx = REALMS.indexOf(char.value.realm)
  const unlockedSlots = Math.min(realmIdx + 1, MAX_SKILL_SLOTS)

  // Separate active and passive
  const activeSkill = equippedSkills.value.find((s: any) => s.skillType === 'active') || null
  const passives = equippedSkills.value.filter((s: any) => s.skillType === 'passive')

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

function selectEquip(eq: any) { if (!eq) return; selectedEquip.value = eq }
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

function selectSkill(sk: any) { if (!sk) return; selectedSkill.value = sk }
function closeSkillDetail() { selectedSkill.value = null }

function selectBuff(buff: any) { if (!buff) return; selectedBuff.value = buff }
function closeBuffDetail() { selectedBuff.value = null }

const SLOT_CHARS: Record<number, string> = { 0: '⚔', 1: '⛨', 2: '冠', 3: '甲', 4: '掌', 5: '履', 6: '靴' }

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

const equippedSetBonusMap = computed(() => {
  const map: Record<number, any> = {}
  for (const eq of equipment.value) {
    if (eq.isEquipped && eq.setName) {
      const set = setBonuses.value.find((s: any) => s.setName === eq.setName)
      if (set) {
        map[eq.equipSlot] = {
          setName: set.setName, count: set.count,
          bonuses: Object.entries(set.bonuses || {})
            .map(([tier, info]: [string, any]) => ({
              tier, desc: info.desc || info,
              unlocked: info.unlocked ?? (set.count >= parseInt(tier)),
            })).sort((a, b) => parseInt(a.tier) - parseInt(b.tier)),
        }
      }
    }
  }
  return map
})

function formatAffixName(type: string): string {
  const map: Record<string, string> = {
    attack: '普攻伤害', skill: '技能伤害', defense: '防御', hp: '气血上限', dodge: '闪避',
    critRate: '暴击率', critDmg: '暴击伤害', crit_rate: '暴击率', crit_dmg: '暴击伤害',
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
</script>

<template>
  <div class="hidden lg:flex w-[360px] shrink-0 border-l bg-depth-800/60 flex-col h-full overflow-y-auto scroll-container relative" style="border-left-color: var(--border-subtle);">

    <!-- ====================================================== -->
    <!--  角 色 信 息                                            -->
    <!-- ====================================================== -->
    <div class="shrink-0 p-3 pb-1">
      <div class="card card-gold px-4 py-2.5">
        <!-- 顶栏：头像 + 姓名 + 灵石 -->
        <div class="flex items-center gap-3">
          <div class="flex flex-col items-center shrink-0">
            <div v-if="auth.uid" class="text-[10px] text-depth-600 select-none tracking-wider leading-none mb-1">
              UID:{{ auth.uid }}
            </div>
            <div class="relative cursor-pointer group" @click="triggerAvatarPick">
              <div class="w-12 h-12 rounded-full overflow-hidden border border-gold-400/20 relative">
              <img v-if="char?.avatar" :src="char.avatar" class="w-full h-full object-cover" alt="" />
              <div v-else class="w-full h-full flex items-center justify-center bg-depth-800">
                <span class="text-lg font-ink text-gold-400/60">道</span>
              </div>
            </div>
            <!-- upload overlay -->
            <div class="absolute inset-0 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                 style="background: var(--bg-dark-overlay)">
              <svg v-if="!uploading" class="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="17 8 12 3 7 8"/>
                <line x1="12" y1="3" x2="12" y2="15"/>
              </svg>
              <svg v-else class="w-4 h-4 text-white animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <circle cx="12" cy="12" r="10" stroke-dasharray="32" stroke-dashoffset="32"/>
              </svg>
            </div>
          </div>
          </div>
          <input ref="avatarInput" type="file" accept="image/*" class="hidden" @change="handleAvatarFile" />
          <div class="min-w-0 flex-1">
            <div :class="[nameContainerClass, 'flex items-center gap-1.5']">
              {{ char?.name || '——' }}<span v-if="char?.gender" class="text-depth-400 ml-1 text-base font-bold shrink-0">{{ char.gender === 'male' ? '男' : '女' }}</span>
              <span v-if="cardBadgeLabel" class="text-[10px] px-1.5 py-[1px] rounded shrink-0"
                    :style="{
                      background: 'linear-gradient(135deg, rgba(212,165,116,0.2), rgba(212,165,116,0.05))',
                      border: '1px solid rgba(212,165,116,0.3)',
                      color: '#d4a574',
                    }">
                {{ cardBadgeLabel }}
              </span>
            </div>
            <div class="mt-1">
              <div class="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-sm tracking-wider"
                   style="background: linear-gradient(135deg, rgba(110,231,183,0.15), rgba(212,165,116,0.08)); border: 1px solid rgba(110,231,183,0.2); color: #d4a574;">
                {{ characterStore.realmDisplay }}
              </div>
            </div>
          </div>
        </div>

        <!-- 数值条 -->
        <div class="mt-3 space-y-2">
          <div class="flex gap-3">
            <div class="flex-1">
              <div class="flex justify-between text-xs mb-0.5 font-medium">
                <span class="text-jade-400">体力</span>
                <span class="text-jade-400">{{ char?.stamina || 0 }}/{{ char?.maxStamina || 0 }}</span>
              </div>
              <div class="h-2 rounded overflow-hidden" style="background: rgba(var(--color-overlay-rgb), 0.04)">
                <div class="h-full rounded transition-all duration-300"
                     :style="{ width: ((char?.stamina||0) / (char?.maxStamina||1) * 100) + '%', background: 'linear-gradient(90deg, #3ab890, #6ee7b7)' }"></div>
              </div>
            </div>
          </div>
          <div class="flex items-center gap-1 text-xs">
            <span class="text-depth-400">仙玉</span>
            <span class="font-bold text-gold-400">{{ char?.jade ?? 0 }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 分割线 -->
    <div class="mx-4 h-px bg-gradient-to-r from-transparent via-white/[0.04] to-transparent shrink-0"></div>

    <!-- ====================================================== -->
    <!--  装 备                                                 -->
    <!-- ====================================================== -->
    <div class="shrink-0 px-3 py-1">
      <div class="card card-gold px-4 py-2.5">
        <div class="text-xs tracking-wider text-depth-500 font-medium mb-2.5 text-center">— 装 备 —</div>
        <div class="grid grid-cols-4 gap-2 justify-items-center">
          <div v-for="si in [0, 1, 2, 3, 4, 5, 6, 7]" :key="si" class="flex flex-col items-center gap-0.5">
            <div v-if="equippedMap[si]"
                 class="w-[56px] h-[56px] rounded overflow-hidden transition-all duration-200 cursor-pointer relative"
                 :style="{ border: '2px solid ' + QUALITY_HEX[equippedMap[si].quality], background: QUALITY_HEX[equippedMap[si].quality] + '0a' }"
                 @click="selectEquip(equippedMap[si])">
              <img :src="getEquipImage(equippedMap[si].itemName)" class="absolute inset-0 w-full h-full object-cover" alt="" />
              <span v-if="getTierFromSet(equippedMap[si].setName)"
                    class="absolute top-0 left-0 text-[8px] font-bold px-1 py-[1px] rounded-br z-10 leading-none"
                    :style="tierBadgeStyle(getTierFromSet(equippedMap[si].setName)!)">T{{ getTierFromSet(equippedMap[si].setName) }}</span>
              <div v-if="equippedMap[si].enhanceLevel > 0" class="absolute top-0.5 right-0.5 text-[7px] font-bold text-gold-400 bg-depth-900/80 px-1 rounded border border-gold-400/20 leading-tight z-10">+{{ equippedMap[si].enhanceLevel }}</div>
              <div class="absolute bottom-0 left-0 right-0 text-center text-[9px] font-bold leading-tight truncate px-1 pb-0.5" :style="qualityTextStyle(equippedMap[si].quality)">{{ equippedMap[si].itemName }}</div>
            </div>
            <div v-else class="w-[56px] h-[56px] rounded flex flex-col items-center justify-center border-2 border-dashed"
                 style="border-color: var(--border-subtle-3); background: rgba(var(--color-overlay-rgb), 0.02)">
              <span class="text-[9px] text-depth-600">空</span>
            </div>
            <span class="text-[9px] text-depth-500 leading-none">{{ slotNames[si] }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 分割线 -->
    <div class="mx-4 h-px bg-gradient-to-r from-transparent via-white/[0.04] to-transparent shrink-0"></div>

    <!-- ====================================================== -->
    <!--  属 性                                                 -->
    <!-- ====================================================== -->
    <div class="shrink-0 px-3 py-1">
      <div class="card card-gold px-4 py-2.5">
        <div class="text-xs tracking-wider text-depth-500 font-medium mb-2.5 text-center">— 属 性 —</div>
        <div class="grid grid-cols-2 gap-1">
          <div v-for="attr in attributesList" :key="attr.label"
               class="rounded px-2.5 py-1.5 flex items-center justify-between"
               style="background: var(--bg-section)">
            <span class="text-xs text-depth-400 tracking-wide">{{ attr.label }}</span>
            <span class="text-sm font-bold ml-2" :class="attr.color">{{ attr.value }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 分割线 -->
    <div class="mx-4 h-px bg-gradient-to-r from-transparent via-white/[0.04] to-transparent shrink-0"></div>

    <!-- ====================================================== -->
    <!--  功 法                                                 -->
    <!-- ====================================================== -->
    <div class="shrink-0 px-3 py-1">
      <div class="card card-gold px-4 py-2.5">
        <div class="flex items-center justify-center mb-2.5 relative">
          <div class="text-xs tracking-wider text-depth-500 font-medium">— 功 法 —</div>
          <div class="flex items-center gap-1 absolute right-0">
            <button class="text-[9px] px-1.5 py-0.5 rounded text-depth-400 border border-white/[0.12] hover:bg-white/[0.05] transition-all duration-200 leading-tight" @click="hOpenNaming">
              方案命名
            </button>
            <button class="text-[9px] px-1.5 py-0.5 rounded text-depth-400 border border-white/[0.12] hover:bg-white/[0.05] transition-all duration-200 leading-tight" @click="hUnequipAll">
              一键卸下
            </button>
          </div>
        </div>
        <div class="flex gap-1 flex-nowrap justify-center">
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
        <!-- RightPanel: Scheme bar -->
        <div class="flex items-center gap-1 mt-2 pt-2" style="border-top: var(--border-section-strong)">
          <button v-for="i in 5" :key="i"
            class="flex-1 text-[9px] px-1.5 py-0.5 rounded transition-all duration-200 leading-tight text-center"
            :class="activeSchemeIndex === i ? 'text-gold-400 bg-gold-400/10 border border-gold-400/30' : 'text-depth-400 hover:text-depth-200 bg-white/[0.02] border border-white/[0.06] hover:border-white/[0.12]'"
            @click="hSelectScheme(i)">
            {{ (schemes.find(s => s.schemeIndex === i)?.name === '默认方案' ? null : schemes.find(s => s.schemeIndex === i)?.name) || `方案${i}` }}
          </button>
        </div>
      </div>
    </div>

    <!-- 分割线 -->
    <div class="mx-4 h-px bg-gradient-to-r from-transparent via-white/[0.04] to-transparent shrink-0"></div>

    <!-- ====================================================== -->
    <!--  丹 药 效 果                                            -->
    <!-- ====================================================== -->
    <div class="shrink-0 px-3 py-1 min-h-0">
      <div class="card card-gold px-4 py-2">
        <div class="text-xs tracking-wider text-depth-500 font-medium mb-2 text-center">— 丹 药 —</div>
        <div class="flex gap-1 flex-nowrap justify-center">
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

    <!-- ====================================================== -->
    <!--  底 部 留 白  ·  道 法 自 然                           -->
    <!-- ====================================================== -->
    <div class="flex-1 min-h-0 px-3 py-1 overflow-hidden">
      <div class="card card-gold flex flex-col h-full overflow-hidden">
        <div class="flex-1 flex flex-col items-center justify-center px-4">
          <div class="w-8 h-px bg-gradient-to-r from-transparent via-gold-400/20 to-transparent mb-4"></div>
          <div class="text-xs tracking-[0.4em] text-depth-600 font-ink">道 法 自 然</div>
          <div class="text-[10px] text-depth-700 mt-3 tracking-wider">— 静 心 修 行 —</div>
          <div class="w-8 h-px bg-gradient-to-r from-transparent via-gold-400/20 to-transparent mt-4"></div>
        </div>
      </div>
    </div>
  </div>

  <!-- ============================================================ -->
  <!-- 装备详情弹窗                                                   -->
  <!-- ============================================================ -->
  <Teleport to="body">
    <div v-if="selectedEquip" class="fixed inset-0 z-50 flex items-center justify-center p-4"
         style="background: var(--bg-modal-overlay)" @click.self="closeEquipDetail">
      <div class="w-full max-w-lg animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
           :style="{ background: 'var(--bg-modal-content)' }"
           @click.stop>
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
  <!-- Buff 详情弹窗                                                 -->
  <!-- ============================================================ -->
  <Teleport to="body">
    <div v-if="selectedBuff" class="fixed inset-0 z-50 flex items-center justify-center p-4"
         style="background: var(--bg-modal-overlay)" @click.self="closeBuffDetail">
      <div class="w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
           :style="{ background: 'var(--bg-modal-content)' }"
           @click.stop>
        <div class="p-5">
          <div class="flex items-start justify-between mb-4">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-lg flex items-center justify-center bg-jade-400/10 border border-jade-400/15">
                <svg class="w-4 h-4 text-jade-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M10.5 4.5l9 9a3.5 3.5 0 0 1-5 5l-9-9a3.5 3.5 0 0 1 5-5z"/>
                  <line x1="4.5" y1="13.5" x2="13.5" y2="4.5"/>
                </svg>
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

  <!-- ============================================================ -->
  <!-- 功法详情弹窗                                                   -->
  <!-- ============================================================ -->
  <Teleport to="body">
    <div v-if="selectedSkill" class="fixed inset-0 z-50 flex items-center justify-center p-4"
         style="background: var(--bg-modal-overlay)" @click.self="closeSkillDetail">
      <div class="w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
           :style="{ background: 'var(--bg-modal-content)' }"
           @click.stop>
        <div class="p-5">
          <div class="flex items-start justify-between mb-4">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-lg flex items-center justify-center border"
                   :style="{ ...qBorder(selectedSkill.rarity, '1px'), background: (QUALITY_HEX[selectedSkill.rarity] || '#666') + '15' }">
                <span class="text-lg">📜</span>
              </div>
              <div>
                <div class="text-sm font-bold flex items-center gap-2" :style="qualityTextStyle(selectedSkill.rarity)">
                  {{ selectedSkill.skillName }}
                  <span v-if="selectedSkill.skillType === 'active'"
                        class="text-[10px] px-1.5 py-[1px] rounded font-normal"
                        style="background: rgba(110,231,183,0.15); color: #6ee7b7; border: 1px solid rgba(110,231,183,0.25)">主动</span>
                  <span v-else-if="selectedSkill.skillType === 'passive'"
                        class="text-[10px] px-1.5 py-[1px] rounded font-normal"
                        style="background: rgba(212,165,116,0.15); color: #d4a574; border: 1px solid rgba(212,165,116,0.25)">被动</span>
                </div>
                <div class="text-[10px] text-depth-400 mt-0.5">数量: {{ selectedSkill.quantity || 1 }}</div>
              </div>
            </div>
            <button class="w-6 h-6 flex items-center justify-center text-depth-400 hover:text-depth-200" @click="closeSkillDetail">✕</button>
          </div>
          <div v-if="selectedSkill.description" class="text-xs text-depth-400 leading-relaxed mb-3">{{ selectedSkill.description }}</div>
          <div class="flex gap-2 pt-3" style="border-top: var(--border-section-strong)">
            <button class="btn-secondary text-xs px-4 py-2" @click="hUnequipSkill(selectedSkill._id)">卸下</button>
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
</template>
