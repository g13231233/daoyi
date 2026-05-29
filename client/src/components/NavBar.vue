<script setup lang="ts">
import { ref, watch, inject, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { disconnectSocket } from '../services/socket'
import { NAV_ITEMS, NAV_NOTIFICATION_MAP } from '../utils/constants'
import { useNotificationStore } from '../stores/notification'
import RedeemCodeModal from './RedeemCodeModal.vue'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const notif = useNotificationStore()

// 导航防抖：防止频繁点击导航导致路由跳转重复/过渡卡死
// 同时监听全局页面过渡状态，过渡中禁止跳转
const showMore = ref(false)
const showRedeem = ref(false)
const pageTransitioning = inject('pageTransitioning', ref(false))
const navigating = ref(false)
let navigateTimer: ReturnType<typeof setTimeout> | null = null

watch(() => route.path, () => {
  navigating.value = false
})

function navigate(path: string) {
  if (navigating.value) return
  if (pageTransitioning.value) return
  if (route.path === path) return
  navigating.value = true
  showMore.value = false
  if (navigateTimer) clearTimeout(navigateTimer)
  router.push(path).catch(() => {
    // Push failed (e.g. nav lock was active), reset immediately
    navigating.value = false
  })
  // Fallback: reset after 500ms even if route doesn't change (transition protection)
  navigateTimer = setTimeout(() => {
    navigating.value = false
  }, 500)
}

const MAIN_ITEM_IDS = ['cave', 'map', 'character', 'bag']
const mainItems = computed(() => NAV_ITEMS.filter(i => MAIN_ITEM_IDS.includes(i.id)))
const moreItems = computed(() => NAV_ITEMS.filter(i => !MAIN_ITEM_IDS.includes(i.id)))
const sidebarItems = computed(() => NAV_ITEMS.filter(i => i.id !== 'character'))

function isActive(path: string): boolean {
  if (path === '/') return route.path === '/'
  return route.path.startsWith(path)
}

function handleLogout() {
  disconnectSocket()
  auth.logout()
  router.replace('/login')
}

const navIcons: Record<string, string> = {
  cave: 'M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3z',
  character: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  bag: 'M20 6h-4V4c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zM10 4h4v2h-4V4zm10 16H4V8h16v12z',
  map: 'M20.5 3l-.16.03L15 5.1 9 3 3.36 4.9c-.21.07-.36.25-.36.48V20.5c0 .28.22.5.5.5l.16-.03L9 18.9l6 2.1 5.64-1.9c.21-.07.36-.25.36-.48V3.5c0-.28-.22-.5-.5-.5zM15 19l-6-2.11V5l6 2.11V19z',
  treasure: 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
  arena: 'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 3c1.93 0 3.5 1.57 3.5 3.5S13.93 13 12 13s-3.5-1.57-3.5-3.5S10.07 6 12 6zm7 13H5v-.23c0-.62.28-1.2.76-1.58C7.47 15.82 9.64 15 12 15s4.53.82 6.24 2.19c.48.38.76.97.76 1.58V19z',
  shop: 'M21 11V7a2 2 0 0 0-2-2h-4a2 2 0 0 0-2-2H9a2 2 0 0 0-2 2H3a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h.18a2.99 2.99 0 0 0 2.79 2H5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2h2a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2h.03a2.99 2.99 0 0 0 2.79-2H21a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1zM7 11v2H3v-4h4v2zm4 2V9h2v4h-2zm6-2v2h-2.03a2.99 2.99 0 0 0-2.79-2H17z',
  mail: 'M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z',
  leaderboard: 'M3 14l4-4 4 4 4-4 4 4V5H3v9zm0 2v3h18v-3H3zM2 4h20v13H2V4zm1 14h18v2H3v-2z',
  market: 'M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm-1 14H5c-.55 0-1-.45-1-1V7c0-.55.45-1 1-1h14c.55 0 1 .45 1 1v10c0 .55-.45 1-1 1zM7 10h10v2H7v-2zm0 4h6v2H7v-2z',
  tower: 'M12 2L6 8h2v3H6v2h2v4H6v2h12v-2h-2v-4h2v-2h-2V8h2L12 2zM10 8h4v3h-4V8zm0 5h4v4h-4v-4z',
  adventure: 'M12 3c-1.5 0-3 .5-4 1.5C6.5 3 5 2.5 3 3v14c2-.5 3.5 0 5 1.5 1.5-1.5 3-2 5-2s3.5.5 5 2c1.5-1.5 3-2 5-1.5V3c-2-.5-3.5 0-5 1.5C15 3.5 13.5 3 12 3zM12 3v14',
  sect: 'M3 3h7v7H3V3zm11 0h7v7h-7V3zM3 14h7v7H3v-7zm11 0h7v7h-7v-7z',
  title: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
}
</script>

<template>
  <!-- ===== DESKTOP SIDEBAR (lg+) ===== -->
  <nav class="hidden lg:flex w-60 bg-depth-800/80 border-r border-white/[0.04] flex-col shrink-0 relative">
    <!-- Logo -->
    <div class="h-24 flex items-center justify-center border-b border-white/[0.04] relative">
      <div class="absolute inset-0 bg-gradient-to-b from-gold-400/[0.02] to-transparent pointer-events-none"></div>
      <img src="/img/logo.png" alt="道奕" class="h-24 object-contain" />
    </div>

    <div class="ink-divider mx-3 my-1"></div>

    <!-- Nav items -->
    <div class="flex-1 overflow-y-auto min-h-0 space-y-0.5 px-3 py-3">
      <div
        v-for="item in sidebarItems"
        :key="item.id"
        class="nav-item"
        :class="{ active: isActive(item.path) }"
        @click="navigate(item.path)"
      >
        <div class="relative">
          <svg class="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" fill="currentColor">
            <path :d="navIcons[item.id]" />
          </svg>
          <span v-if="notif.getCount(NAV_NOTIFICATION_MAP[item.id] || '') > 0"
                class="absolute -top-1 -right-1 w-2 h-2 rounded-full"
                style="background:#dc4c3c;box-shadow:0 0 4px rgba(220,76,60,0.6)"></span>
        </div>
        <span class="text-sm font-medium">{{ item.label }}</span>
      </div>
    </div>

    <!-- Redeem code & Logout -->
    <div class="border-t border-white/[0.04] px-3 py-3 space-y-0.5">
      <div
        class="nav-item text-jade-400/60 hover:text-jade-400"
        @click="showRedeem = true"
      >
        <svg class="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="11" width="18" height="11" rx="2"/>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
        </svg>
        <span class="text-sm">兑换码</span>
      </div>
      <div
        v-if="auth.isAdmin"
        class="nav-item text-gold-400/60 hover:text-gold-400"
        @click="navigate('/admin')"
      >
        <svg class="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        </svg>
        <span class="text-sm">管理后台</span>
      </div>
      <div
        class="nav-item text-crimson-400/60 hover:text-crimson-400"
        @click="handleLogout()"
      >
        <svg class="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
        <span class="text-sm">退出</span>
      </div>
    </div>
  </nav>

  <!-- ===== MOBILE BOTTOM TAB BAR (< lg) ===== -->
  <nav class="lg:hidden fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around px-0.5"
       style="height: calc(3.5rem + env(safe-area-inset-bottom, 0px)); padding-bottom: env(safe-area-inset-bottom, 0px); background: rgba(10,10,15,0.96); border-top: 1px solid rgba(255,255,255,0.06); backdrop-filter: blur(16px);">
    <div
      v-for="item in mainItems"
      :key="item.id"
      class="flex flex-col items-center justify-center gap-0.5 py-1 px-0.5 rounded-lg transition-all duration-200 cursor-pointer min-w-0 flex-1"
      :class="isActive(item.path) ? 'text-gold-400' : 'text-depth-400 hover:text-depth-200'"
      @click="navigate(item.path)"
    >
      <div class="relative">
        <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
          <path :d="navIcons[item.id]" />
        </svg>
        <span v-if="item.id === 'mail' && notif.getCount('mail') > 0"
              class="absolute -top-1.5 -right-2 min-w-[14px] h-[14px] flex items-center justify-center text-[8px] font-bold rounded-full px-0.5"
              style="background:#dc4c3c;color:#fff;box-shadow:0 0 4px rgba(220,76,60,0.6)">
          {{ notif.getCount('mail') > 99 ? '99+' : notif.getCount('mail') }}
        </span>
        <span v-else-if="notif.getCount(NAV_NOTIFICATION_MAP[item.id] || '') > 0"
              class="absolute -top-1 -right-1 w-[7px] h-[7px] rounded-full"
              style="background:#dc4c3c;box-shadow:0 0 4px rgba(220,76,60,0.6)"></span>
      </div>
      <span class="text-[9px] font-medium leading-none truncate max-w-full">{{ item.label }}</span>
      <span v-if="isActive(item.path)" class="w-1 h-1 rounded-full bg-gold-400 mt-0.5"></span>
    </div>

    <!-- 更多 button -->
    <div
      class="flex flex-col items-center justify-center gap-0.5 py-1 px-0.5 rounded-lg transition-all duration-200 cursor-pointer min-w-0 flex-1"
      :class="showMore ? 'text-gold-400' : 'text-depth-400 hover:text-depth-200'"
      @click="showMore = !showMore"
    >
      <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="5" r="1.5" fill="currentColor" stroke="none"/>
        <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>
        <circle cx="12" cy="19" r="1.5" fill="currentColor" stroke="none"/>
      </svg>
      <span class="text-[9px] font-medium leading-none">更多</span>
    </div>
  </nav>

  <!-- ===== MOBILE DRAWER ===== -->
  <Teleport to="body">
    <div v-if="showMore" class="lg:hidden fixed inset-0 z-[60] flex flex-col justify-end"
         @click.self="showMore = false">
      <!-- Backdrop -->
      <div class="absolute inset-0" style="background: rgba(5,5,8,0.7);" @click="showMore = false"></div>
      <!-- Drawer panel -->
      <div class="relative w-full animate-fade-in rounded-t-xl border-t border-white/[0.08]"
           style="background: linear-gradient(180deg, rgba(17,17,24,0.98) 0%, rgba(10,10,15,0.99) 100%); padding-bottom: calc(3.5rem + env(safe-area-inset-bottom, 0px));">
        <!-- Handle bar -->
        <div class="flex items-center justify-between px-5 pt-4 pb-2">
          <span class="text-xs text-depth-400 tracking-wider font-medium">全部功能</span>
          <button class="w-6 h-6 flex items-center justify-center text-depth-400 hover:text-depth-200 rounded hover:bg-white/[0.05] transition-colors"
                  @click="showMore = false">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div class="h-px bg-white/[0.04] mx-5 mb-3"></div>
        <!-- Grid of more items -->
        <div class="grid grid-cols-4 gap-1 px-3 pb-4">
          <div
            v-for="item in moreItems"
            :key="item.id"
            class="flex flex-col items-center gap-1.5 py-3 px-1 rounded-lg transition-all duration-200 cursor-pointer"
            :class="isActive(item.path) ? 'text-gold-400 bg-gold-400/06' : 'text-depth-400 hover:text-depth-200 hover:bg-white/[0.03]'"
            @click="navigate(item.path)"
          >
            <div class="relative">
              <svg class="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                <path :d="navIcons[item.id]" />
              </svg>
              <span v-if="notif.getCount(NAV_NOTIFICATION_MAP[item.id] || '') > 0"
                    class="absolute -top-1 -right-1 w-2 h-2 rounded-full"
                    style="background:#dc4c3c;box-shadow:0 0 4px rgba(220,76,60,0.6)"></span>
            </div>
            <span class="text-[10px] font-medium leading-tight text-center">{{ item.label }}</span>
          </div>
          <!-- Redeem code in drawer -->
          <div
            class="flex flex-col items-center gap-1.5 py-3 px-1 rounded-lg transition-all duration-200 cursor-pointer text-depth-400 hover:text-jade-300 hover:bg-white/[0.03]"
            @click="showRedeem = true; showMore = false"
          >
            <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2"/>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
            </svg>
            <span class="text-[10px] font-medium leading-tight text-center">兑换码</span>
          </div>
          <!-- Admin in drawer -->
          <div
            v-if="auth.isAdmin"
            class="flex flex-col items-center gap-1.5 py-3 px-1 rounded-lg transition-all duration-200 cursor-pointer text-depth-400 hover:text-gold-300 hover:bg-white/[0.03]"
            @click="navigate('/admin'); showMore = false"
          >
            <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
            <span class="text-[10px] font-medium leading-tight text-center">管理后台</span>
          </div>
        </div>
        <!-- Logout in drawer -->
        <div class="mx-5 pb-4">
          <div class="h-px bg-white/[0.04] mb-3"></div>
          <div
            class="flex items-center justify-center gap-2 py-2.5 rounded-lg transition-all duration-200 cursor-pointer text-crimson-400/60 hover:text-crimson-400 hover:bg-white/[0.03]"
            @click="handleLogout"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            <span class="text-sm">退出修仙</span>
          </div>
        </div>
      </div>
    </div>
  </Teleport>

  <RedeemCodeModal :visible="showRedeem" @close="showRedeem = false" />
</template>
