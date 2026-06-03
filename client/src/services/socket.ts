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

  socket.on('connect_error', (error) => {
    console.warn('[Socket] Connection error:', error.message)
  })

  return socket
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
