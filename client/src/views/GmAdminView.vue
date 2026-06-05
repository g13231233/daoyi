<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import {
  adminSearchPlayer, adminGetPlayerDetail, adminBanPlayer, adminUnbanPlayer,
  adminGetDeliverableItems, adminSendItems,
  adminGetAllPrices, adminSetItemPrice,
  adminListOrders, adminGetSalesStats,
  generateRedemptionCode, listRedemptionCodes, getRedemptionItems,
  adminResetPassword,
} from '../services/gameApi'

const router = useRouter()
const auth = useAuthStore()

// ═══════════════════════════════════════════════════
// Sidebar 导航
// ═══════════════════════════════════════════════════
const activeTab = ref('dashboard')

const NAV_ITEMS = [
  { id: 'dashboard', label: '控制台', icon: 'dashboard' },
  { id: 'players', label: '玩家管理', icon: 'people' },
  { id: 'send', label: '发放物品', icon: 'send' },
  { id: 'pricing', label: '物品定价', icon: 'pricing' },
  { id: 'redeem', label: '兑换码', icon: 'redeem' },
  { id: 'orders', label: '订单记录', icon: 'orders' },
]

const CATEGORY_LABELS: Record<string, string> = {
  material: '基础材料', currency: '货币/体力', pill: '丹药',
  skill: '功法', item: '道具', herb: '灵田草药',
  farm: '灵田', enchant: '附魔材料',
  card: '月卡', furnace: '炼丹炉',
}

function goBackToGame() {
  router.push('/')
}

function logout() {
  auth.logout()
  router.push('/login')
}

// ═══════════════════════════════════════════════════
// Toast 通知
// ═══════════════════════════════════════════════════
const toasts = ref<{ id: number; message: string; type: 'success' | 'error' | 'info' }[]>([])
let toastId = 0

function showToast(message: string, type: 'success' | 'error' | 'info' = 'info') {
  const id = ++toastId
  toasts.value.push({ id, message, type })
  setTimeout(() => {
    const idx = toasts.value.findIndex(t => t.id === id)
    if (idx !== -1) toasts.value.splice(idx, 1)
  }, 3000)
}

// ═══════════════════════════════════════════════════
// 控制台 - Dashboard
// ═══════════════════════════════════════════════════
const stats = ref<any>({
  totalRevenue: 0, totalOrders: 0,
  topItems: [], dailyStats: [], recentOrders: [],
})
const loadingStats = ref(false)

async function fetchStats(fromDate?: string, toDate?: string) {
  loadingStats.value = true
  try {
    const res: any = await adminGetSalesStats(fromDate, toDate)
    stats.value = res.data || stats.value
  } catch { /* silent */ }
  finally { loadingStats.value = false }
}

// ═══════════════════════════════════════════════════
// 玩家管理 - Players
// ═══════════════════════════════════════════════════
const playerSearchQ = ref('')
const playerResults = ref<any[]>([])
const playerDetail = ref<any>(null)
const playerSearching = ref(false)

async function searchPlayersManage() {
  if (!playerSearchQ.value.trim()) return
  playerSearching.value = true
  playerDetail.value = null
  try {
    const res: any = await adminSearchPlayer(playerSearchQ.value.trim())
    playerResults.value = res.data || []
  } catch { /* silent */ }
  finally { playerSearching.value = false }
}

async function showPlayerDetail(charId: string) {
  try {
    const res: any = await adminGetPlayerDetail(charId)
    playerDetail.value = res.data
  } catch (err: any) {
    showToast(err?.message || '获取详情失败', 'error')
  }
}

const banReason = ref('')
const showBanDialog = ref(false)
const banTarget = ref<any>(null)

const showResetPwdDialog = ref(false)
const resetPwdTarget = ref<any>(null)
const resetPwdValue = ref('')
const resetPwdConfirm = ref('')
const resetPwdSubmitting = ref(false)

function openBanDialog(p: any) {
  banTarget.value = p
  banReason.value = ''
  showBanDialog.value = true
}

async function confirmBan() {
  if (!banTarget.value) return
  try {
    await adminBanPlayer(banTarget.value.characterId, banReason.value || '违规操作')
    showToast('封禁成功', 'success')
    showBanDialog.value = false
    playerDetail.value = null
    searchPlayersManage()
  } catch (err: any) {
    showToast(err?.message || '封禁失败', 'error')
  }
}

async function handleUnban(p: any) {
  try {
    await adminUnbanPlayer(p.characterId)
    showToast('解封成功', 'success')
    playerDetail.value = null
    searchPlayersManage()
  } catch (err: any) {
    showToast(err?.message || '解封失败', 'error')
  }
}

function openResetPwdDialog(p: any) {
  resetPwdTarget.value = p
  resetPwdValue.value = ''
  resetPwdConfirm.value = ''
  showResetPwdDialog.value = true
}

async function confirmResetPwd() {
  if (!resetPwdTarget.value) return
  if (resetPwdValue.value.length < 6 || resetPwdValue.value.length > 20) {
    showToast('密码需要6-20位', 'error')
    return
  }
  if (resetPwdValue.value !== resetPwdConfirm.value) {
    showToast('两次输入的密码不一致', 'error')
    return
  }
  resetPwdSubmitting.value = true
  try {
    await adminResetPassword(resetPwdTarget.value.characterId, resetPwdValue.value)
    showToast('密码重置成功', 'success')
    showResetPwdDialog.value = false
  } catch (err: any) {
    showToast(err?.message || '重置失败', 'error')
  } finally {
    resetPwdSubmitting.value = false
  }
}

// ═══════════════════════════════════════════════════
// 发放物品 - Send Items
// ═══════════════════════════════════════════════════
const searchQ = ref('')
const searchResults = ref<any[]>([])
const selectedCharacter = ref<any>(null)
const searching = ref(false)

const sendItemCategories = ref<Record<string, any[]>>({})
const sendItems = ref<{ type: string; name: string; quantity: number; quality: string }[]>([])
const sendNote = ref('')
const sending = ref(false)

async function searchPlayers() {
  if (!searchQ.value.trim()) return
  searching.value = true
  try {
    const res: any = await adminSearchPlayer(searchQ.value.trim())
    searchResults.value = res.data || []
  } catch { showToast('搜索失败', 'error') }
  finally { searching.value = false }
}

function selectPlayer(p: any) {
  selectedCharacter.value = p
  searchResults.value = []
  searchQ.value = p.characterName
}

function clearPlayer() {
  selectedCharacter.value = null
  searchQ.value = ''
  sendItems.value = []
}

async function loadSendItems() {
  try {
    const res: any = await adminGetDeliverableItems()
    sendItemCategories.value = res.data || {}
  } catch { /* silent */ }
}

const categoryKeys = computed(() => Object.keys(sendItemCategories.value))

function getItemLabel(cat: string): string {
  return CATEGORY_LABELS[cat] || cat
}

function addSendItem() {
  sendItems.value.push({ type: '', name: '', quantity: 1, quality: '' })
}

function removeSendItem(idx: number) {
  sendItems.value.splice(idx, 1)
}

