<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useUiStore } from '../stores/ui'
import { useAuthStore } from '../stores/auth'
import { useCharacterStore } from '../stores/character'
import { getSocket, ChatSegment, ChatMessage } from '../services/socket'
import { getCharacterPublicInfo, joinTeam } from '../services/gameApi'
import { QUALITY_HEX, TITLE_COLORS, titleTextStyle } from '../utils/constants'

const ui = useUiStore()

const messages = ref<ChatMessage[]>([])
const inputMessage = ref('')
const chatListRef = ref<HTMLDivElement | null>(null)
const isResizing = ref(false)

const showPlayerPopup = ref(false)
const playerPopupInfo = ref<{ name: string; realm: string; realmLevel: number } | null>(null)
const playerPopupLoading = ref(false)

// Track last sent message for dedup against server echo
const lastSentMsg = { from: '', content: '', time: 0 }

const lastMessage = computed(() => {
  if (messages.value.length === 0) return null
  return messages.value[messages.value.length - 1]
})

onMounted(() => {
  const socket = getSocket()
  if (socket) {
    socket.on('chat:message', onChatMessage)
    socket.on('chat:history', onChatHistory)
    socket.on('connect', onSocketReconnect)
    socket.emit('chat:history', { channel: 'all' })
  }

  window.addEventListener('beforeunload', beforeUnloadHandler)
})

onUnmounted(() => {
  messages.value = []
  const socket = getSocket()
  if (socket) {
    socket.off('chat:message', onChatMessage)
    socket.off('chat:history', onChatHistory)
    socket.off('connect', onSocketReconnect)
  }
  window.removeEventListener('beforeunload', beforeUnloadHandler)
})

function onSocketReconnect() {
  const socket = getSocket()
  if (socket) {
    socket.emit('chat:history', { channel: 'all' })
  }
}

function onChatMessage(msg: ChatMessage) {
  // Dedup: skip server echo of our own optimistic update
  if (
    msg.from === lastSentMsg.from &&
    msg.content === lastSentMsg.content &&
    Date.now() - lastSentMsg.time < 3000 &&
    lastSentMsg.time > 0
  ) {
    lastSentMsg.time = 0
    return
  }
  messages.value.push(msg)
  scrollToBottom()
}

function onChatHistory(data: { channel: string; messages: ChatMessage[] }) {
  for (const msg of data.messages) {
    const exists = messages.value.some(
      m => m.time === msg.time && m.from === msg.from && m.content === msg.content
    )
    if (!exists) {
      messages.value.push(msg)
    }
  }
  messages.value.sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime())
  scrollToBottom()
}

function beforeUnloadHandler() {
  messages.value = []
}

watch(() => ui.chatExpanded, (expanded) => {
  if (expanded) nextTick(scrollToBottom)
})

function onResizeStart(e: MouseEvent) {
  isResizing.value = true
  document.addEventListener('mousemove', onResizeMove)
  document.addEventListener('mouseup', onResizeEnd)
}

function onResizeMove(e: MouseEvent) {
  if (!isResizing.value) return
  const newHeight = window.innerHeight - e.clientY
  ui.setChatHeight(newHeight)
}

function onResizeEnd() {
  isResizing.value = false
  document.removeEventListener('mousemove', onResizeMove)
  document.removeEventListener('mouseup', onResizeEnd)
}

function scrollToBottom() {
  nextTick(() => {
    if (chatListRef.value) {
      chatListRef.value.scrollTop = chatListRef.value.scrollHeight
    }
  })
}

function sendMessage() {
  const text = inputMessage.value.trim()
  if (!text) return

  // 乐观更新：立即显示消息到本地列表，不等服务器回声
  const authStore = useAuthStore()
  const charStore = useCharacterStore()
  const optimisticMsg: ChatMessage = {
    channel: 'world',
    from: charStore.character?.name || authStore.characterName || '未知',
    characterId: charStore.character?.characterId || null,
    activeTitle: charStore.character?.activeTitle || null,
    activeTitleName: charStore.character?.activeTitleName || null,
    content: text,
    time: new Date().toISOString(),
  }
  messages.value.push(optimisticMsg)
  scrollToBottom()

  // Record for dedup against server echo
  lastSentMsg.from = optimisticMsg.from
  lastSentMsg.content = text
  lastSentMsg.time = Date.now()

  const socket = getSocket()
  if (socket) {
    socket.emit('chat:send', { channel: 'world', message: text })
  }
  inputMessage.value = ''
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    sendMessage()
  }
}

