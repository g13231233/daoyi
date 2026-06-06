<script setup lang="ts">
import { onMounted, onUnmounted, ref, provide, watch, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from './stores/auth'
import { useCharacterStore } from './stores/character'
import { useUiStore } from './stores/ui'
import { connectSocket, getSocket } from './services/socket'
import { getCharacterInfo, getQuests, getHeavenBossCurrent, getDaoYiStatus, getTreasureCurrent, getFarmInfo, getAlchemyInfo, getShopStatus, getUnviewedTitleCount, getAchievements, getDailyCheckinStatus, getMySect } from './services/gameApi'
import { FARM_HERBS, ALCHEMY_REFINE_TIMES } from './utils/constants'
import { useNotificationStore } from './stores/notification'
import { isNavLocked, lockNav, unlockNav } from './router'
import './styles/nameEffects.css'
import { useMonthlyCardStore } from './stores/monthlyCard'
import NavBar from './components/NavBar.vue'
import RightPanel from './components/RightPanel.vue'
import ChatWindow from './components/ChatWindow.vue'
import Toast from './components/Toast.vue'
const router = useRouter()
const auth = useAuthStore()
const characterStore = useCharacterStore()
const ui = useUiStore()
const initializing = ref(true)

const isGmAdminRoute = computed(() =>
  ['/gm-admin'].includes(router.currentRoute.value.path)
)

// Force-logout modal state
const showForceLogout = ref(false)

function onForceLogout() {
  showForceLogout.value = true
}

function confirmForceLogout() {
  showForceLogout.value = false
  auth.logout()
  router.push('/login')
}

// Periodic quest red-dot check
let questCheckTimer: ReturnType<typeof setInterval> | null = null

async function checkQuestNotifications() {
  try {
    const res = await getQuests()
    const d = res.data
    let completed = 0
    for (const list of [d.mainQuests || [], d.dailyQuests || [], d.weeklyQuests || []]) {
      completed += list.filter((q: any) => q.status === 'completed').length
    }
    const notif = useNotificationStore()
    notif.setCount('quest', completed)
  } catch {
    // background check, silent
  }
}

// Periodic map red-dot check (仙界首领 + 道奕擂台)
let mapCheckTimer: ReturnType<typeof setInterval> | null = null

async function checkMapNotifications() {
  let hasNotif = false
  // 仙界首领：boss 存活时可挑战
  try {
    const bossRes = await getHeavenBossCurrent()
    if (bossRes.data && !bossRes.data.defeated) {
      hasNotif = true
    }
  } catch { /* silent */ }

  // 道奕擂台：非冷却且（空置可占领 或 被他人占领可挑战）
  if (!hasNotif) {
    try {
      const daoyiRes = await getDaoYiStatus()
      if (daoyiRes.data && !daoyiRes.data.isCooldown) {
        if (!daoyiRes.data.isOccupied) {
          hasNotif = true
        } else if (!daoyiRes.data.isHolder && !daoyiRes.data.battleInProgress) {
          hasNotif = true
        }
      }
    } catch { /* silent */ }
  }

  useNotificationStore().setCount('map', hasNotif ? 1 : 0)
}

// Treasure red-dot: set when new round differs from last seen
const TREASURE_SEEN_KEY = 'treasure_seen_id'

async function checkTreasureNotifications() {
  if (router.currentRoute.value.path === '/treasure') return
  try {
    const res = await getTreasureCurrent()
    if (res.data && res.data.id) {
      const seenId = localStorage.getItem(TREASURE_SEEN_KEY)
      if (seenId && seenId !== res.data.id) {
        useNotificationStore().setCount('treasure', 1)
      }
    }
  } catch { /* silent */ }
}

// Periodic farm red-dot check (mature herbs)
const herbGrowthMap = new Map(FARM_HERBS.map(h => [h.id, h.growthTime]))
let farmCheckTimer: ReturnType<typeof setInterval> | null = null

async function checkFarmNotifications() {
  if (router.currentRoute.value.path === '/farm') return
  try {
    const res = await getFarmInfo()
    const plots: any[] = res.data?.plots || []
    const hasMature = plots.some((p: any) => {
      if (!p.herbId || !p.plantedAt) return false
      const growthTime = herbGrowthMap.get(p.herbId)
      if (!growthTime) return false
      return (Date.now() - new Date(p.plantedAt).getTime()) / 1000 >= growthTime
    })
    useNotificationStore().setCount('farm', hasMature ? 1 : 0)
  } catch { /* silent */ }
}

// Periodic alchemy red-dot check (completed furnaces)
const herbRarityMap = new Map(FARM_HERBS.map(h => [h.name, h.rarity]))
let alchemyCheckTimer: ReturnType<typeof setInterval> | null = null

async function checkAlchemyNotifications() {
  if (router.currentRoute.value.path === '/alchemy') return
  try {
    const res = await getAlchemyInfo()
    const furnaces: any[] = res.data?.furnaces || []
    const hasDone = furnaces.some((f: any) => {
      if (!f.pillName || !f.startedAt || !f.herbName) return false
      const rarity = herbRarityMap.get(f.herbName)
      if (rarity === undefined) return false
      const refineTime = ALCHEMY_REFINE_TIMES[rarity]
      return (Date.now() - new Date(f.startedAt).getTime()) / 1000 >= refineTime
    })
    useNotificationStore().setCount('alchemy', hasDone ? 1 : 0)
  } catch { /* silent */ }
}

// Periodic title red-dot check (unviewed titles)
let titleCheckTimer: ReturnType<typeof setInterval> | null = null

async function checkTitleNotifications() {
  if (router.currentRoute.value.path === '/titles') return
  try {
    const res = await getUnviewedTitleCount()
    const count = res.data?.count || 0
    useNotificationStore().setCount('title', count)
  } catch { /* silent */ }
}

// Periodic achievement red-dot check (unclaimed achievements)
let achievementCheckTimer: ReturnType<typeof setInterval> | null = null

async function checkAchievementNotifications() {
  if (router.currentRoute.value.path === '/achievements') return
  try {
    const res = await getAchievements()
    const list: any[] = res.data?.achievements || []
    const unclaimed = list.filter(a => a.completed && !a.claimed).length
    useNotificationStore().setCount('achievement', unclaimed)
  } catch { /* silent */ }
}

// Periodic checkin red-dot check (can sign today)
let checkinCheckTimer: ReturnType<typeof setInterval> | null = null

async function checkCheckinNotifications() {
  if (router.currentRoute.value.path === '/checkin') return
  try {
    const res = await getDailyCheckinStatus()
    const records: any[] = res.data?.records || []
    // 东八区今天日期
    const todayNum = new Date(Date.now() + 8 * 60 * 60 * 1000).getUTCDate()
    const todayRecord = records.find((r: any) => r.day === todayNum)
    const canSign = !todayRecord?.rewarded
    useNotificationStore().setCount('checkin', canSign ? 1 : 0)
  } catch { /* silent */ }
}

// Periodic shop red-dot check (free draws: skillFreeAvailable / pillFreeAvailable)
let shopCheckTimer: ReturnType<typeof setInterval> | null = null

async function checkShopNotifications() {
  if (router.currentRoute.value.path === '/shop') return
  try {
    const res = await getShopStatus()
    const d = res.data || {}
    const hasFree = d.skillFreeAvailable || d.pillFreeAvailable
    useNotificationStore().setCount('shop', hasFree ? 1 : 0)
  } catch { /* silent */ }
}

// Periodic sect red-dot check (pending applications for leader/elder)
let sectCheckTimer: ReturnType<typeof setInterval> | null = null

async function checkSectNotifications() {
  if (router.currentRoute.value.path.startsWith('/sect')) {
    useNotificationStore().setCount('sect', 0)
    return
  }
  try {
    const res = await getMySect()
    if (res.data?.inSect) {
      const count = res.data.pendingCount || 0
      useNotificationStore().setCount('sect', count)
    }
  } catch { /* silent */ }
}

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

async function initSession() {
  if (!auth.isLoggedIn || !auth.token) return
  try {
    connectSocket(auth.token)
  } catch (e) {
    console.warn('[App] Socket 连接失败:', e)
  }

  // Listen for online player count updates
  getSocket()?.on('online:count', (count: number) => {
    ui.onlinePlayerCount = count
  })

  const notif = useNotificationStore()
  try {
    notif.initSocketListener()
  } catch (e) {
    console.warn('[App] 通知监听初始化失败:', e)
  }

  // Treasure round refresh red dot
  getSocket()?.on('treasure:roundEnded', () => {
    if (router.currentRoute.value.path !== '/treasure') {
      notif.setCount('treasure', 1)
    }
  })

  try {
    const res: any = await getCharacterInfo()
    if (res.data && res.data.name) {
      auth.setHasCharacter(true, res.data.name)
      characterStore.character = res.data
      characterStore.startHpPolling()
      // Sync monthly card status from character data
      const mc = useMonthlyCardStore()
      if (res.data.cardType && res.data.cardType !== 'none' && (res.data.cardRemainingDays || 0) > 0) {
        mc.syncFromServer({
          cardType: res.data.cardType,
          isActive: true,
          remainingDays: res.data.cardRemainingDays,
          expiresAt: res.data.cardExpiresAt,
        })
      } else {
        mc.deactivate()
      }

      // Initial quest red-dot check
      checkQuestNotifications()
      questCheckTimer = setInterval(checkQuestNotifications, 30000)
      // Initial map red-dot check (仙界首领 + 道奕擂台)
      checkMapNotifications()
      mapCheckTimer = setInterval(checkMapNotifications, 30000)
      // Initial treasure red-dot check (new round vs last seen)
      checkTreasureNotifications()
      // Initial farm red-dot check (mature herbs)
      checkFarmNotifications()
      farmCheckTimer = setInterval(checkFarmNotifications, 30000)
      // Initial alchemy red-dot check (completed furnaces)
      checkAlchemyNotifications()
      alchemyCheckTimer = setInterval(checkAlchemyNotifications, 30000)
      // Initial shop red-dot check (free draws)
      checkShopNotifications()
      shopCheckTimer = setInterval(checkShopNotifications, 30000)
      // Initial title red-dot check (unviewed titles)
      checkTitleNotifications()
      titleCheckTimer = setInterval(checkTitleNotifications, 30000)
      // Initial achievement red-dot check (unclaimed achievements)
      checkAchievementNotifications()
      achievementCheckTimer = setInterval(checkAchievementNotifications, 30000)
      // Initial checkin red-dot check
      checkCheckinNotifications()
      checkinCheckTimer = setInterval(checkCheckinNotifications, 30000)
      // Initial sect red-dot check
      checkSectNotifications()
      sectCheckTimer = setInterval(checkSectNotifications, 30000)
    }
  } catch (error: any) {
    // 角色不存在时静默处理（服务端返回 400），不清除已有状态
    if (error?.response?.status === 400 || error?.response?.status === 404) {
      if (!auth.hasCharacter) {
        auth.setHasCharacter(false)
      }
    }
  }

  if (!auth.hasCharacter && router.currentRoute.value.path !== '/create-character' && !isGmAdminRoute.value) {
    router.replace('/create-character')
  } else if (auth.hasCharacter && router.currentRoute.value.path === '/create-character') {
    router.replace('/')
  }
}

let sessionInitialized = false

onMounted(async () => {
  // Listen for force-logout events from socket service
  window.addEventListener('force-logout', onForceLogout)

  try {
    if (auth.isLoggedIn && auth.token) {
      await initSession()
      sessionInitialized = true
    }
  } catch (e) {
    console.error('[App] 初始化异常:', e)
  } finally {
    initializing.value = false
  }
})

// When user logs in on a new device (App.vue already mounted),
// immediately connect socket and fetch character info
watch(() => auth.isLoggedIn, async (loggedIn) => {
  if (loggedIn && !sessionInitialized) {
    sessionInitialized = true
    initializing.value = true
    try {
      await initSession()
    } catch (e) {
      console.error('[App] 登录后初始化异常:', e)
    } finally {
      initializing.value = false
    }
  }
})

// Skill-tree red dot: show when unspent skill points exist (hide on skill tree page)
watch(() => characterStore.character?.skillPoints, (val) => {
  if (router.currentRoute.value.path === '/skill-tree') return
  const notif = useNotificationStore()
  notif.setCount('skill-tree', val && val > 0 ? 1 : 0)
})

onUnmounted(() => {
  window.removeEventListener('force-logout', onForceLogout)
  if (questCheckTimer) clearInterval(questCheckTimer)
  if (mapCheckTimer) clearInterval(mapCheckTimer)
  if (farmCheckTimer) clearInterval(farmCheckTimer)
  if (alchemyCheckTimer) clearInterval(alchemyCheckTimer)
  if (shopCheckTimer) clearInterval(shopCheckTimer)
  if (titleCheckTimer) clearInterval(titleCheckTimer)
  if (achievementCheckTimer) clearInterval(achievementCheckTimer)
  if (checkinCheckTimer) clearInterval(checkinCheckTimer)
  if (sectCheckTimer) clearInterval(sectCheckTimer)
})
</script>

<template>
  <div v-if="initializing && auth.isLoggedIn" class="h-screen flex items-center justify-center bg-depth-900">
    <div class="text-gold-400 text-xl animate-breathe tracking-[0.3em]">道</div>
  </div>

  <div v-else class="h-screen flex flex-col bg-depth-900">
    <Toast />
    <!-- Force-logout modal -->
    <Teleport to="body">
      <div v-if="showForceLogout" class="fixed inset-0 z-[70] flex items-center justify-center p-4"
           style="background: rgba(0,0,0,0.65)"
           @click.self="confirmForceLogout">
        <div class="w-full max-w-sm animate-fade-in rounded-lg border border-white/[0.08] overflow-hidden"
             style="background: #0f0f1a"
             @click.stop>
          <div class="h-px" style="background: linear-gradient(90deg, transparent, rgba(212,165,116,0.3), transparent)"></div>
          <div class="p-6 text-center">
            <div class="mb-3">
              <span class="inline-block w-12 h-12 rounded-full flex items-center justify-center text-xl"
                    style="background: rgba(212,165,116,0.1); color: #d4a574; border: 1px solid rgba(212,165,116,0.2)">
                ⚠
              </span>
            </div>
            <h3 class="text-lg font-bold mb-3 font-ink" style="color: #d4a574">账号下线通知</h3>
            <p class="text-sm leading-relaxed mb-6" style="color: #9ca3af">
              您的账号已在其他设备登录，<br>请重新登录
            </p>
            <button class="w-full max-w-[200px] mx-auto px-5 py-2 rounded text-sm font-bold transition-all"
                    style="background: linear-gradient(135deg, rgba(110,231,183,0.15), rgba(110,231,183,0.05)); color: #6ee7b7; border: 1px solid rgba(110,231,183,0.25);"
                    @click="confirmForceLogout">
              确定
            </button>
          </div>
        </div>
      </div>
    </Teleport>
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

    <template v-else-if="isGmAdminRoute">
      <router-view />
    </template>

    <template v-else-if="auth.isLoggedIn && auth.hasCharacter && !isGmAdminRoute">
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