function onSendTypeChange(item: any) {
  const items = sendItemCategories.value[item.type] || []
  if (items.length > 0) {
    item.name = items[0].name
    item.quantity = items[0].defaultQuantity || 1
    item.quality = items[0].qualities ? '' : (items[0].quality || '')
  } else {
    item.name = ''
    item.quantity = 1
  }
}

function onSendNameChange(item: any) {
  const items = sendItemCategories.value[item.type] || []
  const found = items.find((i: any) => i.name === item.name)
  if (found) {
    item.quantity = found.defaultQuantity || 1
    item.quality = found.qualities ? '' : (found.quality || '')
  }
}

async function handleSend() {
  if (!selectedCharacter.value || sendItems.value.length === 0) {
    showToast('请选择玩家并添加物品', 'error')
    return
  }
  for (const item of sendItems.value) {
    if (!item.type || !item.name) {
      showToast('请完善物品信息', 'error')
      return
    }
  }
  sending.value = true
  try {
    const payload = sendItems.value.map(item => ({
      type: item.type,
      name: item.name,
      quantity: item.quantity,
      ...(item.quality ? { quality: item.quality } : {}),
    }))
    const res: any = await adminSendItems(
      selectedCharacter.value.characterId,
      payload,
      sendNote.value || undefined,
    )
    showToast(`发放成功！总计 ¥${res.data?.totalPrice || 0}`, 'success')
    sendItems.value = []
    sendNote.value = ''
    addSendItem()
    fetchStats()
  } catch (err: any) {
    showToast(err?.message || '发放失败', 'error')
  }
  finally { sending.value = false }
}

function getItemPrice(cat: string, name: string, quality?: string): number {
  const items = sendItemCategories.value[cat] || []
  const found = items.find((i: any) => i.name === name)
  if (!found) return 0
  return (found as any).price || 0
}

const sendTotalPrice = computed(() => {
  let total = 0
  for (const item of sendItems.value) {
    const price = getItemPrice(item.type, item.name, item.quality)
    total += price * item.quantity
  }
  return total
})

// ═══════════════════════════════════════════════════
// 物品定价 - Pricing
// ═══════════════════════════════════════════════════
const allPrices = ref<any[]>([])
const pricingLoading = ref(false)
const editingPrice = ref<{ itemType: string; itemName: string; quality: string; price: number } | null>(null)

const pricesByType = computed(() => {
  const map: Record<string, any[]> = {}
  for (const p of allPrices.value) {
    if (!map[p.itemType]) map[p.itemType] = []
    map[p.itemType].push(p)
  }
  return map
})

async function fetchPrices() {
  pricingLoading.value = true
  try {
    const res: any = await adminGetDeliverableItems()
    const categories = res.data || {}
    const flat: any[] = []
    for (const [type, items] of Object.entries(categories)) {
      for (const item of items as any[]) {
        flat.push({
          itemType: type,
          itemName: item.name,
          quality: item.quality || '',
          price: item.price || 0,
        })
      }
    }
    allPrices.value = flat
  } catch { /* silent */ }
  finally { pricingLoading.value = false }
}

function startEdit(item: any) {
  editingPrice.value = { ...item }
}

function cancelEdit() {
  editingPrice.value = null
}

async function savePrice() {
  if (!editingPrice.value) return
  try {
    await adminSetItemPrice(
      editingPrice.value.itemType,
      editingPrice.value.itemName,
      editingPrice.value.price,
      editingPrice.value.quality,
    )
    showToast('价格已更新', 'success')
    editingPrice.value = null
    fetchPrices()
  } catch (err: any) {
    showToast(err?.message || '设置失败', 'error')
  }
}

// ═══════════════════════════════════════════════════
// 兑换码 - Redemption Codes
// ═══════════════════════════════════════════════════
const expiresAt = ref('')
const maxUses = ref(100)
const rewards = ref<{ type: string; name: string; quantity: number; quality: string }[]>([])
const submitting = ref(false)
const itemOptions = ref<Record<string, { name: string; defaultQuantity: number }[]>>({
  material: [], pill: [], skill: [], item: [],
})
const codes = ref<any[]>([])
const total = ref(0)
const page = ref(1)
const loadingList = ref(false)

const REWARD_TYPES = [
  { value: 'material', label: '材料' },
  { value: 'pill', label: '丹药' },
  { value: 'skill', label: '功法' },
  { value: 'item', label: '道具' },
]

const QUALITIES = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色']

function setDefaultExpiry() {
  const d = new Date()
  d.setDate(d.getDate() + 30)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  expiresAt.value = `${y}-${m}-${day}`
}

function addReward() {
  rewards.value.push({ type: 'material', name: '', quantity: 1000, quality: '' })
}

function removeReward(index: number) {
  rewards.value.splice(index, 1)
}

function getItemsForType(type: string) {
  return itemOptions.value[type] || []
}

function onTypeChange(reward: { type: string; name: string; quantity: number; quality: string }) {
  const items = getItemsForType(reward.type)
  if (items.length > 0) {
    reward.name = items[0].name
    reward.quantity = items[0].defaultQuantity
  } else {
    reward.name = ''
    reward.quantity = 1
  }
  reward.quality = ''
}

function onItemChange(reward: { type: string; name: string; quantity: number; quality: string }) {
  const items = getItemsForType(reward.type)
  const item = items.find(i => i.name === reward.name)
  if (item) reward.quantity = item.defaultQuantity
  reward.quality = ''
}

async function handleRedeemSubmit() {
  if (rewards.value.length === 0) {
    showToast('请添加至少一个奖励', 'error')
    return
  }
  for (const r of rewards.value) {
    if (!r.name) { showToast('请选择奖励物品', 'error'); return }
  }
  if (!expiresAt.value) { showToast('请设置过期时间', 'error'); return }

  submitting.value = true
  try {
    const payload: any = {
      rewards: rewards.value.map(r => ({
        type: r.type, name: r.name, quantity: r.quantity,
        ...(r.quality ? { quality: r.quality } : {}),
      })),
      maxUses: maxUses.value,
      expiresAt: expiresAt.value,
    }
    await generateRedemptionCode(payload)
    showToast('兑换码生成成功', 'success')
    rewards.value = []
    maxUses.value = 100
    setDefaultExpiry()
    addReward()
    fetchCodes()
  } catch (err: any) {
    showToast(err?.message || '生成失败', 'error')
  } finally {
    submitting.value = false
  }
}

async function fetchCodes() {
  loadingList.value = true
  try {
    const res: any = await listRedemptionCodes(page.value)
    codes.value = res.data?.items || []
    total.value = res.data?.total || 0
  } catch { /* silent */ }
  finally { loadingList.value = false }
}

function copyCode(c: string) {
  navigator.clipboard.writeText(c).then(() => showToast('已复制', 'success'))
}

function rewardsSummary(r: any[]): string {
  return r.map((x: any) => `${x.name}×${x.quantity}`).join('、')
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('zh-CN')
}

// ═══════════════════════════════════════════════════
// 订单记录 - Orders
// ═══════════════════════════════════════════════════
const orders = ref<any[]>([])
const ordersTotal = ref(0)
const ordersPage = ref(1)
const ordersFilter = ref({ characterName: '', dateFrom: '', dateTo: '' })
const ordersLoading = ref(false)