async function handleTeamLink(teamId: string) {
  try {
    const r: any = await joinTeam(teamId)
    if (r.code === 0) {
      ui.showToast('加入队伍成功！', 'success')
      const socket = getSocket()
      socket?.emit('team:join', { teamId })
    } else {
      ui.showToast(r.message || '加入失败', 'error')
    }
  } catch (e: any) {
    ui.showToast(e?.message || '加入失败', 'error')
  }
}

function parseTeamLink(text: string): { teamId: string } | null {
  const match = text.match(/team:([a-f0-9]+)/i)
  return match ? { teamId: match[1] } : null
}

function segmentStyle(seg: ChatSegment): Record<string, string> {
  if (!seg.color) return {}
  if (seg.color === '彩色') {
    return {
      background: 'linear-gradient(90deg,#f472b6,#60a5fa,#c084fc)',
      '-webkit-background-clip': 'text',
      '-webkit-text-fill-color': 'transparent',
    }
  }
  const hex = QUALITY_HEX[seg.color]
  return hex ? { color: hex } : {}
}

async function showPlayerInfo(characterId: string | null | undefined, playerName: string) {
  if (!characterId) {
    ui.showToast('无法获取该玩家信息', 'error')
    return
  }
  playerPopupLoading.value = true
  showPlayerPopup.value = true
  playerPopupInfo.value = null
  try {
    const res: any = await getCharacterPublicInfo(characterId)
    if (res.code === 0 && res.data) {
      playerPopupInfo.value = {
        name: res.data.name,
        realm: res.data.realm,
        realmLevel: res.data.realmLevel,
      }
    } else {
      playerPopupInfo.value = null
      ui.showToast('获取玩家信息失败', 'error')
    }
  } catch {
    playerPopupInfo.value = null
    ui.showToast('获取玩家信息失败', 'error')
  } finally {
    playerPopupLoading.value = false
  }
}

function closePlayerPopup() {
  showPlayerPopup.value = false
  playerPopupInfo.value = null
}
</script>

