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

/** Clear auth state, notify user, and redirect to login */
function forceLogout() {
  localStorage.removeItem('token')
  localStorage.removeItem('userId')
  localStorage.removeItem('hasCharacter')
  localStorage.removeItem('characterName')
  localStorage.removeItem('characterId')
  // 弹出提示让用户知晓，然后强制重定向
  alert('您的账号已在其他设备登录，即将返回登录界面')
  window.location.href = '/login'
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
