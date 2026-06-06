import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

// Navigation lock to prevent rapid clicks from breaking page transitions
let _navLocked = false
let _navLockTimer: ReturnType<typeof setTimeout> | null = null
let _navLockSafetyTimer: ReturnType<typeof setTimeout> | null = null

export function isNavLocked() {
  return _navLocked
}

export function lockNav(duration = 500) {
  _navLocked = true
  if (_navLockTimer) clearTimeout(_navLockTimer)
  if (_navLockSafetyTimer) clearTimeout(_navLockSafetyTimer)
  _navLockTimer = setTimeout(() => { _navLocked = false }, duration)
  // Safety: force unlock after 5s in case transition events never fire
  _navLockSafetyTimer = setTimeout(() => {
    if (_navLocked) {
      console.warn('[Router] 导航锁超时强制解锁')
      _navLocked = false
    }
    _navLockSafetyTimer = null
  }, 5000)
}

export function unlockNav() {
  _navLocked = false
  if (_navLockTimer) clearTimeout(_navLockTimer)
  if (_navLockSafetyTimer) clearTimeout(_navLockSafetyTimer)
  _navLockTimer = null
  _navLockSafetyTimer = null
}

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'Login',
      component: () => import('../views/LoginView.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/register',
      name: 'Register',
      component: () => import('../views/RegisterView.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/forgot-password',
      name: 'ForgotPassword',
      component: () => import('../views/ForgotPasswordView.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/create-character',
      name: 'CreateCharacter',
      component: () => import('../views/CreateCharacterView.vue'),
      meta: { requiresAuth: true, requiresCharacter: false },
    },
    {
      path: '/',
      name: 'Cave',
      component: () => import('../views/CaveView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/character',
      name: 'Character',
      component: () => import('../views/CharacterView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/bag',
      name: 'Bag',
      component: () => import('../views/BagView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/map',
      name: 'Map',
      component: () => import('../views/MapView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/tower',
      name: 'Tower',
      component: () => import('../views/TowerView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/sect',
      name: 'SectHome',
      component: () => import('../views/SectHomeView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/sect/manage',
      name: 'SectManage',
      component: () => import('../views/SectManageView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/sect/workshop',
      name: 'SectWorkshop',
      component: () => import('../views/SectWorkshopView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
{
      path: '/treasure',
      name: 'Treasure',
      component: () => import('../views/TreasureView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/arena',
      name: 'Arena',
      component: () => import('../views/ArenaView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/shop',
      name: 'Shop',
      component: () => import('../views/ShopView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/skills',
      name: 'Skills',
      component: () => import('../views/SkillsView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/mail',
      name: 'Mail',
      component: () => import('../views/MailView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/leaderboard',
      name: 'Leaderboard',
      component: () => import('../views/LeaderboardView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/titles',
      name: 'Titles',
      component: () => import('../views/TitlesView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/achievements',
      name: 'Achievements',
      component: () => import('../views/AchievementView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/quest',
      name: 'Quest',
      component: () => import('../views/QuestView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/market',
      name: 'Market',
      component: () => import('../views/MarketView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/team-battle/:teamId',
      name: 'TeamBattle',
      component: () => import('../views/TeamBattleView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/heaven-boss-battle',
      name: 'HeavenBossBattle',
      component: () => import('../views/HeavenBossBattleView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/monthly-card',
      name: 'MonthlyCard',
      component: () => import('../views/MonthlyCardView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/farm',
      name: 'Farm',
      component: () => import('../views/FarmView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/alchemy',
      name: 'Alchemy',
      component: () => import('../views/AlchemyView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    {
      path: '/skill-tree',
      name: 'SkillTree',
      component: () => import('../views/SkillTreeView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true },
    },
    // ═══ 别名/重定向 ═══
    { path: '/ranking', redirect: '/leaderboard' },
    { path: '/meridian', redirect: '/skill-tree' },
    { path: '/vault', redirect: '/shop' },
    { path: '/title', redirect: '/titles' },
    { path: '/achievement', redirect: '/achievements' },
    { path: '/checkin', redirect: '/' },
    { path: '/redeem', redirect: '/' },
    { path: '/inventory', redirect: '/bag' },
    // ═══ 管理后台 ═══
    {
      path: '/admin',
      name: 'Admin',
      component: () => import('../views/AdminView.vue'),
      meta: { requiresAuth: true, requiresCharacter: true, requiresAdmin: true },
    },
    {
      path: '/gm-admin',
      name: 'GmAdmin',
      component: () => import('../views/GmAdminView.vue'),
      meta: { requiresAuth: true, requiresAdmin: true },
    },
    {
      // Catch-all 404
      path: '/:pathMatch(.*)*',
      name: 'NotFound',
      component: () => import('../views/NotFoundView.vue'),
    },
  ],
})

router.beforeEach((to, from, next) => {
  const auth = useAuthStore()

  // Block navigation during active page transition (rapid-click prevention)
  if (isNavLocked() && to.path !== from.path) {
    return next(false)
  }

  if (to.meta.requiresAuth !== false && !auth.isLoggedIn) {
    return next('/login')
  }

  if (auth.isLoggedIn && (to.path === '/login' || to.path === '/register' || to.path === '/forgot-password')) {
    return next('/')
  }

  if (auth.isLoggedIn && to.path === '/create-character' && auth.hasCharacter) {
    return next('/')
  }

  if (auth.isLoggedIn && to.meta.requiresCharacter && !auth.hasCharacter && to.path !== '/create-character') {
    return next('/create-character')
  }

  if (to.meta.requiresAdmin && auth.role !== 'admin') {
    return next('/')
  }

  next()
})

// Handle route loading errors (chunk load failures, etc.)
router.onError((error) => {
  const msg = String(error?.message || error || '')
  console.error('[Router Error]', msg)
  if (msg.includes('Loading chunk') || msg.includes('dynamically imported') || msg.includes('import(')) {
    // Chunk failed to load — likely a deployment with changed asset hashes
    console.warn('[Router] Chunk load failure, attempting reload...')
    setTimeout(() => { window.location.reload() }, 1000)
  }
})

export default router
