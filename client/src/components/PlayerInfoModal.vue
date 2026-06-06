<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { getCharacterPublicInfo } from '../services/gameApi'
import { useCharacterStore } from '../stores/character'
import { QUALITY_HEX, qualityTextStyle, affixTextStyle, getEquipImage, REALMS, titleTextStyle, computeEquipPower, qBorder, getTierFromSet, tierBadgeStyle } from '../utils/constants'
const characterStore = useCharacterStore()
const props = withDefaults(defineProps<{
  characterId?: string | null
}>(), {
  characterId: null,
})

const emit = defineEmits<{
  close: []
}>()

const player = ref<any>(null)
const loading = ref(false)

watch(() => props.characterId, async (id) => {
  if (!id) { player.value = null; return }
  loading.value = true
  player.value = null
  try {
    const r: any = await getCharacterPublicInfo(id)
    player.value = r.data
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}, { immediate: true })

function close() {
  emit('close')
}

// Computed equipment map
const playerEquippedMap = computed(() => {
  if (!player.value?.equipment) return {}
  const map: Record<number, any> = {}
  for (const eq of player.value.equipment) {
    map[eq.equipSlot] = eq
  }
  return map
})

// Equipped skills
const playerEquippedSkills = computed(() => {
  if (!player.value?.skills || !player.value?.equippedSkillIds) return []
  return player.value.skills.filter((s: any) =>
    player.value.equippedSkillIds.includes(s._id)
  )
})

// Skill slots (unlocked by realm)
const MAX_SKILL_SLOTS = 5
const MAX_ACTIVE_SLOTS = 1
const MAX_PASSIVE_SLOTS = 4
const playerSkillSlots = computed(() => {
  if (!player.value) return []
  const realmIdx = REALMS.indexOf(player.value.realm)
  const unlockedSlots = Math.min(realmIdx + 1, MAX_SKILL_SLOTS)
  const equipped = playerEquippedSkills.value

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

const SLOT_CHARS: Record<number, string> = {
  0: '⚔', 1: '⛨', 2: '冠', 3: '甲', 4: '掌', 5: '履',
}
const SLOT_PIECE_NAMES: Record<number, string> = {
  0: '武器', 1: '头冠', 2: '胸甲',
  3: '手套', 4: '护腿', 5: '战靴',
  6: '法器', 7: '披风',
}

// Skill detail
const selectedSkill = ref<any>(null)
function selectSkill(skill: any) {
  if (!skill) return
  selectedSkill.value = skill
}
function closeSkillDetail() {
  selectedSkill.value = null
}

// Equipment detail
const selectedEquip = ref<any>(null)
function selectEquip(eq: any) {
  if (!eq) return
  selectedEquip.value = eq
}
function closeEquipDetail() {
  selectedEquip.value = null
}

function formatAffixName(type: string): string {
  const map: Record<string, string> = {
    'attack': '普攻伤害', 'skill': '技能伤害', 'defense': '防御',
    'hp': '气血上限', 'dodge': '闪避',
    'critRate': '暴击率', 'critDmg': '暴击伤害',
    'crit_rate': '暴击率', 'crit_dmg': '暴击伤害',
    'lifeSteal': '生命偷取', 'controlImmune': '免疫控制',
    'block': '格挡', 'thorns': '反震', 'penetrate': '穿透', 'healAmplify': '治疗加深',
    '气血': '气血上限', '防御力': '防御', '攻速': '攻击速度',
  }
  return map[type] || type
}

function stripSetSuffix(name: string): string {
  if (!name) return ''
  return name.replace('套装', '').split('·')[0]
}

const MAX_PILL_SLOTS = 5

const playerAttributesList = computed(() => {
  if (!player.value?.attributes) return []
  const a = player.value.attributes
  return [
    { label: '气血上限', value: a.maxHp, color: 'text-depth-100' },
    { label: '普攻伤害', value: a.attack, color: 'text-depth-100' },
    { label: '技能伤害', value: a.skill, color: 'text-depth-100' },
    { label: '防御', value: a.defense, color: 'text-depth-100' },
    { label: '暴击率', value: (a.critRate ?? 0) + '%', color: 'text-depth-100' },
    { label: '暴击伤害', value: (a.critDmg ?? 0) + '%', color: 'text-depth-100' },
    { label: '闪避', value: (a.dodge ?? 0) + '%', color: 'text-depth-100' },
    { label: '命中', value: (a.hit ?? 0) + '%', color: 'text-depth-100' },
    { label: '福缘', value: (a.fortune ?? 0) + '', color: 'text-depth-100' },
    { label: '攻击速度', value: (a.speed ?? 0) + '/秒', color: 'text-depth-100' },
    { label: '生命偷取', value: (a.lifeSteal ?? 0) + '%', color: 'text-depth-100' },
    { label: '免疫控制', value: (a.controlImmune ?? 0) + '%', color: 'text-depth-100' },
    { label: '格挡', value: (a.block ?? 0) + '%', color: 'text-depth-100' },
    { label: '反震', value: (a.thorns ?? 0) + '%', color: 'text-depth-100' },
    { label: '穿透', value: (a.penetrate ?? 0) + '%', color: 'text-depth-100' },
    { label: '治疗加深', value: (a.healAmplify ?? 0) + '%', color: 'text-depth-100' },
  ]
})

const playerPillSlots = computed(() => {
  const buffs = player.value?.pillBuffs || []
  const slots = []
  for (let i = 0; i < MAX_PILL_SLOTS; i++) {
    slots.push(buffs[i] || null)
  }
  return slots
})

function eqSlotStyle(slotIdx: number) {
  const eq = playerEquippedMap.value[slotIdx]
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
</script>

<template>
  <Teleport to="body">
    <div v-if="characterId"
         class="fixed inset-0 z-50 flex items-center justify-center p-4"
         style="background: var(--bg-modal-overlay)"
         @click.self="close">
      <div class="w-full max-w-md max-h-[90vh] overflow-y-auto animate-fade-in rounded-lg border border-white/[0.08]"
           :style="{ background: 'var(--bg-modal-content)' }"
           @click.stop>

        <!-- Loading -->
        <div v-if="loading" class="flex items-center justify-center py-20">
          <span class="text-depth-400 text-sm animate-breathe">加载中...</span>
        </div>

        <template v-else-if="player">
          <div class="p-3 md:p-4 space-y-3">
            <!-- Player header -->
            <div class="flex items-center gap-4">
              <div class="w-12 h-12 rounded-xl overflow-hidden border-2 border-jade-400/20 flex items-center justify-center shrink-0"
                   :style="{ background: player.avatar ? 'transparent' : 'linear-gradient(135deg, rgba(110,231,183,0.12), rgba(110,231,183,0.04))' }">
                <img v-if="player.avatar" :src="player.avatar" class="w-full h-full object-cover" alt="" />
                <span v-else class="text-lg font-bold text-jade-400 font-ink">{{ player.name[0] }}</span>
              </div>
              <div class="flex-1 min-w-0">
                <div :class="['text-base font-bold font-ink flex items-center gap-2', player.nameEffect ? 'name-effect--' + player.nameEffect : 'text-depth-100']">
                  {{ player.name }}<span class="text-depth-400 ml-1 text-base font-bold shrink-0">{{ player.gender === 'male' ? '男' : '女' }}</span>
                </div>
                <div class="flex items-center gap-2 mt-1">
                  <span class="realm-badge-sm inline-block">{{ player.realm }}{{ characterStore.realmLevelChar(player.realmLevel) }}重</span>
                  <span v-if="player.activeTitleName" class="text-[11px] font-bold font-ink" :style="titleTextStyle(player.activeTitleColor || 'white')">【{{ player.activeTitleName }}】</span>
                </div>
              </div>
              <button class="w-7 h-7 flex items-center justify-center text-depth-400 hover:text-depth-200 rounded-lg hover:bg-white/[0.05]" @click="close">✕</button>
            </div>

            <!-- 装备 -->
            <div class="card card-gold px-3 py-2">
              <div class="text-xs tracking-wider text-depth-500 font-medium mb-2 text-center">— 装 备 —</div>
              <div class="grid grid-cols-4 gap-1.5 justify-items-center">
                <div v-for="si in [0, 1, 2, 3, 4, 5, 6, 7]" :key="si" class="flex flex-col items-center gap-0.5">
                  <div v-if="playerEquippedMap[si]"
                       class="w-[56px] h-[56px] rounded overflow-hidden transition-all duration-200 cursor-pointer relative"
                       :style="{ ...qBorder(playerEquippedMap[si].quality), background: QUALITY_HEX[playerEquippedMap[si].quality] + '0a' }"
                       @click="selectEquip(playerEquippedMap[si])">
                    <img :src="getEquipImage(playerEquippedMap[si].itemName || stripSetSuffix(playerEquippedMap[si].setName))" class="absolute inset-0 w-full h-full object-cover" alt="" />
                    <span v-if="getTierFromSet(playerEquippedMap[si].setName)"
                          class="absolute top-0 left-0 text-[8px] font-bold px-1 py-[1px] rounded-br z-10 leading-none"
                          :style="tierBadgeStyle(getTierFromSet(playerEquippedMap[si].setName)!)">T{{ getTierFromSet(playerEquippedMap[si].setName) }}</span>
                    <div v-if="playerEquippedMap[si].enhanceLevel > 0" class="absolute top-0.5 right-0.5 text-[7px] font-bold text-gold-400 bg-depth-900/80 px-1 rounded border border-gold-400/20 leading-tight z-10">+{{ playerEquippedMap[si].enhanceLevel }}</div>
                    <div class="absolute bottom-0 left-0 right-0 text-center text-[9px] font-bold leading-tight truncate px-1 pb-0.5" :style="qualityTextStyle(playerEquippedMap[si].quality)">{{ playerEquippedMap[si].itemName || stripSetSuffix(playerEquippedMap[si].setName) }}</div>
                  </div>
                  <div v-else class="w-[56px] h-[56px] rounded flex flex-col items-center justify-center border-2 border-dashed"
                       style="border-color: var(--border-subtle-3); background: rgba(var(--color-overlay-rgb), 0.02)">
                    <span class="text-[9px] text-depth-600">空</span>
                  </div>
                  <span class="text-[9px] text-depth-500 leading-none">{{ SLOT_PIECE_NAMES[si] }}</span>
                </div>
              </div>
            </div>

            <!-- 属性 -->
            <div class="card card-gold px-3 py-2">
              <div class="text-xs tracking-wider text-depth-500 font-medium mb-2 text-center">— 属 性 —</div>
              <div class="grid grid-cols-2 gap-1">
                <div v-for="attr in playerAttributesList" :key="attr.label"
                     class="rounded px-2.5 py-1.5 flex items-center justify-between"
                     style="background: var(--bg-section)">
                  <span class="text-xs text-depth-400 tracking-wide">{{ attr.label }}</span>
                  <span class="text-sm font-bold ml-2" :class="attr.color">{{ attr.value }}</span>
                </div>
              </div>
            </div>

            <!-- 功法 -->
            <div class="card card-gold px-3 py-2">
              <div class="text-xs tracking-wider text-depth-500 font-medium mb-2 text-center">— 功 法 —</div>
              <div class="flex gap-1 flex-nowrap justify-center">
                <template v-for="(slot, idx) in playerSkillSlots" :key="idx">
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
            </div>

            <!-- 丹药 -->
            <div class="card card-gold px-3 py-2">
              <div class="text-xs tracking-wider text-depth-500 font-medium mb-2 text-center">— 丹 药 —</div>
              <div class="flex gap-1 flex-nowrap justify-center">
                <template v-for="(buff, idx) in playerPillSlots" :key="idx">
                  <span v-if="buff"
                        class="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded min-w-0 flex-1 justify-center"
                        style="background: rgba(110,231,183,0.06); border: 1px solid rgba(110,231,183,0.15)">
                    <span style="color: #6ee7b7">{{ buff.name }}</span>
                  </span>
                  <span v-else
                        class="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded border border-dashed border-white/[0.08] text-depth-500 select-none min-w-0 flex-1 justify-center">空位</span>
                </template>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>
  </Teleport>

  <!-- Equipment detail dialog -->
  <Teleport to="body">
    <div v-if="selectedEquip"
         class="fixed inset-0 z-[60] flex items-center justify-center p-4"
         style="background: var(--bg-modal-overlay)"
         @click.self="closeEquipDetail">
      <div class="w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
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
                <div class="text-sm font-bold" :style="qualityTextStyle(selectedEquip.quality)">
                  {{ selectedEquip.itemName || stripSetSuffix(selectedEquip.setName) }}
                  <span v-if="selectedEquip.enhanceLevel > 0" class="text-[11px] font-bold text-gold-400 bg-depth-800/90 px-1.5 rounded border border-gold-400/20 ml-1.5">+{{ selectedEquip.enhanceLevel }}</span>
                </div>
                <div class="text-[10px] text-depth-400 mt-0.5">{{ SLOT_PIECE_NAMES[selectedEquip.equipSlot] || selectedEquip.slotName }}</div>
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
          <div v-if="selectedEquip.affixes?.length" class="p-3 rounded-lg" style="background: var(--bg-section); border: var(--border-section)">
            <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-1.5">随机词条</div>
            <div v-for="affix in selectedEquip.affixes" :key="affix.type" class="flex items-center justify-between text-xs"><span class="text-depth-400">{{ formatAffixName(affix.type) }}</span><span class="font-bold" :style="affixTextStyle(affix.value)">+{{ affix.value }}{{ affix.type === '暴击率' || affix.type === '暴击伤害' || affix.type === '攻击速度' || affix.type === '闪避' || affix.type === '生命偷取' || affix.type === '免疫控制' || affix.type === '格挡' || affix.type === '反震' || affix.type === '穿透' || affix.type === '治疗加深' ? '%' : '' }}</span></div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>

  <!-- Skill detail dialog -->
  <Teleport to="body">
    <div v-if="selectedSkill"
         class="fixed inset-0 z-[60] flex items-center justify-center p-4"
         style="background: var(--bg-modal-overlay)"
         @click.self="closeSkillDetail">
      <div class="w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border"
           :style="{ ...qBorder(selectedSkill.rarity), background: 'var(--bg-modal-content)' }"
           @click.stop>
        <div class="p-5">
          <div class="flex items-start justify-between mb-3">
            <div class="flex items-center gap-3">
              <div class="w-12 h-12 rounded-lg flex items-center justify-center border"
                   :style="{ ...qBorder(selectedSkill.rarity), background: QUALITY_HEX[selectedSkill.rarity] + '11' }">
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
              </div>
            </div>
            <button class="w-6 h-6 rounded flex items-center justify-center text-depth-400 hover:text-depth-200 hover:bg-white/[0.05] transition-colors shrink-0 ml-2"
                    @click="closeSkillDetail">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          <div v-if="selectedSkill.description" class="mb-3 p-3 rounded-lg" style="background: var(--bg-section); border: var(--border-section)">
            <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-2">功法描述</div>
            <div class="text-xs text-depth-200 leading-relaxed">{{ selectedSkill.description }}</div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
/* The card-gold style used by LeaderboardView */
.card-gold {
  border: 1px solid rgba(212, 165, 116, 0.06);
  background: rgba(var(--color-overlay-rgb), 0.01);
  border-radius: 0.5rem;
}
</style>
