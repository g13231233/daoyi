<script setup lang="ts">
import { onMounted, ref } from 'vue'

const props = defineProps<{
  value: number
  type: string
  x?: number
}>()

const visible = ref(true)

onMounted(() => {
  setTimeout(() => { visible.value = false }, 1000)
})
</script>

<template>
  <Transition name="dn">
    <div v-if="visible" class="dn" :class="'dn--' + type"
         :style="{ '--x': (x || 0) + 'px' }">
      {{ value }}
    </div>
  </Transition>
</template>

<style scoped>
.dn {
  position: absolute; font-weight: 800; white-space: nowrap;
  font-family: 'Noto Serif SC', serif; pointer-events: none;
  font-size: 16px; z-index: 30;
}
.dn--attack { color: #d4a574; }
.dn--damage { color: #dc4c3c; }
.dn--crit { color: #facc15; font-size: 22px; }
.dn--heal { color: #6ee7b7; }
.dn-enter-active { animation: float-up 1.0s ease-out both; }
.dn-leave-active { transition: opacity 0.3s; }
.dn-leave-to { opacity: 0; }
@keyframes float-up {
  0% { opacity: 0; transform: translateX(var(--x,0px)) translateY(10px); }
  15% { opacity: 1; transform: translateX(var(--x,0px)) translateY(0); }
  100% { opacity: 0; transform: translateX(var(--x,0px)) translateY(-30px); }
}
</style>
