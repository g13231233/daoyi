<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useUiStore } from '../stores/ui'
import {
  adminSearchPlayer, adminGetPlayerDetail, adminBanPlayer, adminUnbanPlayer,
  adminGetDeliverableItems, adminSendItems,
  adminGetAllPrices, adminSetItemPrice,
  adminListOrders, adminGetSalesStats,
  generateRedemptionCode, listRedemptionCodes, getRedemptionItems,
  adminResetPassword,
} from '../services/gameApi'

const ui = useUiStore()
const activeTab = ref('dashboard')

// ════════════════════════════════════════
// Tabs
// ════════════════════════════════════════
const TABS = [
  { id: 'dashboard', label: '控制台' },
  { id: 'pricing', label: '物品定价' },
  { id: 'send', label: '发放物品' },
  { id: 'players', label: '玩家管理' },
  { id: 'redeem', label: '兑换码' },
  { id: 'orders', label: '订单记录' },
]

// ════════════════════════════════════════
// 控制台 - Dashboard
// ════════════════════════════════════════
const stats = ref<any>({
  totalRevenue: 0,
  totalOrders: 0,
  topItems: [],
  dailyStats: [],
  recentOrders: [],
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

// ════════════════════════════════════════
// 物品定价 - Pricing
// ════════════════════════════════════════
const allPrices = ref<any[]>([])
const pricingLoading = ref(false)
const editingPrice = ref<{ itemType: string; itemName: string; quality: string; price: number } | null>(null)

const CATEGORY_LABELS: Record<string, string> = {
  material: '基础材料', currency: '货币/体力', pill: '丹药',
  skill: '功法', item: '道具', herb: '灵田草药',
  farm: '灵田', enchant: '附魔材料',
  card: '月卡', furnace: '炼丹炉',
}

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
    // 获取所有可发放物品（含价格，未定价的为 0）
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
    ui.showToast('价格已更新', 'success')
    editingPrice.value = null
    fetchPrices()
  } catch (err: any) {
    ui.showToast(err?.message || '设置失败', 'error')
  }
}

// ════════════════════════════════════════
// 发放物品 - Send Items
// ════════════════════════════════════════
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
  } catch { ui.showToast('搜索失败', 'error') }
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
    ui.showToast('请选择玩家并添加物品', 'error')
    return
  }
  for (const item of sendItems.value) {
    if (!item.type || !item.name) {
      ui.showToast('请完善物品信息', 'error')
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
    ui.showToast(`发放成功！总计 ¥${res.data?.totalPrice || 0}`, 'success')
    sendItems.value = []
    sendNote.value = ''
    addSendItem()
    fetchStats()
  } catch (err: any) {
    ui.showToast(err?.message || '发放失败', 'error')
  }
  finally { sending.value = false }
}

function getItemPrice(cat: string, name: string, quality?: string): number {
  const items = sendItemCategories.value[cat] || []
  const found = items.find((i: any) => i.name === name)
  if (!found) return 0
  // Check if price is stored on item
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

// ════════════════════════════════════════
// 玩家管理 - Player Management
// ════════════════════════════════════════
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
    ui.showToast(err?.message || '获取详情失败', 'error')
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
    ui.showToast('封禁成功', 'success')
    showBanDialog.value = false
    playerDetail.value = null
    searchPlayersManage()
  } catch (err: any) {
    ui.showToast(err?.message || '封禁失败', 'error')
  }
}

async function handleUnban(p: any) {
  try {
    await adminUnbanPlayer(p.characterId)
    ui.showToast('解封成功', 'success')
    playerDetail.value = null
    searchPlayersManage()
  } catch (err: any) {
    ui.showToast(err?.message || '解封失败', 'error')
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
    ui.showToast('密码需要6-20位', 'error')
    return
  }
  if (resetPwdValue.value !== resetPwdConfirm.value) {
    ui.showToast('两次输入的密码不一致', 'error')
    return
  }
  resetPwdSubmitting.value = true
  try {
    await adminResetPassword(resetPwdTarget.value.characterId, resetPwdValue.value)
    ui.showToast('密码重置成功', 'success')
    showResetPwdDialog.value = false
  } catch (err: any) {
    ui.showToast(err?.message || '重置失败', 'error')
  } finally {
    resetPwdSubmitting.value = false
  }
}

// ════════════════════════════════════════
// 兑换码管理 - Redemption Codes
// ════════════════════════════════════════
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
  if (item) {
    reward.quantity = item.defaultQuantity
  }
  reward.quality = ''
}

