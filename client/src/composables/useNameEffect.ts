import { computed, type Ref } from 'vue'
import { useMonthlyCardStore } from '../stores/monthlyCard'

export function useNameEffect(dataEffect?: Ref<string | undefined | null>) {
  const store = useMonthlyCardStore()

  const effectId = computed(() => {
    // If data effect is provided (from API: other players' names), use it
    if (dataEffect?.value) return dataEffect.value
    // Otherwise use current player's store - any active card gives imperial-gold
    if (store.isActive) return 'imperial-gold'
    return null
  })

  const effectClass = computed(() => {
    if (!effectId.value) return ''
    return `name-effect--${effectId.value}`
  })

  const hasSparkles = computed(() => {
    return effectId.value === 'imperial-gold'
  })

  const effectOn = computed(() => {
    return !!effectId.value
  })

  return { effectClass, hasSparkles, effectOn, effectId }
}