<template>
  <!-- Minimized Chat Bar -->
  <div
    v-if="!ui.chatExpanded"
    class="fixed lg:bottom-0 left-0 lg:left-60 right-0 lg:right-[360px] z-30 flex items-center cursor-pointer select-none transition-all duration-200 hover:bg-depth-800/40 chat-bottom-bar"
    style="height: 28px; background: var(--bg-mobile-nav); border-top-color: var(--border-subtle); backdrop-filter: blur(8px);"
    @click="ui.toggleChat()"
  >
    <span v-if="lastMessage" class="flex-1 truncate text-[11px] text-depth-500 px-2 leading-none">
      <span class="text-gold-400/60">{{ lastMessage.from }}: </span>
      <span>{{ lastMessage.content }}</span>
    </span>
    <span v-else class="flex-1"></span>
    <span class="flex items-center gap-2 ml-auto px-2 shrink-0">
      <span
        class="flex items-center gap-1 text-[11px] text-jade-400/70 hover:text-jade-400 transition-colors"
        :title="`${ui.onlinePlayerCount} 人在线`"
      >
        <span class="w-1.5 h-1.5 rounded-full bg-jade-400/70 inline-block"></span>
        {{ ui.onlinePlayerCount }}
      </span>
      <span class="text-[11px] text-depth-400">▲</span>
    </span>
  </div>

  <!-- Chat Window -->
  <div
    v-if="ui.chatExpanded"
    class="fixed lg:bottom-0 left-0 lg:left-60 right-0 lg:right-[360px] z-30 flex flex-col chat-bottom-bar"
    :style="{
      height: ui.chatHeight + 'px',
      background: 'var(--bg-mobile-nav)',
      borderTop: '1px solid var(--border-subtle)',
      backdropFilter: 'blur(16px)',
    }"
  >
    <!-- Drag resize handle -->
    <div
      class="w-full shrink-0 cursor-ns-resize select-none transition-colors"
      :class="isResizing ? 'bg-gold-400/30' : 'hover:bg-white/[0.06]'"
      style="height: 4px;"
      @mousedown.prevent="onResizeStart"
    ></div>

    <!-- Header + Minimize -->
    <div class="flex px-3 pt-2 pb-1.5 items-center" style="border-bottom: 1px solid var(--border-subtle);">
      <span class="text-[11px] tracking-wider text-depth-400">聊天</span>
      <div class="flex-1"></div>
      <button
        class="text-depth-400 hover:text-gold-400 transition-colors text-[13px] px-1 leading-none"
        title="最小化"
        @click="ui.toggleChat()"
      >—</button>
    </div>

    <!-- Messages List -->
    <div
      ref="chatListRef"
      class="flex-1 overflow-y-auto px-3 py-2 space-y-1 scroll-container"
    >
      <div v-for="(msg, idx) in messages" :key="idx" class="flex items-baseline py-0.5 leading-tight">
        <span v-if="msg.characterId" class="shrink-0 cursor-pointer" @click="showPlayerInfo(msg.characterId, msg.from)">
          <span v-if="msg.activeTitleName" class="text-[11px] font-bold font-ink" :style="titleTextStyle('gold')">【{{ msg.activeTitleName }}】</span>
          <span class="text-gold-400 font-bold text-[11px] hover:text-gold-300">{{ msg.from }}:</span>
        </span>
        <span v-else class="text-gold-400 font-bold shrink-0 text-[11px]">
          {{ msg.from }}:
        </span>
        <span class="text-depth-200 text-[11px] break-all leading-relaxed">
          <template v-if="msg.channel === 'recruit' && parseTeamLink(msg.content)">
            <span>{{ msg.content.replace(/\(team:[a-f0-9]+\)/, '').replace(/点击加入\s*/, '') }}</span>
            <button
              class="ml-1 text-jade-400 hover:text-jade-300 underline text-[11px]"
              @click="handleTeamLink(parseTeamLink(msg.content)!.teamId)"
            >
              [点击加入]
            </button>
          </template>
          <template v-else-if="msg.segments">
            <template v-for="(seg, si) in msg.segments" :key="si">
              <span :style="segmentStyle(seg)">{{ seg.text }}</span>
            </template>
          </template>
          <template v-else>
            {{ msg.content }}
          </template>
        </span>
      </div>
      <div v-if="messages.length === 0" class="text-depth-500 text-xs text-center py-4">
        暂无消息
      </div>
    </div>

    <!-- Input Bar -->
    <div
      class="flex gap-2 p-2.5 items-center"
      style="border-top: 1px solid var(--border-subtle);"
    >
      <input
        v-model="inputMessage"
        class="input-field flex-1 text-xs !py-2"
        placeholder="说点什么..."
        @keydown="handleKeydown"
      />
      <button class="btn-gold text-xs px-4 py-1.5 !rounded-lg" @click="sendMessage">发送</button>
    </div>
  </div>

  <!-- Player Info Popup -->
  <teleport to="body">
    <div
      v-if="showPlayerPopup"
      class="fixed inset-0 z-50 flex items-center justify-center"
      style="background: var(--bg-dark-overlay)"
      @click.self="closePlayerPopup"
    >
      <div class="card p-5 min-w-[220px] max-w-[300px] animate-fade-in" @click.stop>
        <div v-if="playerPopupLoading" class="text-depth-400 text-sm text-center py-4">
          加载中...
        </div>
        <div v-else-if="!playerPopupInfo" class="text-depth-400 text-sm text-center py-4">
          无法获取玩家信息
          <div class="mt-3">
            <button class="btn-secondary text-xs px-3 py-1 rounded-lg" @click="closePlayerPopup">关闭</button>
          </div>
        </div>
        <template v-else>
          <div class="text-center mb-3">
            <div class="text-gold-400 font-bold text-base">{{ playerPopupInfo.name }}</div>
          </div>
          <div class="space-y-2 text-sm">
            <div class="flex justify-between items-center">
              <span class="text-depth-400">境界</span>
              <span class="text-depth-100 font-medium">{{ playerPopupInfo.realm }} {{ playerPopupInfo.realmLevel }}重</span>
            </div>
          </div>
          <div class="mt-4 text-center">
            <button class="btn-secondary text-xs px-3 py-1 rounded-lg" @click="closePlayerPopup">关闭</button>
          </div>
        </template>
      </div>
    </div>
  </teleport>
</template>

<style scoped>
select option {
  background: var(--color-depth-700);
  color: var(--color-depth-100);
}

@media (max-width: 1023px) {
  .chat-bottom-bar {
    bottom: calc(3.5rem + env(safe-area-inset-bottom, 0px));
  }
}
</style>
