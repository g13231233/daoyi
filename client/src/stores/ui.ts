import { defineStore } from 'pinia'
import { ref, watch } from 'vue'

export const useUiStore = defineStore('ui', () => {
  const chatExpanded = ref(false)
  const chatHeight = ref(200) // px
  const onlinePlayerCount = ref(0)
  const currentView = ref('cave')
  const showLoading = ref(false)
  const toastMessage = ref('')
  const toastType = ref<'success' | 'error' | 'info'>('info')
  const toastVisible = ref(false)
  let toastTimer: ReturnType<typeof setTimeout> | null = null

  function toggleChat() {
    chatExpanded.value = !chatExpanded.value
  }

  function setChatHeight(height: number) {
    chatHeight.value = Math.max(100, Math.min(400, height))
  }

  function showToast(message: string, type: 'success' | 'error' | 'info' = 'info') {
    if (toastTimer) clearTimeout(toastTimer)
    toastMessage.value = message
    toastType.value = type
    toastVisible.value = true
    toastTimer = setTimeout(() => {
      toastVisible.value = false
      toastTimer = null
    }, 3000)
  }

  return {
    chatExpanded,
    chatHeight,
    onlinePlayerCount,
    currentView,
    showLoading,
    toastMessage,
    toastType,
    toastVisible,
    toggleChat,
    setChatHeight,
    showToast,
  }
})
