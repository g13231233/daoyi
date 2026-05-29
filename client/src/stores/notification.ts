import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getSocket } from '../services/socket'

export const useNotificationStore = defineStore('notification', () => {
  const counts = ref<Record<string, number>>({})

  function setCount(key: string, count: number) {
    counts.value[key] = count
  }

  function getCount(key: string): number {
    return counts.value[key] ?? 0
  }

  function clearCount(key: string) {
    counts.value[key] = 0
  }

  function initSocketListener() {
    const socket = getSocket()
    if (!socket) return

    socket.on('notification:update', (data: { type: string; count: number }) => {
      setCount(data.type, data.count)
    })
  }

  return {
    counts,
    setCount,
    getCount,
    clearCount,
    initSocketListener,
  }
})
