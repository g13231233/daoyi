<script setup lang="ts">
defineProps<{
  show: boolean
  title: string
  confirmText?: string
  cancelText?: string
  loading?: boolean
}>()

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()
</script>

<template>
  <Teleport to="body">
    <div v-if="show" class="fixed inset-0 z-[60] flex items-center justify-center p-4"
         style="background: rgba(0,0,0,0.6)"
         @click.self="!loading && emit('cancel')">
      <div class="w-full max-w-sm animate-fade-in rounded-lg border border-white/[0.08] overflow-hidden"
           style="background: var(--bg-modal-content, #0f0f1a)"
           @click.stop>
        <!-- Decorative top line -->
        <div class="h-px" style="background: linear-gradient(90deg, transparent, rgba(212,165,116,0.3), transparent)"></div>
        <div class="p-5">
          <h3 class="text-center font-ink font-bold text-lg mb-3" style="color: #d4a574">{{ title }}</h3>
          <div class="text-center text-sm leading-relaxed mb-5" style="color: #9ca3af">
            <slot />
          </div>
          <div class="flex gap-3 justify-center">
            <button class="px-5 py-2 rounded text-sm transition-all"
                    style="background: #1a1a2e; color: #888; border: 1px solid #2a2a3e;"
                    :disabled="loading"
                    @click="emit('cancel')">
              {{ cancelText || '取消' }}
            </button>
            <button class="px-5 py-2 rounded text-sm font-bold transition-all"
                    style="background: linear-gradient(135deg, rgba(110,231,183,0.15), rgba(110,231,183,0.05)); color: #6ee7b7; border: 1px solid rgba(110,231,183,0.25);"
                    :disabled="loading"
                    @click="emit('confirm')">
              {{ loading ? '处理中...' : (confirmText || '确认') }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
