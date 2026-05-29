import { ref } from 'vue'

export function useBattleAnimation() {
  const currentEffect = ref<string | null>(null)
  let effectTimer: any = null

  function playEffect(name: string) {
    currentEffect.value = name
    if (effectTimer) clearTimeout(effectTimer)
    effectTimer = setTimeout(() => {
      currentEffect.value = null
    }, 800)
  }

  function playSkillEffect(name: string) {
    currentEffect.value = name
    if (effectTimer) clearTimeout(effectTimer)
    effectTimer = setTimeout(() => {
      currentEffect.value = null
    }, 1200)
  }

  function cleanup() {
    if (effectTimer) clearTimeout(effectTimer)
    currentEffect.value = null
  }

  return { currentEffect, playEffect, playSkillEffect, cleanup }
}
