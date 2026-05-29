<script setup lang="ts">
defineProps<{
  effect: string | null
}>()
</script>

<template>
  <Transition name="effect">
    <div v-if="effect" class="battle-effect">
      <span class="battle-effect__text">{{ effect }}</span>
    </div>
  </Transition>
</template>

<style scoped>
.battle-effect {
  position: absolute; inset: 0; display: flex; align-items: center;
  justify-content: center; pointer-events: none; z-index: 20;
}
.battle-effect__text {
  font-size: 28px; font-weight: 800; color: #c084fc;
  font-family: 'Noto Serif SC', serif; letter-spacing: 0.15em;
  text-shadow: 0 0 30px rgba(192,132,252,0.4), 0 0 60px rgba(0,0,0,0.9);
}
.effect-enter-active { transition: all 0.6s ease-out; }
.effect-leave-active { transition: all 0.4s ease-in; }
.effect-enter-from { opacity: 0; transform: scale(0.5); }
.effect-leave-to { opacity: 0; transform: translateY(-20px) scale(0.8); }
</style>