async function handleRedeemSubmit() {
  if (rewards.value.length === 0) {
    ui.showToast('请添加至少一个奖励', 'error')
    return
  }
  for (const r of rewards.value) {
    if (!r.name) {
      ui.showToast('请选择奖励物品', 'error')
      return
    }
  }
  if (!expiresAt.value) {
    ui.showToast('请设置过期时间', 'error')
    return
  }

  submitting.value = true
  try {
    const payload: any = {
      rewards: rewards.value.map(r => ({
        type: r.type,
        name: r.name,
        quantity: r.quantity,
        ...(r.quality ? { quality: r.quality } : {}),
      })),
      maxUses: maxUses.value,
      expiresAt: expiresAt.value,
    }

    await generateRedemptionCode(payload)
    ui.showToast('兑换码生成成功', 'success')

    rewards.value = []
    maxUses.value = 100
    setDefaultExpiry()
    addReward()
    fetchCodes()
  } catch (err: any) {
    ui.showToast(err?.message || '生成失败', 'error')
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
  navigator.clipboard.writeText(c).then(() => {
    ui.showToast('已复制', 'success')
  })
}

function rewardsSummary(r: any[]): string {
  return r.map((x: any) => `${x.name}×${x.quantity}`).join('、')
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('zh-CN')
}

// ════════════════════════════════════════
// 订单记录 - Orders
// ════════════════════════════════════════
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

// ════════════════════════════════════════
// Init
// ════════════════════════════════════════
onMounted(async () => {
  fetchStats()
  fetchPrices()
  loadSendItems()
  addSendItem()
  setDefaultExpiry()
  addReward()
  fetchCodes()
  fetchOrders()

  // Load redemption items
  try {
    const res: any = await getRedemptionItems()
    itemOptions.value = res.data || { material: [], pill: [], skill: [], item: [] }
  } catch { /* silent */ }
})
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 py-6 space-y-6">
    <!-- Header -->
    <div class="relative text-center py-6">
      <div class="absolute inset-0 bg-gradient-to-b from-gold-400/[0.03] to-transparent pointer-events-none"></div>
      <h1 class="text-2xl font-ink font-bold tracking-[0.2em] text-gold-300 relative">天 道 司</h1>
      <p class="text-xs text-depth-400 tracking-wider mt-1.5 relative">游戏运营管理后台</p>
      <div class="h-px bg-gradient-to-r from-transparent via-gold-400/15 to-transparent mt-4"></div>
    </div>

    <!-- Tabs -->
    <div class="flex flex-wrap gap-1 border-b border-white/[0.06] pb-1">
      <button
        v-for="tab in TABS" :key="tab.id"
        class="px-4 py-2.5 text-xs tracking-wider transition-colors rounded-t-lg"
        :class="activeTab === tab.id
          ? 'text-jade-300 border-b-2 border-jade-400 bg-white/[0.03]'
          : 'text-depth-400 hover:text-depth-200 hover:bg-white/[0.02]'"
        @click="activeTab = tab.id"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- ════════════════════════════════════════ -->
    <!-- Tab: Dashboard 控制台 -->
    <!-- ════════════════════════════════════════ -->
    <div v-if="activeTab === 'dashboard'" class="space-y-6">
      <!-- Stats Cards -->
      <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div class="card card-gold p-5 text-center">
          <div class="text-xs text-depth-400 tracking-wider mb-1">今日营收</div>
          <div class="text-2xl font-bold text-gold-300">¥{{ stats.totalRevenue.toLocaleString() }}</div>
        </div>
        <div class="card card-jade p-5 text-center">
          <div class="text-xs text-depth-400 tracking-wider mb-1">总订单数</div>
          <div class="text-2xl font-bold text-jade-300">{{ stats.totalOrders }}</div>
        </div>
        <div class="card p-5 text-center" style="border-color: rgba(212, 165, 116, 0.2);">
          <div class="text-xs text-depth-400 tracking-wider mb-1">今日订单</div>
          <div class="text-2xl font-bold text-depth-100">{{ stats.recentOrders?.length || 0 }}</div>
        </div>
        <div class="card p-5 text-center" style="border-color: rgba(110, 231, 183, 0.15);">
          <div class="text-xs text-depth-400 tracking-wider mb-1">商品种类</div>
          <div class="text-2xl font-bold text-depth-100">{{ allPrices.length }}</div>
        </div>
      </div>

      <!-- Recent Orders / Top Items -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- 最近订单 -->
        <div class="card">
          <div class="card-title px-6 pt-5 pb-3">— 最近发放记录 —</div>
          <div class="px-6 pb-6">
            <div v-if="loadingStats" class="text-center py-8 text-depth-400 text-xs">加载中...</div>
            <div v-else-if="stats.recentOrders?.length === 0" class="text-center py-8 text-depth-500 text-xs">暂无记录</div>
            <div v-else class="space-y-2">
              <div v-for="o in stats.recentOrders" :key="o._id"
                class="flex items-center justify-between p-2.5 rounded-lg bg-depth-800/40 text-xs border border-white/[0.03]">
                <div class="truncate flex-1">
                  <span class="text-jade-300 font-medium">{{ o.characterName }}</span>
                  <span class="text-depth-500 mx-1.5">·</span>
                  <span class="text-depth-300">{{ o.items?.map((i: any) => `${i.name}×${i.quantity}`).join('、') || '-' }}</span>
                </div>
                <div class="text-gold-400 font-mono shrink-0 ml-2">¥{{ o.totalPrice }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- 热销排行 -->
        <div class="card">
          <div class="card-title px-6 pt-5 pb-3">— 热销排行 —</div>
          <div class="px-6 pb-6">
            <div v-if="stats.topItems?.length === 0" class="text-center py-8 text-depth-500 text-xs">暂无数据</div>
            <div v-else class="space-y-2">
              <div v-for="(item, i) in stats.topItems" :key="i"
                class="flex items-center justify-between p-2.5 rounded-lg bg-depth-800/40 text-xs border border-white/[0.03]">
                <div class="flex items-center gap-2">
                  <span class="w-4 text-center text-depth-500 font-mono">{{ i + 1 }}</span>
                  <span class="text-depth-200">{{ item._id.name }}</span>
                  <span class="text-depth-500 text-[10px]">×{{ item.quantity }}</span>
                </div>
                <div class="text-gold-400 font-mono">¥{{ item.revenue.toLocaleString() }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ════════════════════════════════════════ -->
    <!-- Tab: Pricing 物品定价 -->
    <!-- ════════════════════════════════════════ -->
    <div v-if="activeTab === 'pricing'" class="space-y-4">
      <div class="flex items-center justify-between">
        <div class="text-sm text-depth-300 tracking-wider">所有可售物品价格管理</div>
        <button class="btn-primary btn-sm" @click="fetchPrices" :disabled="pricingLoading">
          {{ pricingLoading ? '刷新中...' : '刷新' }}
        </button>
      </div>

      <div v-if="pricingLoading" class="text-center py-12 text-depth-400">加载中...</div>
      <div v-else-if="Object.keys(pricesByType).length === 0" class="text-center py-12 text-depth-500 text-xs">
        暂无定价数据，请在"发放物品"中发送物品后系统会自动记录价格
      </div>
      <div v-else class="space-y-6">
        <div v-for="(items, type) in pricesByType" :key="type" class="card">
          <div class="card-title px-6 pt-5 pb-3">— {{ CATEGORY_LABELS[type] || type }} —</div>
          <div class="px-6 pb-6">
            <div class="overflow-x-auto">
              <table class="w-full text-xs">
                <thead>
                  <tr class="text-depth-400 border-b border-white/[0.06]">
                    <th class="text-left py-2 pr-4 font-normal">名称</th>
                    <th class="text-left py-2 pr-4 font-normal">品质</th>
                    <th class="text-right py-2 pr-4 font-normal">价格 (¥)</th>
                    <th class="text-right py-2 font-normal w-20">操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="item in items" :key="`${item.itemName}-${item.quality}`"
                    class="border-b border-white/[0.02] hover:bg-white/[0.02] transition-colors">
                    <td class="py-2.5 pr-4 text-depth-200">{{ item.itemName }}</td>
                    <td class="py-2.5 pr-4 text-depth-400">{{ item.quality || '-' }}</td>
                    <td class="py-2.5 pr-4 text-right">
                      <template v-if="editingPrice && editingPrice.itemName === item.itemName && editingPrice.itemType === item.itemType && editingPrice.quality === item.quality">
                        <input v-model.number="editingPrice.price" type="number" class="input-field w-24 h-8 text-xs text-right px-2" min="0" />
                      </template>
                      <template v-else>
                        <span class="text-gold-400 font-mono">{{ item.price }}</span>
                      </template>
                    </td>
                    <td class="py-2.5 text-right">
                      <template v-if="editingPrice && editingPrice.itemName === item.itemName && editingPrice.itemType === item.itemType && editingPrice.quality === item.quality">
                        <button class="text-jade-400 hover:text-jade-300 mr-2" @click="savePrice">保存</button>
                        <button class="text-depth-400 hover:text-depth-200" @click="cancelEdit">取消</button>
                      </template>
                      <template v-else>
                        <button class="text-gold-400 hover:text-gold-300" @click="startEdit(item)">定价</button>
                      </template>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ════════════════════════════════════════ -->
    <!-- Tab: Send 发放物品 -->
    <!-- ════════════════════════════════════════ -->
    <div v-if="activeTab === 'send'" class="space-y-6">
      <!-- Player Search -->
      <div class="card card-jade">
        <div class="card-title px-6 pt-5 pb-3">— 选择玩家 —</div>
        <div class="px-6 pb-6">
          <div class="flex gap-2">
            <input v-model="searchQ" type="text" class="input-field flex-1 h-10 px-3 text-sm"
              placeholder="输入角色名搜索" @keyup.enter="searchPlayers" :disabled="!!selectedCharacter" />
            <button v-if="!selectedCharacter" class="btn-primary px-4" @click="searchPlayers" :disabled="searching">
              {{ searching ? '搜索中...' : '搜索' }}
            </button>
            <button v-else class="btn-ghost px-4 text-crimson-400" @click="clearPlayer">更换</button>
          </div>

          <!-- Search Results -->
          <div v-if="searchResults.length > 0 && !selectedCharacter" class="mt-3 space-y-1">
            <div v-for="p in searchResults" :key="p.characterId"
              class="flex items-center justify-between p-2.5 rounded-lg bg-depth-800/40 border border-white/[0.04] cursor-pointer hover:border-jade-400/30 transition-colors"
              @click="selectPlayer(p)">
              <div>
                <span class="text-jade-300 font-medium">{{ p.characterName }}</span>
                <span class="text-depth-500 mx-1.5">·</span>
                <span class="text-depth-300">{{ p.realm }} {{ p.realmLevel }}重</span>
                <span class="text-depth-500 mx-1.5">·</span>
                <span class="text-depth-400">战力 {{ p.totalPower }}</span>
              </div>
              <span class="text-xs" :class="p.isBanned ? 'text-crimson-400' : 'text-jade-400'">
                {{ p.isBanned ? '已封禁' : '正常' }}
              </span>
            </div>
            <div v-if="searchResults.length === 0 && searchQ && !searching" class="text-center py-4 text-depth-500 text-xs">未找到玩家</div>
          </div>

          <!-- Selected Player -->
          <div v-if="selectedCharacter" class="mt-3 p-3 rounded-lg bg-jade-400/05 border border-jade-400/15">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-full bg-jade-400/10 flex items-center justify-center text-jade-300 font-bold">{{ selectedCharacter.characterName[0] }}</div>
              <div>
                <div class="text-sm text-jade-200 font-medium">{{ selectedCharacter.characterName }}</div>
                <div class="text-[10px] text-depth-400">
                  {{ selectedCharacter.realm }} {{ selectedCharacter.realmLevel }}重 ·
                  灵石 {{ selectedCharacter.spiritStones?.toLocaleString() }} ·
                  仙玉 {{ selectedCharacter.jade }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Items Selection -->
      <div class="card">
        <div class="card-title px-6 pt-5 pb-3 flex items-center justify-between">
          <span>— 发放物品 —</span>
          <button class="btn-primary btn-sm" @click="addSendItem">+ 添加物品</button>
        </div>
        <div class="px-6 pb-6 space-y-4">
          <div v-for="(item, i) in sendItems" :key="i"
            class="flex items-center gap-2.5 p-3 rounded-lg bg-depth-800/40 border border-white/[0.04] flex-wrap">
            <!-- Category -->
            <select v-model="item.type" class="input-field h-9 text-xs px-2 w-20"
              @change="onSendTypeChange(item)">
              <option value="" disabled>类型</option>
              <option v-for="ck in categoryKeys" :key="ck" :value="ck">{{ getItemLabel(ck) }}</option>
            </select>

            <!-- Name -->
            <select v-model="item.name" class="input-field h-9 text-xs px-2 min-w-[120px] flex-1"
              @change="onSendNameChange(item)">
              <option value="" disabled>选择物品</option>
              <option v-for="opt in (sendItemCategories[item.type] || [])" :key="opt.name" :value="opt.name">{{ opt.name }}</option>
            </select>

            <!-- Quality (for skills) -->
            <select v-if="item.type === 'skill'" v-model="item.quality"
              class="input-field h-9 text-xs px-2 w-16">
              <option value="白色">白色</option>
              <option value="绿色">绿色</option>
              <option value="蓝色">蓝色</option>
              <option value="紫色">紫色</option>
              <option value="金色">金色</option>
              <option value="红色">红色</option>
              <option value="彩色">彩色</option>
            </select>

            <!-- Quantity -->
            <div class="flex items-center gap-1.5">
              <span class="text-[10px] text-depth-400">×</span>
              <input v-model.number="item.quantity" type="number" class="input-field h-9 text-xs px-2 w-16 text-center" min="1" />
            </div>

            <!-- Remove -->
            <button class="w-7 h-7 flex items-center justify-center text-crimson-400/50 hover:text-crimson-400 rounded hover:bg-white/[0.05] transition-colors"
              @click="removeSendItem(i)">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>

          <!-- Empty state -->
          <div v-if="sendItems.length === 0" class="text-center py-8 text-depth-500 text-xs">
            暂无物品，点击"添加物品"开始
          </div>

          <!-- Total Price -->
          <div v-if="sendItems.length > 0" class="text-right text-sm pt-2 border-t border-white/[0.06]">
            <span class="text-depth-300">合计：</span>
            <span class="text-gold-400 font-bold text-lg font-mono">¥{{ sendTotalPrice.toFixed(2) }}</span>
          </div>

          <!-- Note -->
          <div>
            <label class="block text-xs text-depth-300 tracking-wider mb-1.5">备注（可选）</label>
            <input v-model="sendNote" type="text" class="input-field w-full h-10 px-3 text-sm" placeholder="发放原因或备注" />
          </div>

          <!-- Submit -->
          <button class="btn-gold w-full h-11" :class="{ 'opacity-50': sending }"
            :disabled="!selectedCharacter || sendItems.length === 0 || sending" @click="handleSend">
            <span v-if="sending" class="flex items-center justify-center gap-2">
              <svg class="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10" stroke-dasharray="32" stroke-dashoffset="32" stroke-linecap="round"/></svg>
              发放中...
            </span>
            <span v-else class="tracking-widest">确 认 发 放</span>
          </button>
        </div>
      </div>
    </div>

    <!-- ════════════════════════════════════════ -->
    <!-- Tab: Players 玩家管理 -->
    <!-- ════════════════════════════════════════ -->
    <div v-if="activeTab === 'players'" class="space-y-6">
      <!-- Search -->
      <div class="card">
        <div class="card-title px-6 pt-5 pb-3">— 玩家搜索 —</div>
        <div class="px-6 pb-6">
          <div class="flex gap-2 mb-4">
            <input v-model="playerSearchQ" type="text" class="input-field flex-1 h-10 px-3 text-sm"
              placeholder="输入角色名搜索" @keyup.enter="searchPlayersManage" />
            <button class="btn-primary px-4" @click="searchPlayersManage" :disabled="playerSearching">
              {{ playerSearching ? '搜索中...' : '搜索' }}
            </button>
          </div>

          <!-- Results -->
          <div v-if="playerResults.length > 0" class="space-y-1">
            <div v-for="p in playerResults" :key="p.characterId"
              class="flex items-center justify-between p-3 rounded-lg bg-depth-800/40 border border-white/[0.04] hover:border-white/[0.08] transition-colors">
              <div class="flex-1 cursor-pointer" @click="showPlayerDetail(p.characterId)">
                <span class="text-jade-300 font-medium">{{ p.characterName }}</span>
                <span class="text-depth-500 mx-1.5">·</span>
                <span class="text-depth-300">{{ p.realm }} {{ p.realmLevel }}重</span>
                <span class="text-depth-500 mx-1.5">·</span>
                <span class="text-depth-400">战力 {{ p.totalPower }}</span>
              </div>
              <div class="flex items-center gap-2">
                <span class="text-xs px-1.5 py-0.5 rounded" :class="p.isBanned ? 'bg-crimson-400/10 text-crimson-400' : 'bg-jade-400/08 text-jade-300'">
                  {{ p.isBanned ? '已封禁' : '正常' }}
                </span>
                <button v-if="!p.isBanned" class="btn-ghost btn-sm text-crimson-400" @click="openBanDialog(p)">封禁</button>
                <button v-else class="btn-ghost btn-sm text-jade-400" @click="handleUnban(p)">解封</button>
              </div>
            </div>
          </div>
          <div v-if="playerResults.length === 0 && playerSearchQ && !playerSearching" class="text-center py-6 text-depth-500 text-xs">
            未找到匹配的玩家
          </div>
        </div>
      </div>

      <!-- Player Detail -->
      <div v-if="playerDetail" class="card card-gold">
        <div class="card-title px-6 pt-5 pb-3">— 玩家详情 —</div>
        <div class="px-6 pb-6">
          <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
            <div>
              <div class="text-depth-400 mb-1">角色名</div>
              <div class="text-jade-300 font-medium">{{ playerDetail.character?.name }}</div>
            </div>
            <div>
              <div class="text-depth-400 mb-1">用户名</div>
              <div class="text-depth-200">{{ playerDetail.user?.username }}</div>
            </div>
            <div>
              <div class="text-depth-400 mb-1">境界</div>
              <div class="text-depth-200">{{ playerDetail.character?.realm }} {{ playerDetail.character?.realmLevel }}重</div>
            </div>
            <div>
              <div class="text-depth-400 mb-1">战力</div>
              <div class="text-depth-200">{{ playerDetail.character?.totalPower?.toLocaleString() }}</div>
            </div>
            <div>
              <div class="text-depth-400 mb-1">灵石</div>
              <div class="text-gold-400">{{ playerDetail.character?.spiritStones?.toLocaleString() }}</div>
            </div>
            <div>
              <div class="text-depth-400 mb-1">仙玉</div>
              <div class="text-jade-400">{{ playerDetail.character?.jade }}</div>
            </div>
            <div>
              <div class="text-depth-400 mb-1">月卡</div>
              <div class="text-depth-200">{{ playerDetail.character?.cardType || '无' }}</div>
            </div>
            <div>
              <div class="text-depth-400 mb-1">累计消费</div>
              <div class="text-gold-400 font-mono">¥{{ playerDetail.totalSpent?.toLocaleString() || 0 }}</div>
            </div>
            <div>
              <div class="text-depth-400 mb-1">注册时间</div>
              <div class="text-depth-200">{{ formatDate(playerDetail.user?.createdAt) }}</div>
            </div>
            <div>
              <div class="text-depth-400 mb-1">订单数</div>
              <div class="text-depth-200">{{ playerDetail.orderCount }}</div>
            </div>
          </div>
          <div class="mt-4 pt-4 border-t border-white/[0.06] flex justify-end">
            <button class="btn-ghost btn-sm text-gold-400" @click="openResetPwdDialog(playerDetail.character)">
              重置密码
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ════════════════════════════════════════ -->
    <!-- Tab: Redeem 兑换码 -->
    <!-- ════════════════════════════════════════ -->
    <div v-if="activeTab === 'redeem'" class="space-y-6">
      <!-- Generate form -->
      <div class="card card-gold">
        <div class="card-title px-6 pt-5 pb-3">— 生成新仙令 —</div>
        <div class="px-6 pb-6 space-y-5">
          <div>
            <div class="flex items-center justify-between mb-2.5">
              <label class="text-xs text-depth-300 tracking-wider">奖励物品</label>
              <button class="btn-primary btn-sm" @click="addReward">+ 添加</button>
            </div>
            <div v-if="rewards.length === 0" class="text-center py-8 text-depth-500 text-xs tracking-wider rounded-lg border border-dashed border-white/[0.06]">
              暂无奖励，点击"添加"开始
            </div>
            <div v-for="(reward, i) in rewards" :key="i" class="card-section mb-2 rounded-lg p-3">
              <div class="flex items-center gap-2.5 flex-wrap">
                <select v-model="reward.type" class="input-field h-9 text-xs px-2 w-16" @change="onTypeChange(reward)">
                  <option v-for="rt in REWARD_TYPES" :key="rt.value" :value="rt.value">{{ rt.label }}</option>
                </select>
                <select v-model="reward.name" class="input-field h-9 text-xs px-2 min-w-[120px] flex-1" @change="onItemChange(reward)">
                  <option value="" disabled>选择物品</option>
                  <option v-for="item in getItemsForType(reward.type)" :key="item.name" :value="item.name">{{ item.name }}</option>
                </select>
                <select v-if="reward.type !== 'material' && reward.type !== 'item'" v-model="reward.quality" class="input-field h-9 text-xs px-2 w-16">
                  <option value="">品质</option>
                  <option v-for="q in QUALITIES" :key="q" :value="q">{{ q }}</option>
                </select>
                <div class="flex items-center gap-1.5 shrink-0">
                  <span class="text-[10px] text-depth-400">×</span>
                  <input v-model.number="reward.quantity" type="number" class="input-field h-9 text-xs px-2 w-16 text-center" min="1" />
                </div>
                <button class="w-7 h-7 flex items-center justify-center text-crimson-400/50 hover:text-crimson-400 rounded hover:bg-white/[0.05] transition-colors shrink-0" @click="removeReward(i)">
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-xs text-depth-300 tracking-wider mb-1.5">过期时间</label>
              <input v-model="expiresAt" type="date" class="input-field w-full h-10 px-3 text-sm" />
            </div>
            <div>
              <label class="block text-xs text-depth-300 tracking-wider mb-1.5">最大使用次数</label>
              <input v-model.number="maxUses" type="number" class="input-field w-full h-10 px-3 text-sm" min="1" max="999999" />
            </div>
          </div>

          <button class="btn-gold w-full h-11" :class="{ 'opacity-50': submitting }" @click="handleRedeemSubmit">
            <span v-if="submitting" class="flex items-center justify-center gap-2">
              <svg class="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10" stroke-dasharray="32" stroke-dashoffset="32" stroke-linecap="round"/></svg>
              生成中...
            </span>
            <span v-else class="tracking-widest">生 成 仙 令</span>
          </button>
        </div>
      </div>

      <!-- Codes list -->
      <div class="card card-jade">
        <div class="card-title px-6 pt-5 pb-3">— 已生成仙令 —</div>
        <div class="px-6 pb-6">
          <div v-if="loadingList" class="text-center py-10 text-depth-400 text-sm">加载中...</div>
          <div v-else-if="codes.length === 0" class="text-center py-10 text-depth-500 text-xs tracking-wider">暂无已生成的兑换码</div>
          <div v-else class="space-y-2">
            <div v-for="c in codes" :key="c._id"
              class="flex items-center gap-3 p-3 rounded-lg border border-white/[0.04] bg-depth-800/40 text-xs hover:border-white/[0.08] transition-colors">
              <div class="flex items-center gap-1.5 shrink-0">
                <span class="font-mono text-sm font-bold tracking-wider text-jade-300">{{ c.code }}</span>
                <button class="p-1 text-depth-400 hover:text-jade-300 transition-colors" @click="copyCode(c.code)" title="复制">
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                </button>
              </div>
              <span class="text-depth-500">|</span>
              <span class="text-depth-300 truncate flex-1" :title="rewardsSummary(c.rewards)">{{ rewardsSummary(c.rewards) }}</span>
              <span class="text-depth-500">|</span>
              <span class="text-depth-300 shrink-0 whitespace-nowrap">
                <span class="text-gold-400">{{ c.usedCount }}</span>/<span>{{ c.maxUses }}</span>
              </span>
              <span class="text-depth-500">|</span>
              <span class="text-depth-400 shrink-0 whitespace-nowrap" :class="{ 'text-crimson-400': new Date(c.expiresAt) < new Date() }">
                {{ formatDate(c.expiresAt) }}
              </span>
              <span v-if="new Date(c.expiresAt) < new Date()" class="px-1.5 py-0.5 rounded text-[9px] bg-crimson-400/10 text-crimson-400 shrink-0">过期</span>
              <span v-else-if="c.usedCount >= c.maxUses" class="px-1.5 py-0.5 rounded text-[9px] bg-depth-600/60 text-depth-400 shrink-0">已满</span>
              <span v-else class="px-1.5 py-0.5 rounded text-[9px] bg-jade-400/08 text-jade-300 shrink-0">有效</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ════════════════════════════════════════ -->
    <!-- Tab: Orders 订单记录 -->
    <!-- ════════════════════════════════════════ -->
    <div v-if="activeTab === 'orders'" class="space-y-4">
      <!-- Filters -->
      <div class="card">
        <div class="card-title px-6 pt-5 pb-3">— 订单过滤 —</div>
        <div class="px-6 pb-6">
          <div class="flex gap-3 flex-wrap items-end">
            <div class="flex-1 min-w-[150px]">
              <label class="block text-xs text-depth-400 mb-1">角色名</label>
              <input v-model="ordersFilter.characterName" type="text" class="input-field w-full h-9 text-xs px-2" placeholder="搜索角色" />
            </div>
            <div class="w-36">
              <label class="block text-xs text-depth-400 mb-1">开始日期</label>
              <input v-model="ordersFilter.dateFrom" type="date" class="input-field w-full h-9 text-xs px-2" />
            </div>
            <div class="w-36">
              <label class="block text-xs text-depth-400 mb-1">结束日期</label>
              <input v-model="ordersFilter.dateTo" type="date" class="input-field w-full h-9 text-xs px-2" />
            </div>
            <button class="btn-primary h-9 px-4 text-xs" @click="fetchOrders">查询</button>
          </div>
        </div>
      </div>

      <!-- List -->
      <div class="card">
        <div class="card-title px-6 pt-5 pb-3 flex items-center justify-between">
          <span>— 订单列表 —</span>
          <span class="text-xs text-depth-400">共 {{ ordersTotal }} 条</span>
        </div>
        <div class="px-6 pb-6">
          <div v-if="ordersLoading" class="text-center py-10 text-depth-400 text-sm">加载中...</div>
          <div v-else-if="orders.length === 0" class="text-center py-10 text-depth-500 text-xs">暂无订单</div>
          <div v-else class="overflow-x-auto">
            <table class="w-full text-xs">
              <thead>
                <tr class="text-depth-400 border-b border-white/[0.06]">
                  <th class="text-left py-2 pr-3 font-normal">时间</th>
                  <th class="text-left py-2 pr-3 font-normal">玩家</th>
                  <th class="text-left py-2 pr-3 font-normal">物品</th>
                  <th class="text-right py-2 pr-3 font-normal">操作人</th>
                  <th class="text-right py-2 font-normal">金额</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="o in orders" :key="o._id" class="border-b border-white/[0.02] hover:bg-white/[0.02]">
                  <td class="py-2.5 pr-3 text-depth-400 whitespace-nowrap">{{ formatDate(o.createdAt) }}</td>
                  <td class="py-2.5 pr-3 text-jade-300">{{ o.characterName }}</td>
                  <td class="py-2.5 pr-3 text-depth-300 max-w-[200px] truncate">
                    {{ o.items?.map((i: any) => `${i.name}×${i.quantity}`).join('、') || '-' }}
                  </td>
                  <td class="py-2.5 pr-3 text-depth-400 text-right">{{ o.operatorName }}</td>
                  <td class="py-2.5 text-right text-gold-400 font-mono">¥{{ o.totalPrice }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>

    <!-- ════════════════════════════════════════ -->
    <!-- Ban Dialog -->
    <!-- ════════════════════════════════════════ -->
    <Teleport to="body">
      <div v-if="showBanDialog" class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
        @click.self="showBanDialog = false">
        <div class="w-full max-w-md mx-4 rounded-lg border border-crimson-400/20 bg-depth-800/95 backdrop-blur-md">
          <div class="p-6">
            <h3 class="text-sm font-ink text-crimson-300 tracking-wider mb-4">封禁玩家</h3>
            <div class="text-xs text-depth-300 mb-4">
              确定要封禁 <span class="text-crimson-400 font-medium">{{ banTarget?.characterName }}</span> 吗？
            </div>
            <div class="mb-4">
              <label class="block text-xs text-depth-400 mb-1">封禁原因</label>
              <input v-model="banReason" type="text" class="input-field w-full h-10 px-3 text-sm" placeholder="违规操作" />
            </div>
            <div class="flex justify-end gap-3">
              <button class="btn-ghost px-4 py-2 text-xs text-depth-300" @click="showBanDialog = false">取消</button>
              <button class="px-4 py-2 text-xs rounded bg-crimson-500/20 text-crimson-300 border border-crimson-500/30 hover:bg-crimson-500/30 transition-colors" @click="confirmBan">确认封禁</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ════════════════════════════════════════ -->
    <!-- Reset Password Dialog -->
    <!-- ════════════════════════════════════════ -->
    <Teleport to="body">
      <div v-if="showResetPwdDialog" class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
        @click.self="showResetPwdDialog = false">
        <div class="w-full max-w-md mx-4 rounded-lg border border-gold-400/20 bg-depth-800/95 backdrop-blur-md">
          <div class="p-6">
            <h3 class="text-sm font-ink text-gold-300 tracking-wider mb-4">重置密码</h3>
            <div class="text-xs text-depth-300 mb-4">
              为 <span class="text-gold-400 font-medium">{{ resetPwdTarget?.name }}</span> 设置新密码
            </div>
            <div class="mb-3">
              <label class="block text-xs text-depth-400 mb-1">新密码</label>
              <input v-model="resetPwdValue" type="password" class="input-field w-full h-10 px-3 text-sm" placeholder="6-20位" />
            </div>
            <div class="mb-4">
              <label class="block text-xs text-depth-400 mb-1">确认密码</label>
              <input v-model="resetPwdConfirm" type="password" class="input-field w-full h-10 px-3 text-sm" placeholder="再次输入新密码" />
            </div>
            <div class="flex justify-end gap-3">
              <button class="btn-ghost px-4 py-2 text-xs text-depth-300" @click="showResetPwdDialog = false">取消</button>
              <button class="px-4 py-2 text-xs rounded bg-gold-500/15 text-gold-300 border border-gold-500/25 hover:bg-gold-500/25 transition-colors"
                :disabled="resetPwdSubmitting" @click="confirmResetPwd">
                {{ resetPwdSubmitting ? '重置中...' : '确认重置' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.card {
  @apply rounded-lg border border-white/[0.06] bg-depth-800/60;
}
.card-gold {
  border-color: rgba(212, 165, 116, 0.15);
}
.card-jade {
  border-color: rgba(110, 231, 183, 0.12);
}
.card-title {
  @apply text-xs tracking-wider text-depth-300;
}
.card-section {
  @apply bg-depth-800/60 border border-white/[0.04];
}
.btn-primary {
  @apply rounded bg-jade-500/15 text-jade-300 border border-jade-500/20 hover:bg-jade-500/25 transition-colors text-xs;
}
.btn-primary.btn-sm {
  @apply px-3 py-1.5;
}
.btn-gold {
  @apply rounded bg-gold-500/15 text-gold-300 border border-gold-500/20 hover:bg-gold-500/25 transition-colors;
}
.btn-ghost {
  @apply rounded bg-transparent border border-white/[0.08] hover:bg-white/[0.05] transition-colors text-xs;
}
.btn-ghost.btn-sm {
  @apply px-2 py-1;
}
.input-field {
  @apply rounded bg-depth-800 border border-white/[0.1] text-depth-200 placeholder-depth-500 focus:outline-none focus:border-jade-400/40 transition-colors;
}
</style>
