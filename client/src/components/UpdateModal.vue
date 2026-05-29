<script setup lang="ts">
const emit = defineEmits<{
  update: []
}>()

function handleUpdate() {
  emit('update')
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[60] flex items-center justify-center p-4"
         style="background: rgba(5,5,8,0.92)">
      <div class="w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border"
           style="border-color: rgba(110,231,183,0.15); background: linear-gradient(160deg, rgba(17,17,24,0.98) 0%, rgba(10,10,15,0.99) 100%); box-shadow: 0 0 60px rgba(110,231,183,0.06);">
        <!-- Decorative top line -->
        <div class="h-px bg-gradient-to-r from-transparent via-jade-400/20 to-transparent mx-5"></div>

        <!-- Content -->
        <div class="px-6 py-8 flex flex-col items-center text-center gap-5">
          <!-- Icon -->
          <div class="w-14 h-14 rounded-full flex items-center justify-center"
               style="border: 1px solid rgba(110,231,183,0.15); background: rgba(110,231,183,0.04);">
            <svg class="w-7 h-7 text-jade-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M21 2v4h-4" stroke-linecap="round"/>
              <path d="M3.88 8.11A10 10 0 1 1 12 22a10 10 0 0 1-8.12-4.12" stroke-linecap="round"/>
              <path d="M12 12v4" stroke-linecap="round"/>
              <path d="M12 8h.01" stroke-linecap="round"/>
            </svg>
          </div>

          <!-- Title -->
          <h1 class="text-xl font-ink font-bold text-jade-400 tracking-[0.15em]">版本更新</h1>

          <div class="h-px w-12 bg-jade-400/20"></div>

          <!-- Message -->
          <div class="space-y-2">
            <p class="text-sm text-depth-200 leading-relaxed">
              游戏已更新至新版本
            </p>
            <p class="text-xs text-depth-400 leading-relaxed">
              请刷新页面以获取最新内容，避免出现错误
            </p>
          </div>

          <!-- Button -->
          <button class="btn-gold text-base px-10 py-3 tracking-wider mt-2"
                  @click="handleUpdate">
            <span class="flex items-center gap-2">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 2v4h-4" stroke-linecap="round"/>
                <path d="M3.88 8.11A10 10 0 1 1 12 22a10 10 0 0 1-8.12-4.12" stroke-linecap="round"/>
              </svg>
              立即更新
            </span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
