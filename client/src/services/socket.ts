import { io, Socket } from 'socket.io-client'

let socket: Socket | null = null

export function connectSocket(token: string): Socket {
  if (socket?.connected) {
    return socket
  }

  // 清除旧连接的监听器，防止堆积
  if (socket) {
    socket.off('connect')
    socket.off('disconnect')
    socket.off('connect_error')
    socket.off('force_logout')
    socket.disconnect()
  }

  socket = io('/', {
    auth: { token },
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
  })

  socket.on('connect', () => {
    console.log('[Socket] Connected')
  })

  socket.on('disconnect', (reason) => {
    console.log('[Socket] Disconnected:', reason)
  })

  /** Handle forced logout from server (another device logged in) */
  socket.on('force_logout', (data) => {
    console.warn('[Socket] Forced logout:', data?.message)
    forceLogout()
  })

  socket.on('connect_error', (error) => {
    console.warn('[Socket] Connection error:', error.message)
    if (error.message === '账号已在其他设备登录') {
      forceLogout()
    }
  })

  return socket
}

/**
 * Forced logout: clean up socket, then notify App.vue to show a themed modal.
 * The modal handles clearing auth state and redirecting to login on user confirmation.
 */
function forceLogout() {
  // Stop reconnection and clean up socket listeners
  if (socket) {
    socket.off('connect')
    socket.off('disconnect')
    socket.off('force_logout')
    socket.off('connect_error')
    socket.disconnect()
    socket = null
  }
  // Tell App.vue to show the force-logout modal
  window.dispatchEvent(new CustomEvent('force-logout'))
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect()
    socket = null
  }
}

export function getSocket(): Socket | null {
  return socket
}

export type ChatSegment = {
  text: string
  color?: string
}

export type ChatMessage = {
  channel: string
  from: string
  characterId?: string | null
  activeTitle?: string | null
  activeTitleName?: string | null
  content: string
  time: string
  segments?: ChatSegment[]
  isTeamRecruit?: boolean
  teamId?: string
}
