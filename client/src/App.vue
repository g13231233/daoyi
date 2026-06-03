<script setup lang="ts">
import { onMounted, ref, provide } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from './stores/auth'
import { useCharacterStore } from './stores/character'
import { useUiStore } from './stores/ui'
import { connectSocket, getSocket } from './services/socket'
import { getCharacterInfo, getGameVersion } from './services/gameApi'
import { useNotificationStore } from './stores/notification'
import { isNavLocked, lockNav, unlockNav } from './router'
import './styles/nameEffects.css'
import { useMonthlyCardStore } from './stores/monthlyCard'
import NavBar from './components/NavBar.vue'
import RightPanel from './components/RightPanel.vue'
import ChatWindow from './components/ChatWindow.vue'
import Toast from './components/Toast.vue'
import UpdateModal from './components/UpdateModal.vue'

const router = useRouter()
const auth = useAuthStore()
const characterStore = useCharacterStore()
const ui = useUiStore()
const initializing = ref(true)
const showUpdateModal = ref(false)
const currentVersion = ref(0)

const VERSION_KEY = 'game_version'

// Track page transitions to prevent rapid-click blank screens on mobile
const pageTransitioning = ref(false)
provide('pageTransitioning', pageTransitioning)
function onPageLeave() {
  pageTransitioning.value = true
  lockNav(500)
}
function onPageAfterEnter() {
  pageTransitioning.value = false
  unlockNav()
}
function onPageAfterLeave() {
  pageTransitioning.value = false
  unlockNav()
}

function handleGameUpdate() {
  localStorage.setItem(VERSION_KEY, String(currentVersion.value))
  showUpdateModal.value = false
  useUiStore().showToast('版本已更新，部分功能可能需要刷新页面后生效', 'info')
}

async function checkVersion() {
  try {
    const res: any = await getGameVersion()
    const serverVersion = res.data?.version
    if (!serverVersion) return

    currentVersion.value = serverVersion
    const savedVersion = localStorage.getItem(VERSION_KEY)

    if (!savedVersion) {
      // First visit — save version, no modal
      localStorage.setItem(VERSION_KEY, String(serverVersion))
    } else if (Number(savedVersion) !== serverVersion) {
      // Version changed — show update modal
      showUpdateModal.value = true
    }
  } catch {
    // Silently ignore — server might be restarting
  }
}

onMounted(async () => {
  try {
    if (auth.isLoggedIn && auth.token) {
      try {
        connectSocket(auth.token)
      } catch (e) {
        console.warn('[App] Socket 连接失败:', e)
      }

      // Listen for online player count updates
      getSocket()?.on('online:count', (count: number) => {
        ui.onlinePlayerCount = count
      })

      // Detect server restart via WebSocket reconnect
      getSocket()?.on('connect', () => {
        checkVersion()
      })

      const notif = useNotificationStore()
      try {
        notif.initSocketListener()
      } catch (e) {
        console.warn('[App] 通知监听初始化失败:', e)
      }

      try {
        const res: any = await getCharacterInfo()
        if (res.data && res.data.name) {
          auth.setHasCharacter(true, res.data.name)
          characterStore.character = res.data
          characterStore.startHpPolling()
          // Sync monthly card status from character data
          const mc = useMonthlyCardStore()
          const cardRemainingMs = res.data.cardExpiresAt ? res.data.cardExpiresAt - Date.now() : 0
          if (res.data.cardType && res.data.cardType !== 'none' && cardRemainingMs > 0) {
            mc.syncFromServer({
              cardType: res.data.cardType,
              isActive: true,
              remainingDays: Math.max(0, Math.ceil(cardRemainingMs / 86400000)),
            })
          } else {
            mc.deactivate()
          }
        }
      } catch (error: any) {
        // Only clear hasCharacter on explicit 404 (no character); network errors preserve state
        if (error?.response?.status === 404) {
          auth.setHasCharacter(false)
        }
      }

      if (!auth.hasCharacter && router.currentRoute.value.path !== '/create-character') {
        router.replace('/create-character')
      } else if (auth.hasCharacter && router.currentRoute.value.path === '/create-character') {
        router.replace('/')
      }
    }

    // Check version on mount
    await checkVersion()

    // Check version when tab becomes visible again
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        checkVersion()
      }
    })
  } catch (e) {
    console.error('[App] 初始化异常:', e)
  } finally {
    initializing.value = false
  }
})
</script>

<template>
  <div v-if="initializing && auth.isLoggedIn" class="h-screen flex items-center justify-center bg-depth-900">
    <div class="text-gold-400 text-xl animate-breathe tracking-[0.3em]">道</div>
  </div>

  <div v-else class="h-screen flex flex-col bg-depth-900">
    <Toast />
    <UpdateModal v-if="showUpdateModal" @update="handleGameUpdate" />

    <template v-if="router.currentRoute.value.path === '/login' || router.currentRoute.value.path === '/register' || router.currentRoute.value.path === '/create-character'">
      <router-view v-slot="{ Component, route: r }">
        <transition name="page" mode="out-in"
          @before-leave="onPageLeave"
          @after-leave="onPageAfterLeave"
          @after-enter="onPageAfterEnter">
          <component :is="Component" :key="r.fullPath" />
        </transition>
      </router-view>
    </template>

    <template v-else-if="auth.isLoggedIn && auth.hasCharacter">
      <div class="flex flex-1 overflow-hidden">
        <NavBar />
        <div class="flex-1 flex flex-col overflow-hidden min-w-0">
          <main class="flex-1 scroll-container p-5 md:p-8 pb-24 lg:pb-8">
            <router-view v-slot="{ Component, route: r }">
              <transition name="page" mode="out-in"
                @before-leave="onPageLeave"
                @after-leave="onPageAfterLeave"
                @after-enter="onPageAfterEnter">
                <component :is="Component" :key="r.fullPath" />
              </transition>
            </router-view>
          </main>
        </div>
        <RightPanel />
      </div>
      <ChatWindow />
    </template>

    <template v-else>
      <router-view v-slot="{ Component, route: r }">
        <transition name="page" mode="out-in"
          @before-leave="onPageLeave"
          @after-leave="onPageAfterLeave"
          @after-enter="onPageAfterEnter">
          <component :is="Component" :key="r.fullPath" />
        </transition>
      </router-view>
    </template>
  </div>
</template>
