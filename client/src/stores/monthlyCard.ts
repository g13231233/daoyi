import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export interface CardTier {
  type: 'monthly' | 'quarterly' | 'yearly'
  name: string
  price: number
  durationDays: number
  titleName: string
  benefits: {
    cultivationBonus: string
    marketTaxReduction: string
    maxCultivationHours: number
    autoBreakthrough: boolean
  }
}

export const CARD_TIERS: CardTier[] = [
  {
    type: 'monthly',
    name: '月卡',
    price: 200,
    durationDays: 30,
    titleName: '月华贵胄',
    benefits: {
      cultivationBonus: '+20%',
      marketTaxReduction: '-20%',
      maxCultivationHours: 12,
      autoBreakthrough: true,
    },
  },
  {
    type: 'quarterly',
    name: '季卡',
    price: 1200,
    durationDays: 90,
    titleName: '季华尊者',
    benefits: {
      cultivationBonus: '+60%',
      marketTaxReduction: '-50%',
      maxCultivationHours: 18,
      autoBreakthrough: true,
    },
  },
  {
    type: 'yearly',
    name: '年卡',
    price: 2400,
    durationDays: 365,
    titleName: '年华帝君',
    benefits: {
      cultivationBonus: '+120%',
      marketTaxReduction: '免税费',
      maxCultivationHours: 24,
      autoBreakthrough: true,
    },
  },
]

const CARD_TIER_MAP: Record<string, CardTier> = {}
for (const t of CARD_TIERS) {
  CARD_TIER_MAP[t.type] = t
}

export const useMonthlyCardStore = defineStore('monthlyCard', () => {
  const cardType = ref<string>('none')
  const isActive = ref(false)
  const expiresAt = ref<number | null>(null)

  function load() {
    try {
      const saved = localStorage.getItem('daoyi_card')
      if (saved) {
        const data = JSON.parse(saved)
        cardType.value = data.cardType ?? 'none'
        isActive.value = data.isActive ?? false
        expiresAt.value = data.expiresAt ?? null
      }
    } catch { /* ignore */ }
  }

  function save() {
    localStorage.setItem('daoyi_card', JSON.stringify({
      cardType: cardType.value,
      isActive: isActive.value,
      expiresAt: expiresAt.value,
    }))
  }

  const remainingDays = computed(() => {
    if (!isActive.value || !expiresAt.value) return 0
    const remaining = expiresAt.value - Date.now()
    return Math.max(0, Math.ceil(remaining / 86400000))
  })

  const activeCardTier = computed(() => {
    if (!isActive.value || cardType.value === 'none') return null
    return CARD_TIER_MAP[cardType.value] || null
  })

  function deactivate() {
    cardType.value = 'none'
    isActive.value = false
    expiresAt.value = null
    save()
  }

  function syncFromServer(data: {
    cardType?: string
    isActive: boolean
    remainingDays: number
    expiresAt?: number
    nameEffect?: string
  }) {
    cardType.value = data.cardType || 'none'
    isActive.value = data.isActive
    if (data.isActive) {
      // Prefer server's exact expiresAt timestamp over reconstructing from ceil'd remainingDays
      expiresAt.value = data.expiresAt ?? (Date.now() + data.remainingDays * 86400000)
    } else {
      expiresAt.value = null
      cardType.value = 'none'
    }
    save()
  }

  return {
    cardType,
    isActive,
    expiresAt,
    remainingDays,
    activeCardTier,
    CARD_TIERS,
    syncFromServer,
    deactivate,
    load,
    save,
  }
})