async function fetchOrders() {
  ordersLoading.value = true
  try {
    const params: any = { page: ordersPage.value, pageSize: 50 }
    if (ordersFilter.value.characterName) params.characterName = ordersFilter.value.characterName
    if (ordersFilter.value.dateFrom) params.dateFrom = ordersFilter.value.dateFrom
    if (ordersFilter.value.dateTo) params.dateTo = ordersFilter.value.dateTo
    const res: any = await adminListOrders(params)
    orders.value = res.data?.items || []
    ordersTotal.value = res.data?.total || 0
  } catch { /* silent */ }
  finally { ordersLoading.value = false }
}

// ═══════════════════════════════════════════════════
// Init
// ═══════════════════════════════════════════════════
onMounted(async () => {
  fetchStats()
  fetchPrices()
  loadSendItems()
  addSendItem()
  setDefaultExpiry()
  addReward()
  fetchCodes()
  fetchOrders()

  try {
    const res: any = await getRedemptionItems()
    itemOptions.value = res.data || { material: [], pill: [], skill: [], item: [] }
  } catch { /* silent */ }
})
</script>

<template>
  <div class="gm-admin">
    <!-- Toast Container -->
    <div class="toast-container">
      <div v-for="t in toasts" :key="t.id"
        class="toast animate-slide-in"
        :class="t.type">
        {{ t.message }}
      </div>
    </div>

    <!-- Sidebar -->
    <aside class="sidebar">
      <div class="sidebar-header">
        <div class="brand-icon">司</div>
        <div class="brand-text">
          <div class="brand-title">天道司</div>
          <div class="brand-subtitle">运营管理台</div>
        </div>
      </div>

      <nav class="sidebar-nav">
        <button
          v-for="item in NAV_ITEMS"
          :key="item.id"
          class="nav-item"
          :class="{ active: activeTab === item.id }"
          @click="activeTab = item.id"
        >
          <span class="nav-icon">
            <!-- dashboard -->
            <svg v-if="item.icon === 'dashboard'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/>
              <rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>
            </svg>
            <svg v-else-if="item.icon === 'people'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
            <svg v-else-if="item.icon === 'send'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/>
              <line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
            <svg v-else-if="item.icon === 'pricing'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
            </svg>
            <svg v-else-if="item.icon === 'redeem'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/>
              <line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/>
              <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>
            </svg>
            <svg v-else-if="item.icon === 'orders'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
            </svg>
          </span>
          <span class="nav-label">{{ item.label }}</span>
        </button>
      </nav>

      <div class="sidebar-footer">
        <button class="footer-btn" @click="goBackToGame">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
            <polyline points="9 22 9 12 15 12 15 22"/>
          </svg>
          <span>返回游戏</span>
        </button>
        <button class="footer-btn logout" @click="logout">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
            <polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
          <span>退出</span>
        </button>
      </div>
    </aside>

    <!-- Main Content -->
    <main class="main-content">

      <!-- ════════════════════════════════════════════ -->
      <!-- 控制台 -->
      <!-- ════════════════════════════════════════════ -->
      <section v-if="activeTab === 'dashboard'" class="content-section">
        <div class="page-header">
          <h2>控制台</h2>
          <span class="page-header-desc">游戏运营数据概览</span>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-label">今日营收</div>
            <div class="stat-value gold">¥{{ stats.totalRevenue?.toLocaleString() || 0 }}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">总订单数</div>
            <div class="stat-value jade">{{ stats.totalOrders || 0 }}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">今日订单</div>
            <div class="stat-value">{{ stats.recentOrders?.length || 0 }}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">商品种类</div>
            <div class="stat-value">{{ allPrices.length }}</div>
          </div>
        </div>

        <div class="card-grid">
          <div class="content-card">
            <div class="card-head">最近发放记录</div>
            <div v-if="loadingStats" class="empty-state">加载中...</div>
            <div v-else-if="!stats.recentOrders?.length" class="empty-state">暂无记录</div>
            <div v-else class="list-compact">
              <div v-for="o in stats.recentOrders" :key="o._id" class="list-row">
                <div class="list-row-main">
                  <span class="tag-name">{{ o.characterName }}</span>
                  <span class="tag-sep">·</span>
                  <span class="tag-desc">{{ o.items?.map((i: any) => `${i.name}×${i.quantity}`).join('、') || '-' }}</span>
                </div>
                <span class="price-tag">¥{{ o.totalPrice }}</span>
              </div>
            </div>
          </div>

          <div class="content-card">
            <div class="card-head">热销排行</div>
            <div v-if="!stats.topItems?.length" class="empty-state">暂无数据</div>
            <div v-else class="list-compact">
              <div v-for="(item, i) in stats.topItems" :key="i" class="list-row">
                <div class="list-row-main">
                  <span class="rank-num">{{ i + 1 }}</span>
                  <span class="tag-name">{{ item._id.name }}</span>
                  <span class="tag-sep">×</span>
                  <span class="tag-desc">{{ item.quantity }}</span>
                </div>
                <span class="price-tag">¥{{ item.revenue?.toLocaleString() }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ════════════════════════════════════════════ -->
      <!-- 玩家管理 -->
      <!-- ════════════════════════════════════════════ -->
      <section v-if="activeTab === 'players'" class="content-section">
        <div class="page-header">
          <h2>玩家管理</h2>
          <span class="page-header-desc">搜索、查看和管控玩家账号</span>
        </div>

        <div class="content-card">
          <div class="card-head">玩家搜索</div>
          <div class="search-bar">
            <input v-model="playerSearchQ" type="text" placeholder="输入角色名搜索"
              @keyup.enter="searchPlayersManage" />
            <button class="btn" @click="searchPlayersManage" :disabled="playerSearching">
              {{ playerSearching ? '搜索中…' : '搜索' }}
            </button>
          </div>

          <div v-if="playerResults.length > 0" class="player-list">
            <div v-for="p in playerResults" :key="p.characterId" class="player-row">
              <div class="player-info" @click="showPlayerDetail(p.characterId)">
                <span class="player-name">{{ p.characterName }}</span>
                <span class="player-meta">{{ p.realm }} {{ p.realmLevel }}重 · 战力 {{ p.totalPower }}</span>
              </div>
              <div class="player-actions">
                <span class="status-badge" :class="p.isBanned ? 'banned' : 'normal'">
                  {{ p.isBanned ? '已封禁' : '正常' }}
                </span>
                <button v-if="!p.isBanned" class="btn btn-sm btn-danger" @click="openBanDialog(p)">封禁</button>
                <button v-else class="btn btn-sm btn-ok" @click="handleUnban(p)">解封</button>
              </div>
            </div>
          </div>
          <div v-if="playerResults.length === 0 && playerSearchQ && !playerSearching" class="empty-state">
            未找到匹配的玩家
          </div>
        </div>

        <!-- Player Detail -->
        <div v-if="playerDetail" class="content-card detail-card">
          <div class="card-head">玩家详情</div>
          <div class="detail-grid">
            <div class="detail-item">
              <span class="detail-label">角色名</span>
              <span class="detail-value accent">{{ playerDetail.character?.name }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">用户名</span>
              <span class="detail-value">{{ playerDetail.user?.username }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">境界</span>
              <span class="detail-value">{{ playerDetail.character?.realm }} {{ playerDetail.character?.realmLevel }}重</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">战力</span>
              <span class="detail-value">{{ playerDetail.character?.totalPower?.toLocaleString() }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">灵石</span>
              <span class="detail-value gold">{{ playerDetail.character?.spiritStones?.toLocaleString() }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">仙玉</span>
              <span class="detail-value jade">{{ playerDetail.character?.jade }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">月卡</span>
              <span class="detail-value">{{ playerDetail.character?.cardType || '无' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">累计消费</span>
              <span class="detail-value gold">¥{{ playerDetail.totalSpent?.toLocaleString() || 0 }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">注册时间</span>
              <span class="detail-value">{{ formatDate(playerDetail.user?.createdAt) }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">订单数</span>
              <span class="detail-value">{{ playerDetail.orderCount }}</span>
            </div>
          </div>
          <div class="detail-actions">
            <button class="btn btn-outline" @click="openResetPwdDialog(playerDetail.character)">重置密码</button>
          </div>
        </div>
      </section>

      <!-- ════════════════════════════════════════════ -->
      <!-- 发放物品 -->
      <!-- ════════════════════════════════════════════ -->
      <section v-if="activeTab === 'send'" class="content-section">
        <div class="page-header">
          <h2>发放物品</h2>
          <span class="page-header-desc">向玩家发送游戏物品</span>
        </div>

        <!-- Player Search -->
        <div class="content-card card-accent-jade">
          <div class="card-head">选择玩家</div>
          <div class="search-bar">
            <input v-model="searchQ" type="text" placeholder="输入角色名搜索"
              :disabled="!!selectedCharacter" @keyup.enter="searchPlayers" />
            <button v-if="!selectedCharacter" class="btn" @click="searchPlayers" :disabled="searching">
              {{ searching ? '搜索中…' : '搜索' }}
            </button>
            <button v-else class="btn btn-outline btn-warn" @click="clearPlayer">更换</button>
          </div>

          <div v-if="searchResults.length > 0 && !selectedCharacter" class="player-list">
            <div v-for="p in searchResults" :key="p.characterId" class="player-row clickable" @click="selectPlayer(p)">
              <div class="player-info">
                <span class="player-name">{{ p.characterName }}</span>
                <span class="player-meta">{{ p.realm }} {{ p.realmLevel }}重 · 战力 {{ p.totalPower }}</span>
              </div>
              <span class="status-badge" :class="p.isBanned ? 'banned' : 'normal'">
                {{ p.isBanned ? '已封禁' : '正常' }}
              </span>
            </div>
          </div>

          <div v-if="selectedCharacter" class="selected-player">
            <div class="sp-avatar">{{ selectedCharacter.characterName[0] }}</div>
            <div class="sp-info">
              <div class="sp-name">{{ selectedCharacter.characterName }}</div>
              <div class="sp-meta">
                {{ selectedCharacter.realm }} {{ selectedCharacter.realmLevel }}重 ·
                灵石 {{ selectedCharacter.spiritStones?.toLocaleString() }} ·
                仙玉 {{ selectedCharacter.jade }}
              </div>
            </div>
          </div>
        </div>

        <!-- Items -->
        <div class="content-card">
          <div class="card-head">
            <span>发放物品</span>
            <button class="btn btn-sm" @click="addSendItem">+ 添加物品</button>
          </div>

          <div class="send-items">
            <div v-for="(item, i) in sendItems" :key="i" class="send-row">
              <select v-model="item.type" @change="onSendTypeChange(item)">
                <option value="" disabled>类型</option>
                <option v-for="ck in categoryKeys" :key="ck" :value="ck">{{ getItemLabel(ck) }}</option>
              </select>
              <select v-model="item.name" @change="onSendNameChange(item)">
                <option value="" disabled>选择物品</option>
                <option v-for="opt in (sendItemCategories[item.type] || [])" :key="opt.name" :value="opt.name">{{ opt.name }}</option>
              </select>
              <select v-if="item.type === 'skill'" v-model="item.quality">
                <option value="白色">白色</option>
                <option value="绿色">绿色</option>
                <option value="蓝色">蓝色</option>
                <option value="紫色">紫色</option>
                <option value="金色">金色</option>
                <option value="红色">红色</option>
                <option value="彩色">彩色</option>
              </select>
              <div class="qty-wrap">
                <span>×</span>
                <input v-model.number="item.quantity" type="number" min="1" />
              </div>
              <button class="btn-remove" @click="removeSendItem(i)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
            <div v-if="sendItems.length === 0" class="empty-state">暂无物品，点击"添加物品"开始</div>
          </div>

          <div v-if="sendItems.length > 0" class="send-total">
            合计：<span class="price-highlight">¥{{ sendTotalPrice.toFixed(2) }}</span>
          </div>

          <div class="send-note">
            <label>备注（可选）</label>
            <input v-model="sendNote" type="text" placeholder="发放原因或备注" />
          </div>

          <button class="btn btn-gold btn-block" :class="{ loading: sending }"
            :disabled="!selectedCharacter || sendItems.length === 0 || sending"
            @click="handleSend">
            {{ sending ? '发放中…' : '确认发放' }}
          </button>
        </div>
      </section>

      <!-- ════════════════════════════════════════════ -->
      <!-- 物品定价 -->
      <!-- ════════════════════════════════════════════ -->
      <section v-if="activeTab === 'pricing'" class="content-section">
        <div class="page-header">
          <h2>物品定价</h2>
          <span class="page-header-desc">管理所有可售物品价格</span>
          <button class="btn btn-sm" @click="fetchPrices" :disabled="pricingLoading">
            {{ pricingLoading ? '刷新中…' : '刷新' }}
          </button>
        </div>

        <div v-if="pricingLoading" class="empty-state" style="padding: 60px 0;">加载中…</div>
        <div v-else-if="Object.keys(pricesByType).length === 0" class="empty-state" style="padding: 60px 0;">
          暂无定价数据
        </div>
        <div v-else class="pricing-groups">
          <div v-for="(items, type) in pricesByType" :key="type" class="content-card">
            <div class="card-head">{{ CATEGORY_LABELS[type] || type }}</div>
            <table class="data-table">
              <thead>
                <tr>
                  <th class="tl">名称</th>
                  <th class="tl">品质</th>
                  <th class="tr">价格 (¥)</th>
                  <th class="tr" style="width:100px">操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in items" :key="`${item.itemName}-${item.quality}`">
                  <td class="tl">{{ item.itemName }}</td>
                  <td class="tl dim">{{ item.quality || '-' }}</td>
                  <td class="tr">
                    <template v-if="editingPrice?.itemName === item.itemName && editingPrice?.itemType === item.itemType && editingPrice?.quality === item.quality">
                      <input v-model.number="editingPrice.price" type="number" class="price-input" min="0" />
                    </template>
                    <template v-else>
                      <span class="price-display">{{ item.price }}</span>
                    </template>
                  </td>
                  <td class="tr">
                    <template v-if="editingPrice?.itemName === item.itemName && editingPrice?.itemType === item.itemType && editingPrice?.quality === item.quality">
                      <button class="btn-inline ok" @click="savePrice">保存</button>
                      <button class="btn-inline cancel" @click="cancelEdit">取消</button>
                    </template>
                    <template v-else>
                      <button class="btn-inline edit" @click="startEdit(item)">定价</button>
                    </template>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- ════════════════════════════════════════════ -->
      <!-- 兑换码 -->
      <!-- ════════════════════════════════════════════ -->
      <section v-if="activeTab === 'redeem'" class="content-section">
        <div class="page-header">
          <h2>兑换码管理</h2>
          <span class="page-header-desc">生成和管理游戏兑换码</span>
        </div>

        <div class="content-card card-accent-gold">
          <div class="card-head">生成新仙令</div>

          <div class="rewards-section">
            <div class="rewards-header">
              <label>奖励物品</label>
              <button class="btn btn-sm" @click="addReward">+ 添加</button>
            </div>
            <div v-if="rewards.length === 0" class="empty-state" style="padding: 30px;">暂无奖励</div>
            <div v-for="(reward, i) in rewards" :key="i" class="reward-row">
              <select v-model="reward.type" @change="onTypeChange(reward)">
                <option v-for="rt in REWARD_TYPES" :key="rt.value" :value="rt.value">{{ rt.label }}</option>
              </select>
              <select v-model="reward.name" @change="onItemChange(reward)">
                <option value="" disabled>选择物品</option>
                <option v-for="item in getItemsForType(reward.type)" :key="item.name" :value="item.name">{{ item.name }}</option>
              </select>
              <select v-if="reward.type !== 'material' && reward.type !== 'item'" v-model="reward.quality">
                <option value="">品质</option>
                <option v-for="q in QUALITIES" :key="q" :value="q">{{ q }}</option>
              </select>
              <div class="qty-wrap">
                <span>×</span>
                <input v-model.number="reward.quantity" type="number" min="1" />
              </div>
              <button class="btn-remove" @click="removeReward(i)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>过期时间</label>
              <input v-model="expiresAt" type="date" />
            </div>
            <div class="form-group">
              <label>最大使用次数</label>
              <input v-model.number="maxUses" type="number" min="1" />
            </div>
          </div>

          <button class="btn btn-gold btn-block" :class="{ loading: submitting }"
            :disabled="submitting" @click="handleRedeemSubmit">
            {{ submitting ? '生成中…' : '生成仙令' }}
          </button>
        </div>

        <div class="content-card card-accent-jade">
          <div class="card-head">已生成仙令</div>
          <div v-if="loadingList" class="empty-state" style="padding: 40px;">加载中…</div>
          <div v-else-if="codes.length === 0" class="empty-state" style="padding: 40px;">暂无已生成的兑换码</div>
          <div v-else class="code-list">
            <div v-for="c in codes" :key="c._id" class="code-row">
              <div class="code-main">
                <span class="code-value">{{ c.code }}</span>
                <button class="copy-btn" @click="copyCode(c.code)" title="复制">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                </button>
              </div>
              <span class="code-rewards">{{ rewardsSummary(c.rewards) }}</span>
              <div class="code-meta">
                <span class="code-uses"><em>{{ c.usedCount }}</em>/{{ c.maxUses }}</span>
                <span class="code-expiry" :class="{ expired: new Date(c.expiresAt) < new Date() }">
                  {{ formatDate(c.expiresAt) }}
                </span>
                <span class="code-status" :class="
                  new Date(c.expiresAt) < new Date() ? 'expired' :
                  c.usedCount >= c.maxUses ? 'full' : 'valid'">
                  {{ new Date(c.expiresAt) < new Date() ? '过期' : c.usedCount >= c.maxUses ? '已满' : '有效' }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ════════════════════════════════════════════ -->
      <!-- 订单记录 -->
      <!-- ════════════════════════════════════════════ -->
      <section v-if="activeTab === 'orders'" class="content-section">
        <div class="page-header">
          <h2>订单记录</h2>
          <span class="page-header-desc">查看所有GM发放订单</span>
        </div>

        <div class="content-card">
          <div class="card-head">订单过滤</div>
          <div class="filter-bar">
            <div class="filter-group">
              <label>角色名</label>
              <input v-model="ordersFilter.characterName" type="text" placeholder="搜索角色" />
            </div>
            <div class="filter-group">
              <label>开始日期</label>
              <input v-model="ordersFilter.dateFrom" type="date" />
            </div>
            <div class="filter-group">
              <label>结束日期</label>
              <input v-model="ordersFilter.dateTo" type="date" />
            </div>
            <button class="btn" @click="fetchOrders">查询</button>
          </div>
        </div>

        <div class="content-card">
          <div class="card-head">
            <span>订单列表</span>
            <span class="list-count">共 {{ ordersTotal }} 条</span>
          </div>
          <div v-if="ordersLoading" class="empty-state" style="padding: 50px;">加载中…</div>
          <div v-else-if="orders.length === 0" class="empty-state" style="padding: 50px;">暂无订单</div>
          <div v-else class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th class="tl">时间</th>
                  <th class="tl">玩家</th>
                  <th class="tl">物品</th>
                  <th class="tr">操作人</th>
                  <th class="tr">金额</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="o in orders" :key="o._id">
                  <td class="tl dim nowrap">{{ formatDate(o.createdAt) }}</td>
                  <td class="tl accent">{{ o.characterName }}</td>
                  <td class="tl desc">{{ o.items?.map((i: any) => `${i.name}×${i.quantity}`).join('、') || '-' }}</td>
                  <td class="tr dim">{{ o.operatorName }}</td>
                  <td class="tr price">¥{{ o.totalPrice }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>

    <!-- ════════════════════════════════════════════ -->
    <!-- Ban Dialog -->
    <!-- ════════════════════════════════════════════ -->
    <Teleport to="body">
      <div v-if="showBanDialog" class="modal-overlay" @click.self="showBanDialog = false">
        <div class="modal-box" style="border-color: rgba(220, 76, 60, 0.2);">
          <h3 class="modal-title" style="color: var(--color-crimson-400);">封禁玩家</h3>
          <p class="modal-desc">
            确定要封禁 <strong>{{ banTarget?.characterName }}</strong> 吗？
          </p>
          <div class="modal-field">
            <label>封禁原因</label>
            <input v-model="banReason" type="text" placeholder="违规操作" />
          </div>
          <div class="modal-actions">
            <button class="btn btn-outline" @click="showBanDialog = false">取消</button>
            <button class="btn btn-danger" @click="confirmBan">确认封禁</button>
          </div>
        </div>
      </div>

      <div v-if="showResetPwdDialog" class="modal-overlay" @click.self="showResetPwdDialog = false">
        <div class="modal-box" style="border-color: rgba(212, 165, 116, 0.2);">
          <h3 class="modal-title">重置密码</h3>
          <p class="modal-desc">
            为 <strong>{{ resetPwdTarget?.name }}</strong> 设置新密码
          </p>
          <div class="modal-field">
            <label>新密码</label>
            <input v-model="resetPwdValue" type="password" placeholder="6-20位" />
          </div>
          <div class="modal-field">
            <label>确认密码</label>
            <input v-model="resetPwdConfirm" type="password" placeholder="再次输入新密码" />
          </div>
          <div class="modal-actions">
            <button class="btn btn-outline" @click="showResetPwdDialog = false">取消</button>
            <button class="btn btn-gold-sm" :disabled="resetPwdSubmitting" @click="confirmResetPwd">
              {{ resetPwdSubmitting ? '重置中…' : '确认重置' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
/* ════════════════════════════════════════════
   Layout
   ════════════════════════════════════════════ */
.gm-admin {
  display: flex;
  height: 100vh;
  background: #08080c;
  color: #c8c5c0;
  font-size: 13px;
}

/* ════════════════════════════════════════════
   Sidebar
   ════════════════════════════════════════════ */
.sidebar {
  width: 220px;
  min-width: 220px;
  display: flex;
  flex-direction: column;
  background: #0d0d14;
  border-right: 1px solid rgba(255, 255, 255, 0.04);
}

.sidebar-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 20px 18px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
}

.brand-icon {
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  background: rgba(212, 165, 116, 0.1);
  border: 1px solid rgba(212, 165, 116, 0.15);
  color: #d4a574;
  font-size: 16px;
  font-weight: bold;
  font-family: 'STKaiti', 'KaiTi', serif;
}

.brand-title {
  font-size: 15px;
  font-weight: bold;
  color: #d4a574;
  letter-spacing: 0.15em;
  font-family: 'STKaiti', 'KaiTi', serif;
}

.brand-subtitle {
  font-size: 10px;
  color: rgba(255, 255, 255, 0.25);
  letter-spacing: 0.1em;
  margin-top: 1px;
}

.sidebar-nav {
  flex: 1;
  padding: 10px 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.35);
  cursor: pointer;
  transition: all 0.15s ease;
  font-size: 13px;
  text-align: left;
  width: 100%;
  font-family: inherit;
}

.nav-item:hover {
  background: rgba(255, 255, 255, 0.03);
  color: rgba(255, 255, 255, 0.6);
}

.nav-item.active {
  background: rgba(110, 231, 183, 0.06);
  color: #6ee7b7;
}

.nav-icon {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.nav-icon svg {
  width: 100%;
  height: 100%;
}

.nav-label {
  font-size: 13px;
}

.sidebar-footer {
  padding: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.04);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.footer-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.3);
  cursor: pointer;
  transition: all 0.15s ease;
  font-size: 12px;
  font-family: inherit;
}

.footer-btn svg {
  width: 14px;
  height: 14px;
}

.footer-btn:hover {
  background: rgba(255, 255, 255, 0.03);
  color: rgba(255, 255, 255, 0.5);
}

.footer-btn.logout:hover {
  color: #dc4c3c;
}

/* ════════════════════════════════════════════
   Main Content
   ════════════════════════════════════════════ */
.main-content {
  flex: 1;
  overflow-y: auto;
  padding: 24px 28px;
  min-width: 0;
}

.content-section {
  max-width: 1200px;
  animation: fadeIn 0.2s ease-out;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}

.page-header {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 24px;
  flex-wrap: wrap;
}

.page-header h2 {
  font-size: 20px;
  font-weight: 600;
  color: #e8e5e0;
  letter-spacing: 0.05em;
  font-family: 'STKaiti', 'KaiTi', serif;
}

.page-header-desc {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.25);
  flex: 1;
}

/* ════════════════════════════════════════════
   Cards
   ════════════════════════════════════════════ */
.content-card {
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  padding: 20px;
  margin-bottom: 16px;
}

.card-accent-jade {
  border-color: rgba(110, 231, 183, 0.1);
}

.card-accent-gold {
  border-color: rgba(212, 165, 116, 0.1);
}

.card-head {
  font-size: 12px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.5);
  letter-spacing: 0.08em;
  margin-bottom: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

/* ════════════════════════════════════════════
   Stats Grid
   ════════════════════════════════════════════ */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 14px;
  margin-bottom: 20px;
}

.stat-card {
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  padding: 18px 20px;
}

.stat-label {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.3);
  letter-spacing: 0.05em;
  margin-bottom: 6px;
}

.stat-value {
  font-size: 24px;
  font-weight: 700;
  color: #e8e5e0;
  font-variant-numeric: tabular-nums;
}

.stat-value.gold { color: #d4a574; }
.stat-value.jade { color: #6ee7b7; }

.card-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

@media (max-width: 800px) {
  .card-grid { grid-template-columns: 1fr; }
}

/* ════════════════════════════════════════════
   List / Table Rows
   ════════════════════════════════════════════ */
.list-compact { display: flex; flex-direction: column; gap: 6px; }

.list-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.015);
  border: 1px solid rgba(255, 255, 255, 0.03);
}

.list-row-main {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}

.tag-name { color: #6ee7b7; font-weight: 500; white-space: nowrap; }
.tag-sep { color: rgba(255,255,255,0.15); }
.tag-desc { color: rgba(255,255,255,0.4); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.price-tag { color: #d4a574; font-variant-numeric: tabular-nums; font-weight: 600; white-space: nowrap; }
.rank-num { color: rgba(255,255,255,0.2); font-variant-numeric: tabular-nums; width: 20px; }

/* ════════════════════════════════════════════
   Search Bar
   ════════════════════════════════════════════ */
.search-bar {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.search-bar input {
  flex: 1;
  height: 36px;
  padding: 0 12px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.03);
  color: #c8c5c0;
  font-size: 13px;
  outline: none;
  transition: border-color 0.15s;
  font-family: inherit;
}

.search-bar input:focus {
  border-color: rgba(110, 231, 183, 0.2);
}

.search-bar input::placeholder { color: rgba(255, 255, 255, 0.2); }

/* ════════════════════════════════════════════
   Buttons
   ════════════════════════════════════════════ */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  padding: 0 16px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.03);
  color: rgba(255, 255, 255, 0.6);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
  font-family: inherit;
  white-space: nowrap;
}

.btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.12);
  color: rgba(255, 255, 255, 0.8);
}

.btn:disabled { opacity: 0.35; cursor: not-allowed; }

.btn-sm { height: 30px; padding: 0 12px; font-size: 11px; }

.btn-danger { border-color: rgba(220, 76, 60, 0.2); background: rgba(220, 76, 60, 0.06); color: #dc4c3c; }
.btn-danger:hover:not(:disabled) { background: rgba(220, 76, 60, 0.12); border-color: rgba(220, 76, 60, 0.3); }

.btn-ok { border-color: rgba(110, 231, 183, 0.15); background: rgba(110, 231, 183, 0.05); color: #6ee7b7; }
.btn-ok:hover:not(:disabled) { background: rgba(110, 231, 183, 0.1); border-color: rgba(110, 231, 183, 0.25); }

.btn-outline { background: transparent; border-color: rgba(255, 255, 255, 0.06); color: rgba(255, 255, 255, 0.4); }
.btn-outline:hover:not(:disabled) { border-color: rgba(255, 255, 255, 0.1); color: rgba(255, 255, 255, 0.6); }

.btn-warn { color: rgba(220, 76, 60, 0.6); border-color: rgba(220, 76, 60, 0.12); }
.btn-warn:hover:not(:disabled) { color: #dc4c3c; border-color: rgba(220, 76, 60, 0.2); }

.btn-gold {
  background: rgba(212, 165, 116, 0.08);
  border-color: rgba(212, 165, 116, 0.15);
  color: #d4a574;
  font-weight: 600;
  letter-spacing: 0.05em;
}

.btn-gold:hover:not(:disabled) {
  background: rgba(212, 165, 116, 0.15);
  border-color: rgba(212, 165, 116, 0.25);
}

.btn-gold-sm {
  height: 34px;
  padding: 0 16px;
  border-radius: 6px;
  border: 1px solid rgba(212, 165, 116, 0.15);
  background: rgba(212, 165, 116, 0.08);
  color: #d4a574;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
  font-family: inherit;
}

.btn-gold-sm:hover:not(:disabled) {
  background: rgba(212, 165, 116, 0.15);
  border-color: rgba(212, 165, 116, 0.25);
}

.btn-gold-sm:disabled { opacity: 0.35; cursor: not-allowed; }

.btn-block { width: 100%; height: 42px; font-size: 13px; }
.btn-block.loading { opacity: 0.7; }

.btn-inline {
  border: none;
  background: transparent;
  cursor: pointer;
  font-size: 11px;
  font-family: inherit;
  padding: 2px 6px;
  transition: color 0.15s;
}

.btn-inline.edit { color: rgba(212, 165, 116, 0.7); }
.btn-inline.edit:hover { color: #d4a574; }
.btn-inline.ok { color: #6ee7b7; }
.btn-inline.cancel { color: rgba(255, 255, 255, 0.3); }
.btn-inline.cancel:hover { color: rgba(255, 255, 255, 0.5); }

/* ════════════════════════════════════════════
   Player List
   ════════════════════════════════════════════ */
.player-list { display: flex; flex-direction: column; gap: 4px; }

.player-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.03);
  background: rgba(255, 255, 255, 0.01);
  transition: all 0.15s;
}

.player-row:hover {
  background: rgba(255, 255, 255, 0.025);
  border-color: rgba(255, 255, 255, 0.06);
}

.player-row.clickable { cursor: pointer; }

.player-info {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
  cursor: pointer;
}

.player-name { color: #6ee7b7; font-weight: 500; white-space: nowrap; }
.player-meta { color: rgba(255, 255, 255, 0.3); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.player-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.status-badge {
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 4px;
  font-weight: 500;
}

.status-badge.normal {
  background: rgba(110, 231, 183, 0.06);
  color: #6ee7b7;
}

.status-badge.banned {
  background: rgba(220, 76, 60, 0.06);
  color: #dc4c3c;
}

/* ════════════════════════════════════════════
   Selected Player
   ════════════════════════════════════════════ */
.selected-player {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 6px;
  background: rgba(110, 231, 183, 0.03);
  border: 1px solid rgba(110, 231, 183, 0.08);
}

.sp-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(110, 231, 183, 0.08);
  color: #6ee7b7;
  font-weight: bold;
  font-size: 14px;
}

.sp-name { font-size: 14px; font-weight: 500; color: #6ee7b7; }
.sp-meta { font-size: 11px; color: rgba(255, 255, 255, 0.3); margin-top: 2px; }

/* ════════════════════════════════════════════
   Send Items
   ════════════════════════════════════════════ */
.send-items { display: flex; flex-direction: column; gap: 8px; margin-bottom: 16px; }

.send-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.015);
  border: 1px solid rgba(255, 255, 255, 0.04);
  flex-wrap: wrap;
}

.send-row select {
  height: 32px;
  padding: 0 8px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.03);
  color: #c8c5c0;
  font-size: 12px;
  outline: none;
  font-family: inherit;
  cursor: pointer;
}

.send-row select:focus { border-color: rgba(110, 231, 183, 0.2); }

.send-row select:first-of-type { width: 90px; }
.send-row select:nth-of-type(2) { flex: 1; min-width: 100px; }
.send-row select:nth-of-type(3) { width: 70px; }

.qty-wrap {
  display: flex;
  align-items: center;
  gap: 4px;
  color: rgba(255, 255, 255, 0.25);
  font-size: 13px;
}

.qty-wrap input {
  width: 56px;
  height: 32px;
  text-align: center;
  padding: 0 4px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.03);
  color: #c8c5c0;
  font-size: 12px;
  outline: none;
  font-family: inherit;
}

.qty-wrap input:focus { border-color: rgba(110, 231, 183, 0.2); }

.btn-remove {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  border: none;
  background: transparent;
  color: rgba(220, 76, 60, 0.3);
  cursor: pointer;
  transition: all 0.15s;
}

.btn-remove svg { width: 14px; height: 14px; }

.btn-remove:hover {
  background: rgba(220, 76, 60, 0.08);
  color: #dc4c3c;
}

.send-total {
  text-align: right;
  padding: 12px 0;
  border-top: 1px solid rgba(255, 255, 255, 0.04);
  margin-bottom: 12px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.3);
}

.price-highlight {
  font-size: 20px;
  font-weight: 700;
  color: #d4a574;
  font-variant-numeric: tabular-nums;
  margin-left: 6px;
}

.send-note { margin-bottom: 16px; }

.send-note label {
  display: block;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.3);
  margin-bottom: 6px;
  letter-spacing: 0.05em;
}

.send-note input {
  width: 100%;
  height: 36px;
  padding: 0 12px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.03);
  color: #c8c5c0;
  font-size: 13px;
  outline: none;
  font-family: inherit;
  box-sizing: border-box;
}

.send-note input:focus { border-color: rgba(110, 231, 183, 0.2); }

/* ════════════════════════════════════════════
   Detail Grid
   ════════════════════════════════════════════ */
.detail-card { margin-top: 0; }

.detail-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 14px;
  margin-bottom: 16px;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.detail-label {
  font-size: 10px;
  color: rgba(255, 255, 255, 0.25);
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.detail-value {
  font-size: 13px;
  color: #c8c5c0;
}

.detail-value.accent { color: #6ee7b7; }
.detail-value.gold { color: #d4a574; }
.detail-value.jade { color: #6ee7b7; }

.detail-actions {
  display: flex;
  justify-content: flex-end;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.04);
}

/* ════════════════════════════════════════════
   Table
   ════════════════════════════════════════════ */
.table-wrap { overflow-x: auto; }

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.data-table th {
  padding: 8px 10px;
  color: rgba(255, 255, 255, 0.25);
  font-weight: 500;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  font-size: 10px;
  letter-spacing: 0.05em;
}

.data-table td {
  padding: 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.02);
}

.data-table tr:hover td {
  background: rgba(255, 255, 255, 0.01);
}

.tl { text-align: left; }
.tr { text-align: right; }
.dim { color: rgba(255, 255, 255, 0.3); }
.accent { color: #6ee7b7; }
.desc { color: rgba(255, 255, 255, 0.4); max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.price { color: #d4a574; font-weight: 600; font-variant-numeric: tabular-nums; }
.nowrap { white-space: nowrap; }

.price-input {
  width: 80px;
  height: 28px;
  text-align: right;
  padding: 0 8px;
  border-radius: 4px;
  border: 1px solid rgba(110, 231, 183, 0.2);
  background: rgba(255, 255, 255, 0.03);
  color: #c8c5c0;
  font-size: 12px;
  outline: none;
  font-family: inherit;
}

.price-display {
  color: #d4a574;
  font-variant-numeric: tabular-nums;
}

/* ════════════════════════════════════════════
   Pricing Groups
   ════════════════════════════════════════════ */
.pricing-groups { display: flex; flex-direction: column; gap: 12px; }

/* ════════════════════════════════════════════
   Filter Bar
   ════════════════════════════════════════════ */
.filter-bar {
  display: flex;
  gap: 12px;
  align-items: flex-end;
  flex-wrap: wrap;
}

.filter-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.filter-group label {
  font-size: 10px;
  color: rgba(255, 255, 255, 0.25);
  letter-spacing: 0.05em;
}

.filter-group input {
  height: 32px;
  padding: 0 10px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.03);
  color: #c8c5c0;
  font-size: 12px;
  outline: none;
  font-family: inherit;
  box-sizing: border-box;
}

.filter-group input:focus { border-color: rgba(110, 231, 183, 0.2); }
.filter-group input::placeholder { color: rgba(255, 255, 255, 0.15); }

.filter-group:first-child { min-width: 150px; flex: 1; }
.filter-group input[type="date"] { width: 140px; }

.list-count { font-size: 11px; color: rgba(255, 255, 255, 0.2); font-weight: normal; }

/* ════════════════════════════════════════════
   Redemption Codes
   ════════════════════════════════════════════ */
.rewards-section { margin-bottom: 16px; }

.rewards-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.rewards-header label {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.3);
  letter-spacing: 0.05em;
}

.reward-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  margin-bottom: 6px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.015);
  border: 1px solid rgba(255, 255, 255, 0.04);
  flex-wrap: wrap;
}

.reward-row select {
  height: 32px;
  padding: 0 8px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.03);
  color: #c8c5c0;
  font-size: 12px;
  outline: none;
  font-family: inherit;
  cursor: pointer;
}

.reward-row select:focus { border-color: rgba(110, 231, 183, 0.2); }
.reward-row select:first-of-type { width: 70px; }
.reward-row select:nth-of-type(2) { flex: 1; min-width: 100px; }
.reward-row select:nth-of-type(3) { width: 70px; }

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  margin-bottom: 16px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-group label {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.3);
  letter-spacing: 0.05em;
}

.form-group input {
  height: 36px;
  padding: 0 12px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.03);
  color: #c8c5c0;
  font-size: 13px;
  outline: none;
  font-family: inherit;
  box-sizing: border-box;
}

.form-group input:focus { border-color: rgba(110, 231, 183, 0.2); }

.code-list { display: flex; flex-direction: column; gap: 6px; }

.code-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.015);
  border: 1px solid rgba(255, 255, 255, 0.03);
  flex-wrap: wrap;
}

.code-main {
  display: flex;
  align-items: center;
  gap: 6px;
}

.code-value {
  font-family: 'Courier New', monospace;
  font-size: 13px;
  font-weight: 700;
  color: #6ee7b7;
  letter-spacing: 0.08em;
}

.copy-btn {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.2);
  cursor: pointer;
  transition: all 0.15s;
}

