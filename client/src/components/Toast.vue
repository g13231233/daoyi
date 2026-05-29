<script setup lang="ts">
import { useUiStore } from '../stores/ui'
const ui = useUiStore()
</script>

<template>
  <Teleport to="body">
    <transition name="toast">
      <div v-if="ui.toastVisible"
           class="fixed top-0 left-0 right-0 z-[100]"
           style="opacity: 1; transform: translateY(0)">
        <div class="text-xs tracking-wider leading-relaxed text-center w-full"
             :class="{
               'text-jade-400': ui.toastType === 'success',
               'text-crimson-400': ui.toastType === 'error',
               'text-depth-200': ui.toastType === 'info',
             }"
             style="backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); background: rgba(10,10,15,0.6); border-bottom: 1px solid rgba(255,255,255,0.04);">
          <div class="px-4 py-2.5">{{ ui.toastMessage }}</div>
        </div>
      </div>
    </transition>
  </Teleport>
</template>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition: all 0.5s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-16px);
}
</style>
