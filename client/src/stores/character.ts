import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { getCharacterInfo } from '../services/gameApi'

export interface CharacterInfo {
  characterId: string
  name: string
  gender: string
  realm: string
  realmLevel: number
  currentHp: number
  maxHp: number
  exp: number
  expRequired: number
  attributes: {
    maxHp: number
    attack: number
    skill: number
    defense: number
    critRate: number
    critDmg: number
    dodge: number
    speed: number
    hit: number
    fortune: number
    lifeSteal: number
    controlImmune: number
    block: number
    thorns: number
    penetrate: number
    healAmplify: number
  }
  stamina: number
  maxStamina: number
  spiritStones: number
  bagCapacity: number
  unlockedMaps: number[]
  isCultivating: boolean
  cultivationStartedAt?: number | null
  cultivationRate?: number
  baseCultivationRate?: number
  arenaBonus?: number
  puDuPct?: number
  breakthroughRate?: number
  heavenTokens?: number
  consecutiveFailures?: number
  breakthroughCooldownUntil?: number | null
  carbon?: number
  pillInventory?: Record<string, number>
  materialInventory?: Record<string, number>
  avatar?: string | null
  activeTitle?: string | null
  activeTitleName?: string | null
  activeTitleColor?: string | null
  expBoost?: number
  nameEffect?: string
  monthlyCardExpiresAt?: number | null
  jade?: number
  cardType?: string
  cardExpiresAt?: number | null
  skillPoints?: number
  equippedSkills?: string[]
  skillSchemeIndex?: number
  sectId?: string | null
  sectCultivationBonus?: number
}

export const useCharacterStore = defineStore('character', () => {
  const character = ref<CharacterInfo | null>(null)
  const loading = ref(false)
  let hpPollTimer: ReturnType<typeof setInterval> | null = null
  let hpPollPaused = false

  const hpPercent = computed(() => {
    if (!character.value) return 100
    const hp = character.value.currentHp ?? character.value.maxHp
    const max = character.value.attributes?.maxHp || character.value.maxHp || 1
    return Math.min(100, (hp / max) * 100)
  })

  const expPercent = computed(() => {
    if (!character.value) return 0
    return Math.min(100, (character.value.exp / character.value.expRequired) * 100)
  })

  const staminaPercent = computed(() => {
    if (!character.value) return 0
    return Math.min(100, (character.value.stamina / character.value.maxStamina) * 100)
  })

  const REALM_CHARS = ['一','二','三','四','五','六','七','八','九']

  function realmLevelChar(level: number): string {
    return REALM_CHARS[level - 1] || ''
  }

  const realmDisplay = computed(() => {
    if (!character.value) return ''
    return `${character.value.realm}${realmLevelChar(character.value.realmLevel)}重`
  })

  async function fetchCharacter() {
    loading.value = true
    try {
      const res: any = await getCharacterInfo()
      character.value = res.data
      localStorage.setItem('characterId', res.data.characterId)
      startHpPolling()
    } catch (error) {
      // fetchCharacter errors are handled by the caller with user-facing toasts
    } finally {
      loading.value = false
    }
  }

  /** Poll character data every 3s to sync maxHp and stamina */
  function startHpPolling() {
    if (hpPollTimer) return
    hpPollTimer = setInterval(async () => {
      if (hpPollPaused) return
      try {
        const res: any = await getCharacterInfo()
        if (res.data && character.value) {
          // Use server HP value to ensure damage is reflected
          character.value.currentHp = res.data.currentHp
          character.value.maxHp = res.data.maxHp
          character.value.stamina = res.data.stamina
          if (res.data.attributes) {
            character.value.attributes = res.data.attributes
          }
          // Sync nameEffect for monthly card
          if (res.data.nameEffect !== undefined) {
            character.value.nameEffect = res.data.nameEffect
          }
          // Sync cultivation state
          character.value.isCultivating = res.data.isCultivating ?? false
          // Sync spiritStones for timely resource updates
          if (res.data.spiritStones !== undefined) {
            character.value.spiritStones = res.data.spiritStones
          }
          // Sync skillPoints for red-dot notification
          if (res.data.skillPoints !== undefined) {
            character.value.skillPoints = res.data.skillPoints
          }
          // Sync buff/rate changes (e.g. pill buff expiry)
          character.value.expBoost = res.data.expBoost ?? 0
          character.value.cultivationRate = res.data.cultivationRate
          character.value.baseCultivationRate = res.data.baseCultivationRate
          character.value.puDuPct = res.data.puDuPct
          character.value.arenaBonus = res.data.arenaBonus
          character.value.sectCultivationBonus = res.data.sectCultivationBonus
        }
      } catch (e) {
          console.warn('[CharacterStore] HP polling error:', e)
      }
    }, 3000)
  }

  function stopHpPolling() {
    if (hpPollTimer) {
      clearInterval(hpPollTimer)
      hpPollTimer = null
    }
  }

  function pauseHpPolling() {
    hpPollPaused = true
  }

  function resumeHpPolling() {
    hpPollPaused = false
  }

  function updateStamina(stamina: number) {
    if (character.value) {
      character.value.stamina = stamina
    }
  }

  function updateExp(exp: number) {
    if (character.value) {
      character.value.exp = exp
    }
  }

  function updateSpiritStones(stones: number) {
    if (character.value) {
      character.value.spiritStones = stones
    }
  }

  function updateCurrentHp(hp: number) {
    if (!character.value) return
    const maxHp = character.value.attributes?.maxHp || character.value.maxHp
    if (!maxHp) {
      character.value.currentHp = Math.max(0, hp)
      return
    }
    character.value.currentHp = Math.max(0, Math.min(hp, maxHp))
  }

  return {
    character,
    loading,
    hpPercent,
    expPercent,
    staminaPercent,
    realmDisplay,
    realmLevelChar,
    fetchCharacter,
    startHpPolling,
    stopHpPolling,
    pauseHpPolling,
    resumeHpPolling,
    updateStamina,
    updateExp,
    updateSpiritStones,
    updateCurrentHp,
  }
})