.copy-btn svg { width: 13px; height: 13px; }
.copy-btn:hover { color: #6ee7b7; background: rgba(110, 231, 183, 0.06); }

.code-rewards {
  color: rgba(255, 255, 255, 0.35);
  font-size: 11px;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.code-meta { display: flex; align-items: center; gap: 10px; }

.code-uses { font-size: 11px; color: rgba(255, 255, 255, 0.3); }
.code-uses em { color: #d4a574; font-style: normal; font-weight: 600; }

.code-expiry { font-size: 11px; color: rgba(255, 255, 255, 0.25); }
.code-expiry.expired { color: #dc4c3c; }

.code-status { font-size: 9px; padding: 2px 6px; border-radius: 3px; font-weight: 500; }
.code-status.valid { background: rgba(110, 231, 183, 0.06); color: #6ee7b7; }
.code-status.expired { background: rgba(220, 76, 60, 0.06); color: #dc4c3c; }
.code-status.full { background: rgba(255, 255, 255, 0.03); color: rgba(255, 255, 255, 0.25); }

/* ════════════════════════════════════════════
   Modal
   ════════════════════════════════════════════ */
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.65);
}

.modal-box {
  width: 100%;
  max-width: 400px;
  margin: 0 16px;
  border-radius: 10px;
  background: #111118;
  border: 1px solid rgba(255, 255, 255, 0.06);
  padding: 24px;
}

.modal-title {
  font-size: 15px;
  font-weight: 600;
  color: #e8e5e0;
  margin-bottom: 12px;
  font-family: 'STKaiti', 'KaiTi', serif;
}

.modal-desc {
  font-size: 13px;
  color: rgba(255, 255, 255, 0.4);
  margin-bottom: 16px;
  line-height: 1.5;
}

.modal-desc strong { color: #6ee7b7; }

.modal-field {
  margin-bottom: 14px;
}

.modal-field label {
  display: block;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.25);
  margin-bottom: 6px;
}

.modal-field input {
  width: 100%;
  height: 36px;
  padding: 0 12px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.03);
  color: #c8c5c0;
  font-size: 13px;
  outline: none;
  font-family: inherit;
  box-sizing: border-box;
}

.modal-field input:focus { border-color: rgba(110, 231, 183, 0.2); }

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
}

/* ════════════════════════════════════════════
   Toast
   ════════════════════════════════════════════ */
.toast-container {
  position: fixed;
  top: 16px;
  right: 16px;
  z-index: 2000;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: none;
}

.toast {
  padding: 10px 18px;
  border-radius: 6px;
  font-size: 12px;
  pointer-events: auto;
  border: 1px solid;
}

.toast.success {
  background: rgba(110, 231, 183, 0.08);
  border-color: rgba(110, 231, 183, 0.15);
  color: #6ee7b7;
}

.toast.error {
  background: rgba(220, 76, 60, 0.08);
  border-color: rgba(220, 76, 60, 0.15);
  color: #dc4c3c;
}

.toast.info {
  background: rgba(255, 255, 255, 0.03);
  border-color: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.6);
}

@keyframes slideIn {
  from { opacity: 0; transform: translateX(20px); }
  to { opacity: 1; transform: translateX(0); }
}

.animate-slide-in {
  animation: slideIn 0.2s ease-out;
}

/* ════════════════════════════════════════════
   Empty State
   ════════════════════════════════════════════ */
.empty-state {
  text-align: center;
  padding: 20px;
  color: rgba(255, 255, 255, 0.15);
  font-size: 12px;
}

/* ════════════════════════════════════════════
   Scrollbar
   ════════════════════════════════════════════ */
.main-content::-webkit-scrollbar { width: 3px; }
.main-content::-webkit-scrollbar-track { background: transparent; }
.main-content::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.05); border-radius: 0; }
.main-content::-webkit-scrollbar-thumb:hover { background: rgba(255, 255, 255, 0.1); }
</style>
