<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useCharacterStore } from '../stores/character'
import { useMonthlyCardStore } from '../stores/monthlyCard'
import { useUiStore } from '../stores/ui'
import {
  getBag, getSkills, getMyMarketListings, getMarketListings,
  listMarketItem, cancelMarketListing, buyMarketItem, getEquipment,
  getMarketInfo, expandMarketSlot
} from '../services/gameApi'
import { QUALITY_HEX, qualityTextStyle, affixTextStyle, getEquipImage, SLOT_PIECE_NAMES, QUALITIES, PILL_QUALITIES, ITEM_QUALITIES, MATERIAL_QUALITIES, computeEquipPower, getTierFromSet, tierBadgeStyle } from '../utils/constants'
import { formatNumber } from '../utils/format'
import ConfirmDialog from '../components/ConfirmDialog.vue'

const characterStore = useCharacterStore()
const char = computed(() => characterStore.character)
const monthlyCardStore = useMonthlyCardStore()
const ui = useUiStore()

const TAX_RATE = 0.05
const CARD_TAX_REDUCTION: Record<string, number> = {
  monthly: 0.20,
  quarterly: 0.50,
  yearly: 1.00,
}
const effectiveTaxRate = computed(() => {
  if (!monthlyCardStore.isActive || !monthlyCardStore.cardType) return TAX_RATE
  const reduction = CARD_TAX_REDUCTION[monthlyCardStore.cardType] || 0
  return Math.max(0, TAX_RATE * (1 - reduction))
})

const allEquipment = ref<any[]>([])
const equippedMap = computed(() => {
  const map: Record<number, any> = {}
  for (const eq of allEquipment.value) {
    if (eq.isEquipped) map[eq.equipSlot] = eq
  }
  return map
})

function getMarketEquipDiff(listing: any): number | null {
  const itemData = listing.itemData
  if (!itemData || itemData.equipSlot === undefined) return null
  const equipped = equippedMap.value[itemData.equipSlot]
  if (!equipped) return null
  return computeEquipPower(itemData) - computeEquipPower(equipped)
}

type TabName = 'browse' | 'list-item' | 'mine'
const activeTab = ref<TabName>('browse')

const ITEM_TYPE_LABELS: Record<string, string> = {
  equipment: '装备',
  skill: '功法',
  pill: '丹药',
  material: '材料',
  item: '道具',
}

// ── Browse ──
const listings = ref<any[]>([])
const totalListings = ref(0)
const totalPages = ref(1)
const currentPage = ref(1)
const browseLoading = ref(false)
const filterType = ref('all')
const filterQuality = ref('')
const searchQuery = ref('')
const sortBy = ref('newest')

const QUALITY_OPTIONS = [
  { value: '', label: '全部品质' },
  ...QUALITIES.map(q => ({ value: q, label: q })),
]

onMounted(() => {
  loadBrowse()
  loadMarketInfo()
  getEquipment().then(r => { allEquipment.value = r.data || [] }).catch(() => {})
})

async function loadBrowse() {
  browseLoading.value = true
  try {
    const params: any = { page: currentPage.value, pageSize: 20, sortBy: sortBy.value }
    if (filterType.value !== 'all') params.itemType = filterType.value
    if (filterQuality.value) params.quality = filterQuality.value
    if (searchQuery.value.trim()) params.search = searchQuery.value.trim()
    const res: any = await getMarketListings(params)
    const raw = res.data.listings || []
    listings.value = raw
    totalListings.value = res.data.total || 0
    totalPages.value = res.data.totalPages || 1
  } catch (e: any) {
    ui.showToast(e?.message || '加载坊市失败', 'error')
  } finally {
    browseLoading.value = false
  }
}

function onFilterChange() {
  currentPage.value = 1
  loadBrowse()
}

function goPage(page: number) {
  if (page < 1 || page > totalPages.value) return
  currentPage.value = page
  loadBrowse()
}

function isOwnListing(listing: any): boolean {
  return listing.isOwn === true
}

function getUnitPrice(listing: any): number {
  return listing.quantity > 1 ? Math.floor(listing.price / listing.quantity) : listing.price
}

// ── Buy ──
const showBuyModal = ref(false)
const buyListing = ref<any>(null)
const buyQuantity = ref(1)

function openBuyModal(listing: any) {
  buyListing.value = listing
  buyQuantity.value = 1
  showBuyModal.value = true
  document.body.style.overflow = 'hidden'
}

function closeBuyModal() {
  showBuyModal.value = false
  buyListing.value = null
  document.body.style.overflow = ''
}

const buyUnitPrice = computed(() => {
  if (!buyListing.value) return 0
  return getUnitPrice(buyListing.value)
})

const buyTotalPrice = computed(() => {
  if (!buyListing.value) return 0
  return buyUnitPrice.value * buyQuantity.value
})

async function confirmBuy() {
  if (!buyListing.value || buyQuantity.value < 1) return
  const listing = buyListing.value
  const qty = listing.itemType === 'equipment' ? 1 : buyQuantity.value
  closeBuyModal()
  buyConfirmListing.value = listing
  buyConfirmQty.value = qty
  showBuyConfirm.value = true
}

function handleBuyClick(listing: any) {
  if (listing.itemType === 'equipment' || listing.quantity <= 1) {
    // Show confirm dialog before buying
    buyConfirmListing.value = listing
    buyConfirmQty.value = 1
    showBuyConfirm.value = true
  } else {
    openBuyModal(listing)
  }
}

async function confirmBuyAction() {
  if (!buyConfirmListing.value) return
  buyConfirmLoading.value = true
  try {
    const res: any = await buyMarketItem(buyConfirmListing.value._id, buyConfirmQty.value)
    ui.showToast(`购买成功，花费${res.data.cost}灵石`, 'success')
    showBuyConfirm.value = false
    buyConfirmListing.value = null
    characterStore.fetchCharacter()
    loadBrowse()
  } catch (e: any) {
    ui.showToast(e?.message || '购买失败', 'error')
    showBuyConfirm.value = false
    buyConfirmListing.value = null
  } finally {
    buyConfirmLoading.value = false
  }
}

// ── List Item (backpack tab) ──
const backpackItems = ref<any[]>([])
const backpackType = ref<'all' | 'equipment' | 'skill' | 'pill' | 'material' | 'item'>('all')
const backpackLoading = ref(false)
const selectedBackpackItem = ref<any>(null)
const showListModal = ref(false)
const listPrice = ref(0)
const listQuantity = ref(1)
const listingLoading = ref(false)

const ITEM_FILTERS = [
  { value: 'all', label: '全部' },
  { value: 'equipment', label: '装备' },
  { value: 'skill', label: '功法' },
  { value: 'pill', label: '丹药' },
  { value: 'material', label: '材料' },
  { value: 'item', label: '道具' },
]

function sortByRarity(items: any[]): any[] {
  return [...items].sort((a, b) => {
    const qA = QUALITIES.indexOf(getBackpackItemQuality(a))
    const qB = QUALITIES.indexOf(getBackpackItemQuality(b))
    return (qB - qA) // higher rarity (higher index) first
  })
}

const filteredBackpack = computed(() => {
  let items = backpackItems.value
  if (backpackType.value !== 'all') items = items.filter(i => i._itemType === backpackType.value)
  return sortByRarity(items)
})

async function loadBackpack() {
  backpackLoading.value = true
  try {
    const items: any[] = []
    const [bagRes, skillsRes] = await Promise.all([getBag(), getSkills()])
    const bag = bagRes.data || {}
    const equippedIds: string[] = char.value?.equippedSkills || []

    // Equipment
    ;(bag.equipment || []).forEach((e: any) => {
      if (!e.isEquipped) {
        items.push({ ...e, _itemType: 'equipment', _itemId: e._id, _maxQty: 1 })
      }
    })

    // Skills
    ;(skillsRes.data?.skills || []).forEach((s: any) => {
      if (s.quantity > 0 && !equippedIds.includes(s._id)) {
        items.push({ ...s, _itemType: 'skill', _itemId: s._id, _maxQty: s.quantity })
      }
    })

    // Pills
    const pillInv = char.value?.pillInventory || {}
    const PILL_NAMES = ['突破丹', '疏经丹', '活血丹', '攻法丹', '防法丹', '龙涎丹', '浩元丹', '云虚丹', '玄清丹', '金鼎丹', '辟邪丹', '体力丹', '涅槃丹', '混元丹', '鸿蒙丹']
    PILL_NAMES.forEach(name => {
      const qty = pillInv[name] || 0
      if (qty > 0) {
        items.push({ name, _itemType: 'pill', _itemId: name, _maxQty: qty, quantity: qty })
      }
    })

    // Items (道具)
    const ITEM_NAMES = ['功法残卷', '天机密令', '挑战书', '仙界令牌', '灵泉', '异火']
    const bagMatInv = bag.materialInventory || {}
    ITEM_NAMES.forEach(name => {
      let qty = pillInv[name] || 0
      // 部分道具（如圣墟团本掉落）存储在 materialInventory 中
      qty += bagMatInv[name] || 0
      // 仙界令牌使用专用字段 heavenTokens（优先级最高）
      if (name === '仙界令牌') {
        const ht = char.value?.heavenTokens || 0
        qty = Math.max(qty, ht)
      }
      if (qty > 0) {
        items.push({ name, _itemType: 'item', _itemId: name, _maxQty: qty, quantity: qty })
      }
    })

    // Materials
    const carbon = char.value?.carbon || 0
    if (carbon > 0) {
      items.push({ name: '灵铁', _itemType: 'material', _itemId: '灵铁', _maxQty: carbon, quantity: carbon })
    }

    // 从 pillInventory + materialInventory 中找材料（草药/附魔材料等）
    // 合并两处数量，避免同种材料被重复/遗漏
    const pillNameSet = new Set(Object.keys(PILL_QUALITIES))
    const itemNameSet = new Set(Object.keys(ITEM_QUALITIES))
    const matQtyMap: Record<string, number> = {}
    for (const [name, qty] of Object.entries(pillInv)) {
      if (!pillNameSet.has(name) && !itemNameSet.has(name) && name !== '灵铁' && qty > 0) {
        matQtyMap[name] = (matQtyMap[name] || 0) + (qty as number)
      }
    }
    for (const [name, qty] of Object.entries(bagMatInv)) {
      if (!pillNameSet.has(name) && !itemNameSet.has(name) && name !== '灵铁' && qty > 0) {
        matQtyMap[name] = (matQtyMap[name] || 0) + (qty as number)
      }
    }
    for (const [name, totalQty] of Object.entries(matQtyMap)) {
      items.push({ name, _itemType: 'material', _itemId: name, _maxQty: totalQty, quantity: totalQty })
    }

    backpackItems.value = items
  } catch (e: any) {
    ui.showToast('加载背包失败', 'error')
  } finally {
    backpackLoading.value = false
  }
}

function openListFromBackpack(item: any) {
  selectedBackpackItem.value = item
  listQuantity.value = 1
  listPrice.value = getDefaultPrice(item)
  showListModal.value = true
  document.body.style.overflow = 'hidden'
}

function closeListModal() {
  showListModal.value = false
  selectedBackpackItem.value = null
  document.body.style.overflow = ''
}

function getDefaultPrice(item: any): number {
  const quality = item.quality || item.rarity
  if (quality) {
    const idx = QUALITIES.indexOf(quality)
    if (idx >= 0) return (idx + 1) * 50
  }
  return 100
}

const MAX_LISTING_PRICE = 999999

const totalListingPrice = computed(() => {
  if (!selectedBackpackItem.value || listPrice.value < 1) return 0
  const qty = selectedBackpackItem.value._itemType === 'equipment' ? 1 : listQuantity.value
  return listPrice.value * qty
})

const canConfirmListing = computed(() => {
  if (!selectedBackpackItem.value || listPrice.value < 1) return false
  if (totalListingPrice.value > MAX_LISTING_PRICE) return false
  if (selectedBackpackItem.value._itemType === 'equipment') return true
  return listQuantity.value >= 1 && listQuantity.value <= selectedBackpackItem.value._maxQty
})

const quantityInvalid = computed(() => {
  if (!selectedBackpackItem.value) return false
  if (selectedBackpackItem.value._itemType === 'equipment') return false
  return listQuantity.value > selectedBackpackItem.value._maxQty
})

async function confirmListing() {
  if (!canConfirmListing.value) return
  const item = selectedBackpackItem.value!
  listingLoading.value = true
  try {
    const qty = item._itemType === 'equipment' ? 1 : listQuantity.value
    const totalPrice = listPrice.value * qty
    await listMarketItem(item._itemType, item._itemId, totalPrice, qty)
    ui.showToast('上架成功', 'success')
    closeListModal()
    characterStore.fetchCharacter()
    if (activeTab.value === 'list-item') loadBackpack()
    if (activeTab.value === 'mine') loadMyListings()
  } catch (e: any) {
    ui.showToast(e?.message || '上架失败', 'error')
  } finally {
    listingLoading.value = false
  }
}

// ── My Listings ──
const myListings = ref<any[]>([])
const myListingsLoading = ref(false)

// ── Market Info (slots, daily limit) ──
const marketInfo = ref<any>(null)
const marketInfoLoading = ref(false)
const showExpandModal = ref(false)
const expandLoading = ref(false)
const showBuyConfirm = ref(false)
const buyConfirmListing = ref<any>(null)
const buyConfirmQty = ref(1)
const buyConfirmLoading = ref(false)
const showExpandConfirm = ref(false)
const expandConfirmLoading = ref(false)

const expandStonesCost = computed(() => {
  const count = marketInfo.value?.marketExpandCount || 0
  return count < 10 ? (count + 1) * 500 : 0
})
const expandCarbonCost = computed(() => {
  const count = marketInfo.value?.marketExpandCount || 0
  return count < 10 ? (count + 1) * 10 : 0
})
const expandJadeCost = computed(() => {
  const count = marketInfo.value?.marketExpandCount || 0
  return count >= 10 ? (count - 9) * 1 : 0
})
const canExpand = computed(() => {
  if (!marketInfo.value) return false
  return marketInfo.value.marketSlots < marketInfo.value.maxSlots
})
async function loadMarketInfo() {
  marketInfoLoading.value = true
  try {
    const res: any = await getMarketInfo()
    marketInfo.value = res.data
  } catch (e: any) {
    // silent
  } finally {
    marketInfoLoading.value = false
  }
}

function openExpandModal() {
  showExpandModal.value = true
  document.body.style.overflow = 'hidden'
}

function closeExpandModal() {
  showExpandModal.value = false
  document.body.style.overflow = ''
}

function confirmExpand() {
  closeExpandModal()
  showExpandConfirm.value = true
}

async function doExpandSlot() {
  expandConfirmLoading.value = true
  try {
    await expandMarketSlot()
    ui.showToast('货架扩展成功！', 'success')
    showExpandConfirm.value = false
    characterStore.fetchCharacter()
    await loadMarketInfo()
    loadMyListings()
  } catch (e: any) {
    ui.showToast(e?.message || '扩展失败', 'error')
  } finally {
    expandConfirmLoading.value = false
  }
}

async function loadMyListings() {
  myListingsLoading.value = true
  try {
    const res: any = await getMyMarketListings()
    myListings.value = res.data || []
  } catch (e: any) {
    ui.showToast(e?.message || '加载失败', 'error')
  } finally {
    myListingsLoading.value = false
  }
}

async function handleCancel(listingId: string) {
  try {
    await cancelMarketListing(listingId)
    ui.showToast('已下架', 'success')
    loadMyListings()
  } catch (e: any) {
    ui.showToast(e?.message || '下架失败', 'error')
  }
}

// ── Listing Detail ──
const showListingDetail = ref(false)
const detailListing = ref<any>(null)

function openListingDetail(listing: any) {
  detailListing.value = listing
  showListingDetail.value = true
  document.body.style.overflow = 'hidden'
}

function closeListingDetail() {
  showListingDetail.value = false
  detailListing.value = null
  document.body.style.overflow = ''
}

function formatAffixName(type: string): string {
  const map: Record<string, string> = {
    attack: '普攻伤害', skill: '技能伤害', defense: '防御',
    hp: '气血上限', dodge: '闪避',
    critRate: '暴击率', critDmg: '暴击伤害',
    crit_rate: '暴击率', crit_dmg: '暴击伤害',
    lifeSteal: '生命偷取', controlImmune: '免疫控制',
    block: '格挡', thorns: '反震', penetrate: '穿透', healAmplify: '治疗加深',
    '气血': '气血上限', '防御力': '防御', '攻速': '攻击速度',
  }
  return map[type] || type
}

function formatBaseAttrValue(key: string, value: number): string {
  if (key === 'dodge') return Math.round(value * 100) + '%'
  return String(value)
}

function getSlotName(listing: any): string {
  const d = listing.itemData
  if (!d || !d.equipSlot && d.equipSlot !== 0) return ''
  return SLOT_PIECE_NAMES[d.equipSlot] || d.slotName || ''
}

// ── Display helpers ──
function getItemName(listing: any): string {
  if (listing.itemData?.itemName) return listing.itemData.itemName
  if (listing.itemData?.setName) {
    const set = listing.itemData.setName
    const slot = listing.itemData.slotName
    if (slot) return set.replace('套装', '') + slot
    return set
  }
  return listing.itemData?.skillName || listing.itemData?.pillName || listing.itemData?.materialName || listing.itemData?.itemName || listing.setName || listing.skillName || listing.name || '未知'
}

function getItemQuality(listing: any): string {
  return listing.itemData?.quality || listing.itemData?.rarity || listing.quality || listing.rarity || PILL_QUALITIES[listing.itemData?.pillName || listing.itemData?.name || listing.name || ''] || ITEM_QUALITIES[listing.itemData?.itemName || listing.itemData?.name || listing.name || ''] || MATERIAL_QUALITIES[listing.itemData?.materialName || listing.itemData?.name || listing.name || ''] || ''
}

function getItemColor(listing: any): string {
  const q = getItemQuality(listing)
  if (q && QUALITY_HEX[q]) return QUALITY_HEX[q]
  if (listing.itemType === 'pill') return '#6ee7b7'
  if (listing.itemType === 'item') return '#eab308'
  if (listing.itemType === 'material') return '#d4a574'
  return 'rgba(var(--color-overlay-rgb), 0.15)'
}

function getItemEnhance(listing: any): number {
  return listing.itemData?.enhanceLevel || listing.enhanceLevel || 0
}

function getBackpackItemDisplayName(item: any): string {
  if (item.itemName) return item.itemName
  if (item.setName && item.slotName) return item.setName.replace('套装', '') + item.slotName
  return item.setName || item.skillName || item.name || '未知'
}

function getBackpackItemQuality(item: any): string {
  return item.quality || item.rarity || PILL_QUALITIES[item.name] || ITEM_QUALITIES[item.name] || MATERIAL_QUALITIES[item.name] || ''
}

function getBackpackItemColor(item: any): string {
  const q = getBackpackItemQuality(item)
  if (q && QUALITY_HEX[q]) return QUALITY_HEX[q]
  if (item._itemType === 'pill') return '#6ee7b7'
  if (item._itemType === 'material') return '#d4a574'
  if (item._itemType === 'item') return '#eab308'
  return 'rgba(var(--color-overlay-rgb), 0.15)'
}

function getBackpackItemTypeLabel(item: any): string {
  return ITEM_TYPE_LABELS[item._itemType] || '未知'
}

function statusLabel(status: string): string {
  switch (status) {
    case 'active': return '出售中'
    case 'sold': return '已售出'
    case 'cancelled': return '已下架'
    default: return status
  }
}

function statusColor(status: string): string {
  switch (status) {
    case 'active': return 'text-jade-400'
    case 'sold': return 'text-depth-400'
    case 'cancelled': return 'text-crimson-400'
    default: return 'text-depth-400'
  }
}

function typeDisplayClass(type: string): string {
  switch (type) {
    case 'equipment': return 'text-gold-400'
    case 'skill': return 'text-jade-400'
    case 'pill': return 'text-blue-400'
    case 'material': return 'text-purple-400'
    case 'item': return 'text-yellow-400'
    default: return ''
  }
}

function onTabChange(tab: TabName) {
  activeTab.value = tab
  if (tab === 'browse') loadBrowse()
  else if (tab === 'list-item') loadBackpack()
  else if (tab === 'mine') {
    loadMyListings()
    loadMarketInfo()
  }
}

function qualityBorderGlow(quality: string): string {
  if (!quality || quality === '白色') return 'rgba(var(--color-overlay-rgb), 0.03)'
  return QUALITY_HEX[quality] || 'rgba(var(--color-overlay-rgb), 0.03)'
}
</script>

<template>
  <div class="market-page min-h-screen">
    <!-- ═══ Header ═══ -->
    <div class="market-header">
      <div class="header-deco-line"></div>
      <div class="header-content">
        <h1 class="market-title">坊 市</h1>
        <p class="market-subtitle">仙家集市 · 诸宝汇聚 · 有缘者得</p>
      </div>
      <div class="header-deco-line"></div>
    </div>

    <!-- ═══ Tabs ═══ -->
    <div class="market-tabs">
      <button class="market-tab" :class="{ active: activeTab === 'browse' }" @click="onTabChange('browse')">
        <span>浏览坊市</span>
        <div class="tab-underline"></div>
      </button>
      <button class="market-tab" :class="{ active: activeTab === 'list-item' }" @click="onTabChange('list-item')">
        <span>物品上架</span>
        <div class="tab-underline"></div>
      </button>
      <button class="market-tab" :class="{ active: activeTab === 'mine' }" @click="onTabChange('mine')">
        <span>我的上架</span>
        <div class="tab-underline"></div>
      </button>
    </div>

    <!-- ════════════════════════ 浏览坊市 Tab ════════════════════════ -->
    <template v-if="activeTab === 'browse'">
      <div class="filter-panel">
        <div class="filter-row">
          <div class="filter-group">
            <label class="filter-label">类 型</label>
            <select v-model="filterType" @change="onFilterChange" class="filter-select">
              <option value="all">全部</option>
              <option v-for="(label, val) in ITEM_TYPE_LABELS" :key="val" :value="val">{{ label }}</option>
            </select>
          </div>
          <div class="filter-group">
            <label class="filter-label">品 质</label>
            <select v-model="filterQuality" @change="onFilterChange" class="filter-select">
              <option v-for="opt in QUALITY_OPTIONS" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
          </div>
          <div class="filter-group">
            <label class="filter-label">排 序</label>
            <select v-model="sortBy" @change="onFilterChange" class="filter-select">
              <option value="newest">最新上架</option>
              <option value="price_asc">最低价格</option>
              <option value="price_desc">最高价格</option>
            </select>
          </div>
          <div class="filter-group filter-search-group">
            <label class="filter-label">搜 索</label>
            <input v-model="searchQuery" type="text" placeholder="物品名 / 卖家..." class="filter-input" @keyup.enter="onFilterChange" />
          </div>
          <button class="filter-search-btn" @click="onFilterChange">查 询</button>
          <button class="filter-search-btn" @click="onFilterChange">刷 新</button>
        </div>
      </div>

      <div v-if="browseLoading" class="state-container">
        <div class="loading-ring"><div class="loading-ring-inner"></div></div>
        <p class="state-text">正在探寻坊市...</p>
      </div>

      <div v-else-if="listings.length === 0" class="state-container">
        <div class="empty-scroll-icon"><span class="empty-icon-symbol">卷</span></div>
        <p class="state-text">坊市空空如也，尚无货物</p>
        <p class="state-subtext">仙子稍后再来或许有缘</p>
      </div>

      <!-- Browse listing rows -->
      <div v-else class="browse-list">
        <div v-for="listing in listings" :key="listing._id" class="browse-row" @click="openListingDetail(listing)">
          <!-- Square card -->
          <div class="browse-card-square bg-cover bg-center"
            :style="{
              border: '2px solid ' + getItemColor(listing),
              backgroundImage: listing.itemType === 'skill' ? 'url(/img/gongfa.png)' : 'url(' + getEquipImage(getItemName(listing)) + ')',
              backgroundColor: 'rgba(var(--color-overlay-rgb), 0.02)',
            }">
            <div v-if="getItemEnhance(listing) > 0" class="absolute top-0.5 right-0.5 text-[7px] font-bold text-gold-400 bg-depth-900/80 px-1 rounded border border-gold-400/20 leading-tight z-10">+{{ getItemEnhance(listing) }}</div>
            <span v-if="listing.itemType === 'equipment' && getTierFromSet(listing.itemData?.setName)"
                  class="absolute top-0 left-0 text-[7px] font-bold px-1 py-[1px] rounded-br z-10 leading-none"
                  :style="tierBadgeStyle(getTierFromSet(listing.itemData?.setName)!)">T{{ getTierFromSet(listing.itemData?.setName) }}</span>
            <span class="absolute bottom-0 left-0 right-0 text-center text-[10px] font-bold leading-tight truncate px-1 pb-0.5" :style="getItemQuality(listing) ? qualityTextStyle(getItemQuality(listing)) : { color: '#d1d5db' }">
              {{ getItemName(listing) }}
            </span>
          </div>
          <!-- Info row -->
          <div class="browse-info">
            <div class="browse-info-col">
              <div class="browse-info-item">
                <span class="browse-info-lbl">数量</span>
                <span class="browse-info-val">{{ listing.quantity }}</span>
              </div>
              <div class="browse-info-item">
                <span class="browse-info-lbl">卖家</span>
                <span class="browse-info-val">{{ listing.sellerName }}</span>
              </div>
            </div>
            <div class="browse-info-divider"></div>
            <div class="browse-info-col">
              <div class="browse-info-item">
                <span class="browse-info-lbl">单价</span>
                <span class="browse-info-val text-gold-400">{{ formatNumber(getUnitPrice(listing)) }}</span>
              </div>
              <div class="browse-info-item">
                <span class="browse-info-lbl">总价</span>
                <span class="browse-info-val text-gold-400">{{ formatNumber(listing.price) }}</span>
              </div>
            </div>
          </div>
          <!-- Buy button -->
          <div class="browse-action">
            <button v-if="!isOwnListing(listing)" class="buy-btn" @click.stop="handleBuyClick(listing)">
              购买
            </button>
            <span v-else class="self-tag" @click.stop>我的</span>
          </div>
        </div>
      </div>

      <div v-if="totalPages > 1" class="pagination">
        <button class="page-btn" :class="{ disabled: currentPage <= 1 }" :disabled="currentPage <= 1" @click="goPage(currentPage - 1)">〈 上一页</button>
        <div class="page-numbers">
          <button v-for="p in totalPages" :key="p" class="page-num" :class="{ current: p === currentPage }" @click="goPage(p)">{{ p }}</button>
        </div>
        <button class="page-btn" :class="{ disabled: currentPage >= totalPages }" :disabled="currentPage >= totalPages" @click="goPage(currentPage + 1)">下一页 〉</button>
      </div>
    </template>

    <!-- ════════════════════════ 物品上架 Tab ════════════════════════ -->
    <template v-if="activeTab === 'list-item'">

      <!-- Type filter -->
      <div class="backpack-type-filter">
        <button v-for="f in ITEM_FILTERS" :key="f.value"
          class="bp-type-btn" :class="{ active: backpackType === f.value }"
          @click="backpackType = f.value as any">
          {{ f.label }}
        </button>
      </div>

      <div v-if="backpackLoading" class="state-container">
        <div class="loading-ring"><div class="loading-ring-inner"></div></div>
        <p class="state-text">加载背包...</p>
      </div>

      <div v-else-if="filteredBackpack.length === 0" class="state-container">
        <div class="empty-scroll-icon"><span class="empty-icon-symbol">匣</span></div>
        <p class="state-text">背包中没有可上架的物品</p>
        <p class="state-subtext">先去探索获取宝物吧</p>
      </div>

      <div v-else class="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 gap-1">
        <div v-for="(item, idx) in filteredBackpack" :key="idx"
          class="bp-card"
          :style="{
            '--q-color': getBackpackItemQuality(item) ? QUALITY_HEX[getBackpackItemQuality(item)] : 'transparent',
          }"
          @click="openListFromBackpack(item)">
          <div class="bp-card-square bg-cover bg-center"
            :style="{
              border: '2px solid ' + getBackpackItemColor(item),
              backgroundImage: item._itemType === 'skill' ? 'url(/img/gongfa.png)' : 'url(' + getEquipImage(getBackpackItemDisplayName(item)) + ')',
              backgroundColor: 'rgba(var(--color-overlay-rgb), 0.02)',
            }">
            <span v-if="item._itemType !== 'equipment' && item._maxQty > 1"
              class="bp-card-qty-badge">{{ item._maxQty }}</span>
            <div v-if="getItemEnhance(item) > 0"
              class="absolute top-0.5 right-0.5 text-[7px] font-bold text-gold-400 bg-depth-900/80 px-1 rounded border border-gold-400/20 leading-tight z-10">+{{ getItemEnhance(item) }}</div>
            <span v-if="item._itemType === 'equipment' && getTierFromSet(item.setName)"
                  class="absolute top-0 left-0 text-[7px] font-bold px-1 py-[1px] rounded-br z-10 leading-none"
                  :style="tierBadgeStyle(getTierFromSet(item.setName)!)">T{{ getTierFromSet(item.setName) }}</span>
            <span class="absolute bottom-0 left-0 right-0 text-center text-[10px] font-bold leading-tight truncate px-1 pb-0.5" :style="getBackpackItemQuality(item) ? qualityTextStyle(getBackpackItemQuality(item)) : { color: '#d1d5db' }">
              {{ getBackpackItemDisplayName(item) }}
            </span>
          </div>
        </div>
      </div>
    </template>

    <!-- ════════════════════════ 我的上架 Tab ════════════════════════ -->
    <template v-if="activeTab === 'mine'">

      <!-- Shelf capacity bar -->
      <div class="shelf-status-bar">
        <div class="shelf-status-left">
          <span class="shelf-status-icon">︙</span>
          <span class="shelf-status-label">货架</span>
          <span class="shelf-status-value" :class="{ 'text-crimson-400': marketInfo && marketInfo.activeListings >= marketInfo.marketSlots }">
            {{ marketInfo?.activeListings ?? '?' }} / {{ marketInfo?.marketSlots ?? '?' }}
          </span>
        </div>
        <div class="shelf-status-right">
          <button v-if="canExpand" class="expand-slot-btn" @click="openExpandModal">扩展货架</button>
          <span v-else class="slots-full-badge">已满</span>
        </div>
      </div>

      <div v-if="myListingsLoading" class="state-container">
        <div class="loading-ring"><div class="loading-ring-inner"></div></div>
        <p class="state-text">加载中...</p>
      </div>

      <div v-else-if="myListings.length === 0" class="state-container">
        <div class="empty-scroll-icon"><span class="empty-icon-symbol">匣</span></div>
        <p class="state-text">尚未上架任何物品</p>
        <p class="state-subtext">点击上方按钮，将你的宝物置于坊市</p>
      </div>

      <div v-else class="browse-list">
        <div v-for="listing in myListings" :key="listing._id" class="browse-row">
          <!-- Square card -->
          <div class="browse-card-square bg-cover bg-center"
            :style="{
              border: '2px solid ' + getItemColor(listing),
              backgroundImage: listing.itemType === 'skill' ? 'url(/img/gongfa.png)' : 'url(' + getEquipImage(getItemName(listing)) + ')',
              backgroundColor: 'rgba(var(--color-overlay-rgb), 0.02)',
            }">
            <div v-if="getItemEnhance(listing) > 0" class="absolute top-0.5 right-0.5 text-[7px] font-bold text-gold-400 bg-depth-900/80 px-1 rounded border border-gold-400/20 leading-tight z-10">+{{ getItemEnhance(listing) }}</div>
            <span v-if="listing.itemType === 'equipment' && getTierFromSet(listing.itemData?.setName)"
                  class="absolute top-0 left-0 text-[7px] font-bold px-1 py-[1px] rounded-br z-10 leading-none"
                  :style="tierBadgeStyle(getTierFromSet(listing.itemData?.setName)!)">T{{ getTierFromSet(listing.itemData?.setName) }}</span>
            <span class="absolute bottom-0 left-0 right-0 text-center text-[10px] font-bold leading-tight truncate px-1 pb-0.5" :style="getItemQuality(listing) ? qualityTextStyle(getItemQuality(listing)) : { color: '#d1d5db' }">
              {{ getItemName(listing) }}
            </span>
          </div>
          <!-- Info row -->
          <div class="browse-info">
            <div class="browse-info-col">
              <div class="browse-info-item">
                <span class="browse-info-lbl">数量</span>
                <span class="browse-info-val">{{ listing.quantity }}</span>
              </div>
              <div class="browse-info-item">
                <span class="browse-info-lbl">总价</span>
                <span class="browse-info-val text-gold-400">{{ formatNumber(listing.price) }}</span>
              </div>
            </div>
            <div class="browse-info-divider"></div>
            <div class="browse-info-col">
              <div class="browse-info-item">
                <span class="browse-info-lbl">单价</span>
                <span class="browse-info-val text-gold-400">{{ formatNumber(getUnitPrice(listing)) }}</span>
              </div>
              <div class="browse-info-item">
                <span class="browse-info-lbl">状态</span>
                <span class="browse-info-val text-jade-400">出售中</span>
              </div>
            </div>
          </div>
          <!-- Cancel button -->
          <div class="browse-action">
            <button class="cancel-btn" @click="handleCancel(listing._id)">下 架</button>
          </div>
        </div>
      </div>
    </template>

    <!-- ════════════════════════ Listing Modal ════════════════════════ -->
    <Teleport to="body">
      <div v-if="showListModal" class="modal-overlay">
        <div class="modal-backdrop" @click="closeListModal"></div>
        <div class="modal-panel">
          <div class="modal-header">
            <div class="modal-header-deco"></div>
            <h2 class="modal-title">上架物品</h2>
            <p class="modal-subtitle">将你的宝物陈列于坊市</p>
            <button class="modal-close" @click="closeListModal">✕</button>
          </div>

          <div class="modal-body">
            <!-- Item preview -->
            <div v-if="selectedBackpackItem" class="modal-section">
              <div class="modal-step-label"><span class="step-num">壹</span><span>选择物品</span></div>
              <div class="selected-preview">
                <div class="flex items-center gap-3">
                  <div class="w-[40px] h-[40px] rounded overflow-hidden border border-dashed border-white/[0.12] flex items-center justify-center bg-white/[0.02] relative shrink-0">
                    <img :src="getEquipImage(getBackpackItemDisplayName(selectedBackpackItem))" class="absolute inset-0 w-full h-full object-cover" alt="" />
                    <span v-if="selectedBackpackItem._itemType === 'equipment' && getTierFromSet(selectedBackpackItem.setName)"
                          class="absolute top-0 left-0 text-[7px] font-bold px-1 py-[1px] rounded-br z-10 leading-none"
                          :style="tierBadgeStyle(getTierFromSet(selectedBackpackItem.setName)!)">T{{ getTierFromSet(selectedBackpackItem.setName) }}</span>
                  </div>
                  <div class="min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="preview-type-badge" :class="typeDisplayClass(selectedBackpackItem._itemType)">
                        {{ getBackpackItemTypeLabel(selectedBackpackItem) }}
                      </span>
                      <span class="preview-name truncate" :style="getBackpackItemQuality(selectedBackpackItem) ? qualityTextStyle(getBackpackItemQuality(selectedBackpackItem)) : {}">
                        {{ getBackpackItemDisplayName(selectedBackpackItem) }}
                      </span>
                      <span v-if="getItemEnhance(selectedBackpackItem) > 0" class="text-[10px] font-bold text-gold-400 bg-depth-800/90 px-1.5 rounded border border-gold-400/20 leading-tight">+{{ getItemEnhance(selectedBackpackItem) }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Price & Quantity -->
            <div v-if="selectedBackpackItem" class="modal-section">
              <div class="modal-step-label"><span class="step-num">贰</span><span>设定价格与数量</span></div>

              <div v-if="selectedBackpackItem._itemType !== 'equipment'" class="form-row">
                <label class="form-label">上架数量</label>
                <div class="qty-control">
                  <button class="qty-btn" @click="listQuantity = Math.max(1, listQuantity - 1)">−</button>
                  <input v-model.number="listQuantity" type="number" class="qty-input" :max="selectedBackpackItem._maxQty" min="1" />
                  <button class="qty-btn" @click="listQuantity = Math.min(selectedBackpackItem._maxQty, listQuantity + 1)">＋</button>
                  <span class="qty-max">背包拥有数量:{{ selectedBackpackItem._maxQty }}</span>
                </div>
                <p v-if="quantityInvalid" class="form-error">数量超出背包拥有量！</p>
              </div>

              <div class="form-row">
                <label class="form-label">单价（灵石）</label>
                <input v-model.number="listPrice" type="number" class="price-input" placeholder="输入单价" min="1" />
                <p v-if="listPrice > 0 && listQuantity > 0" class="form-hint">
                  总价 {{ formatNumber(listPrice * (selectedBackpackItem._itemType === 'equipment' ? 1 : listQuantity)) }} 灵石
                </p>
              </div>

              <div v-if="listPrice > 0" class="fee-display">
                <div v-if="selectedBackpackItem._itemType !== 'equipment'" class="fee-row">
                  <span>数量</span>
                  <span class="fee-value text-depth-300">{{ listQuantity }} 件</span>
                </div>
                <div class="fee-row">
                  <span>总价</span>
                  <span class="fee-value text-gold-400">{{ formatNumber(totalListingPrice) }} 灵石</span>
                </div>
                <div class="fee-row">
                  <span>手续费{{ effectiveTaxRate > 0 ? ` (${(effectiveTaxRate * 100).toFixed(effectiveTaxRate < 0.01 ? 0 : effectiveTaxRate < 0.03 ? 1 : 0)}%)` : '' }}</span>
                  <span class="fee-value" :class="effectiveTaxRate > 0 ? 'text-crimson-400' : 'text-jade-400'">
                    {{ effectiveTaxRate > 0 ? formatNumber(Math.floor(totalListingPrice * effectiveTaxRate)) + ' 灵石' : '免手续费' }}
                  </span>
                </div>
                <div class="fee-row">
                  <span>实际收入</span>
                  <span class="fee-value text-jade-400">{{ formatNumber(totalListingPrice - Math.floor(totalListingPrice * effectiveTaxRate)) }} 灵石</span>
                </div>
                <p v-if="totalListingPrice > MAX_LISTING_PRICE" class="form-error">
                  总价超过上限（{{ formatNumber(MAX_LISTING_PRICE) }} 灵石）
                </p>
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <button class="btn-secondary" @click="closeListModal">取 消</button>
            <button class="btn-primary" :disabled="!canConfirmListing || listingLoading" @click="confirmListing">
              {{ listingLoading ? '上架中...' : '确认上架' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ═══════ Listing Detail Popup ═══════ -->
    <Teleport to="body">
      <div v-if="showListingDetail && detailListing" class="modal-overlay" @click.self="closeListingDetail">
        <div class="modal-backdrop" @click="closeListingDetail"></div>
        <div class="detail-panel">
          <div class="detail-header">
            <div class="modal-header-deco"></div>
            <span class="detail-header-title">物品信息</span>
            <span class="detail-close" @click="closeListingDetail">✕</span>
          </div>
          <div class="detail-body">
            <!-- Equipment -->
            <template v-if="detailListing.itemType === 'equipment'">
              <div class="flex items-center gap-3 mb-3">
                <div class="w-[52px] h-[52px] rounded overflow-hidden border border-dashed border-white/[0.12] flex items-center justify-center bg-white/[0.02] relative shrink-0">
                  <img :src="getEquipImage(getItemName(detailListing))" class="absolute inset-0 w-full h-full object-cover" alt="" />
                  <span v-if="detailListing.itemType === 'equipment' && getTierFromSet(detailListing.itemData?.setName)"
                        class="absolute top-0 left-0 text-[8px] font-bold px-1 py-[1px] rounded-br z-10 leading-none"
                        :style="tierBadgeStyle(getTierFromSet(detailListing.itemData?.setName)!)">T{{ getTierFromSet(detailListing.itemData?.setName) }}</span>
                </div>
                <div class="min-w-0">
                  <h3 class="text-sm font-bold" :style="getItemQuality(detailListing) ? qualityTextStyle(getItemQuality(detailListing)) : {}">
                    {{ getItemName(detailListing) }}
                    <span v-if="getItemEnhance(detailListing) > 0" class="text-[10px] font-bold text-gold-400 bg-depth-800/90 px-1.5 rounded border border-gold-400/20 ml-1.5">+{{ getItemEnhance(detailListing) }}</span>
                  </h3>
                  <div class="text-[10px] text-depth-400 mt-0.5">{{ getSlotName(detailListing) }}</div>
                  <div class="flex items-center gap-1.5 mt-1">
                    <span class="text-[9px] text-depth-500">战力</span>
                    <span class="text-[11px] font-bold text-gold-400">{{ computeEquipPower(detailListing.itemData) }}</span>
                    <span v-if="getMarketEquipDiff(detailListing) !== null"
                          class="text-[10px] font-bold flex items-center gap-0.5"
                          :class="(getMarketEquipDiff(detailListing) || 0) > 0 ? 'text-jade-400' : 'text-crimson-400'">
                      {{ (getMarketEquipDiff(detailListing) || 0) > 0 ? '▲' : '▼' }}
                      {{ Math.abs(getMarketEquipDiff(detailListing) || 0) }}
                    </span>
                  </div>
                </div>
              </div>
              <!-- Base Attributes -->
              <div class="detail-section">
                <div class="detail-section-title">基础属性</div>
                <div class="detail-attr-grid">
                  <div v-for="attr in ['attack', 'skill', 'defense', 'hp', 'dodge']" :key="attr">
                    <div v-if="detailListing.itemData?.baseAttr?.[attr] > 0" class="detail-attr-row">
                      <span class="text-depth-400">{{ formatAffixName(attr) }}</span>
                      <span class="font-bold" :class="attr === 'attack' ? 'text-orange-400' : attr === 'skill' ? 'text-yellow-400' : attr === 'defense' ? 'text-depth-100' : attr === 'hp' ? 'text-crimson-400' : 'text-jade-400'">
                        +{{ formatBaseAttrValue(attr, detailListing.itemData.baseAttr[attr]) }}
                      </span>
                    </div>
                  </div>
                  <div v-if="!detailListing.itemData?.baseAttr?.attack && !detailListing.itemData?.baseAttr?.skill && !detailListing.itemData?.baseAttr?.defense && !detailListing.itemData?.baseAttr?.hp && !detailListing.itemData?.baseAttr?.dodge"
                    class="text-xs text-depth-500">无基础属性</div>
                </div>
              </div>
              <!-- Affixes -->
              <div v-if="detailListing.itemData?.affixes?.length" class="detail-section">
                <div class="detail-section-title">随机词条</div>
                <div class="detail-affix-list">
                  <div v-for="(affix, i) in detailListing.itemData.affixes" :key="i" class="detail-affix-row">
                    <span class="text-depth-400">{{ formatAffixName(affix.type) }}</span>
                    <span class="font-bold" :style="affixTextStyle(affix.value)">+{{ affix.value }}{{ affix.type === '暴击率' || affix.type === '暴击伤害' || affix.type === '攻击速度' || affix.type === '闪避' || affix.type === '生命偷取' || affix.type === '免疫控制' || affix.type === '格挡' || affix.type === '反震' || affix.type === '穿透' || affix.type === '治疗加深' ? '%' : '' }}</span>
                  </div>
                </div>
              </div>
            </template>

            <!-- Skill -->
            <template v-else-if="detailListing.itemType === 'skill'">
              <div class="detail-icon-wrap" :style="{ borderColor: getItemColor(detailListing), background: getItemColor(detailListing) + '18' }">
                <span class="text-2xl">📜</span>
              </div>
              <div class="detail-name-row">
                <h3 class="detail-name" :style="getItemQuality(detailListing) ? qualityTextStyle(getItemQuality(detailListing)) : {}">{{ getItemName(detailListing) }}</h3>
              </div>
              <div class="detail-tags">
                <span class="detail-tag-quality" :style="{ borderColor: getItemColor(detailListing) + '44', background: getItemColor(detailListing) + '18' }">
                  <span :style="getItemQuality(detailListing) ? qualityTextStyle(getItemQuality(detailListing)) : {}">{{ getItemQuality(detailListing) }}</span>
                </span>
                <span class="detail-tag-default">功法</span>
              </div>
              <div class="detail-section">
                <div class="detail-section-title">功法介绍</div>
                <div class="text-xs text-depth-300 leading-relaxed">{{ detailListing.itemData?.description || '暂无描述' }}</div>
              </div>
            </template>

            <!-- Pill -->
            <template v-else-if="detailListing.itemType === 'pill'">
              <div class="detail-icon-wrap" :style="{ borderColor: getItemColor(detailListing), background: getItemColor(detailListing) + '18' }">
                <span class="text-2xl">💊</span>
              </div>
              <div class="detail-name-row">
                <h3 class="detail-name" :style="{ color: getItemColor(detailListing) }">{{ getItemName(detailListing) }}</h3>
              </div>
              <div class="detail-tags">
                <span class="detail-tag-quality" :style="{ borderColor: getItemColor(detailListing) + '44', background: getItemColor(detailListing) + '18' }">丹药</span>
                <span class="detail-tag-default">×{{ detailListing.quantity }}</span>
              </div>
              <div class="detail-section">
                <div class="detail-section-title">丹药信息</div>
                <div class="text-xs text-depth-400 leading-relaxed">{{ detailListing.itemData?.description || '暂无描述' }}</div>
              </div>
            </template>

            <!-- Material -->
            <template v-else>
              <div class="detail-icon-wrap" :style="{ borderColor: getItemColor(detailListing), background: getItemColor(detailListing) + '18' }">
                <span class="text-2xl">🧪</span>
              </div>
              <div class="detail-name-row">
                <h3 class="detail-name" :style="{ color: getItemColor(detailListing) }">{{ getItemName(detailListing) }}</h3>
              </div>
              <div class="detail-tags">
                <span class="detail-tag-quality" :style="{ borderColor: getItemColor(detailListing) + '44', background: getItemColor(detailListing) + '18' }">材料</span>
                <span class="detail-tag-default">×{{ detailListing.quantity }}</span>
              </div>
            </template>

            <!-- Price & Seller Info -->
            <div class="detail-section" style="border-top: 1px solid rgba(var(--color-overlay-rgb), 0.04); padding-top: 0.75rem;">
              <div class="detail-price-grid">
                <div class="detail-price-item">
                  <span class="detail-price-lbl">卖家</span>
                  <span class="detail-price-val">{{ detailListing.sellerName }}</span>
                </div>
                <div class="detail-price-item">
                  <span class="detail-price-lbl">数量</span>
                  <span class="detail-price-val">{{ detailListing.quantity }}</span>
                </div>
                <div class="detail-price-item">
                  <span class="detail-price-lbl">单价</span>
                  <span class="detail-price-val text-gold-400">{{ formatNumber(getUnitPrice(detailListing)) }} 灵石</span>
                </div>
                <div class="detail-price-item">
                  <span class="detail-price-lbl">总价</span>
                  <span class="detail-price-val text-gold-400">{{ formatNumber(detailListing.price) }} 灵石</span>
                </div>
              </div>
            </div>

            <!-- Buy button -->
            <div class="detail-action">
              <button v-if="!isOwnListing(detailListing)" class="detail-buy-btn" @click="handleBuyClick(detailListing); closeListingDetail()">
                购 买
              </button>
              <span v-else class="self-tag" style="display:block;text-align:center">我的</span>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ═══════ Buy Quantity Popup ═══════ -->
    <Teleport to="body">
      <div v-if="showBuyModal && buyListing" class="modal-overlay" @click.self="closeBuyModal">
        <div class="modal-backdrop" @click="closeBuyModal"></div>
        <div class="modal-panel" style="max-width: 400px;">
          <div class="modal-header">
            <div class="modal-header-deco"></div>
            <h2 class="modal-title">购买物品</h2>
            <button class="modal-close" @click="closeBuyModal">✕</button>
          </div>
          <div class="modal-body">
            <!-- Item preview -->
            <div class="selected-preview">
              <div class="flex items-center gap-3">
                <div class="w-[40px] h-[40px] rounded overflow-hidden border border-dashed border-white/[0.12] flex items-center justify-center bg-white/[0.02] relative shrink-0">
                  <img :src="getEquipImage(getItemName(buyListing))" class="absolute inset-0 w-full h-full object-cover" alt="" />
                  <span v-if="buyListing.itemType === 'equipment' && getTierFromSet(buyListing.itemData?.setName)"
                        class="absolute top-0 left-0 text-[7px] font-bold px-1 py-[1px] rounded-br z-10 leading-none"
                        :style="tierBadgeStyle(getTierFromSet(buyListing.itemData?.setName)!)">T{{ getTierFromSet(buyListing.itemData?.setName) }}</span>
                </div>
                <div class="min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="preview-type-badge" :class="typeDisplayClass(buyListing.itemType)">
                      {{ ITEM_TYPE_LABELS[buyListing.itemType] || buyListing.itemType }}
                    </span>
                    <span class="preview-name truncate" :style="getItemQuality(buyListing) ? qualityTextStyle(getItemQuality(buyListing)) : {}">
                      {{ getItemName(buyListing) }}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Quantity input -->
            <div class="modal-section" style="margin-top: 0.75rem;">
              <div class="form-row">
                <label class="form-label">购买数量</label>
                <div class="qty-control">
                  <button class="qty-btn" @click="buyQuantity = Math.max(1, buyQuantity - 1)">−</button>
                  <input v-model.number="buyQuantity" type="number" class="qty-input" :max="buyListing.quantity" min="1" />
                  <button class="qty-btn" @click="buyQuantity = Math.min(buyListing.quantity, buyQuantity + 1)">＋</button>
                  <span class="qty-max">/ {{ buyListing.quantity }}</span>
                </div>
              </div>

              <div class="fee-display">
                <div class="fee-row">
                  <span>卖家</span>
                  <span class="fee-value text-depth-300">{{ buyListing.sellerName }}</span>
                </div>
                <div class="fee-row">
                  <span>单价</span>
                  <span class="fee-value text-gold-400">{{ formatNumber(buyUnitPrice) }} 灵石</span>
                </div>
                <div class="fee-row">
                  <span>总价</span>
                  <span class="fee-value text-gold-400">{{ formatNumber(buyTotalPrice) }} 灵石</span>
                </div>
                <p v-if="buyQuantity > buyListing.quantity" class="form-error">数量超过上架数量！</p>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-secondary" @click="closeBuyModal">取 消</button>
            <button class="btn-primary" :disabled="!buyListing || buyQuantity < 1 || buyQuantity > buyListing.quantity" @click="confirmBuy">
              确认购买
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ═══════ Expand Slot Popup ═══════ -->
    <Teleport to="body">
      <div v-if="showExpandModal" class="modal-overlay" @click.self="closeExpandModal">
        <div class="modal-backdrop" @click="closeExpandModal"></div>
        <div class="modal-panel" style="max-width: 400px;">
          <div class="modal-header">
            <div class="modal-header-deco"></div>
            <h2 class="modal-title">扩展货架</h2>
            <button class="modal-close" @click="closeExpandModal">✕</button>
          </div>
          <div class="modal-body">
            <div class="expand-info">
              <div class="expand-current">
                <span class="expand-lbl">当前容量</span>
                <span class="expand-val">{{ marketInfo?.marketSlots ?? '?' }} 格</span>
              </div>
              <div class="expand-arrow">→</div>
              <div class="expand-next">
                <span class="expand-lbl">扩展后</span>
                <span class="expand-val text-jade-400">{{ (marketInfo?.marketSlots ?? 0) + 1 }} 格</span>
              </div>
            </div>

            <div class="fee-display" style="margin-top: 1rem;">
              <template v-if="expandStonesCost > 0">
                <div class="fee-row">
                  <span>消耗灵石</span>
                  <span class="fee-value" :class="(characterStore.character?.spiritStones ?? 0) >= expandStonesCost ? 'text-gold-400' : 'text-crimson-400'">
                    {{ formatNumber(expandStonesCost) }}
                  </span>
                </div>
                <div class="fee-row">
                  <span>消耗灵铁</span>
                  <span class="fee-value" :class="(characterStore.character?.carbon ?? 0) >= expandCarbonCost ? 'text-depth-300' : 'text-crimson-400'">
                    {{ expandCarbonCost }}
                  </span>
                </div>
              </template>
              <template v-if="expandJadeCost > 0">
                <div class="fee-row">
                  <span>消耗仙玉</span>
                  <span class="fee-value" :class="(characterStore.character?.jade ?? 0) >= expandJadeCost ? 'text-gold-400' : 'text-crimson-400'">
                    {{ expandJadeCost }}
                  </span>
                </div>
              </template>
              <div class="fee-row" style="border-top: 1px solid rgba(var(--color-overlay-rgb), 0.04); padding-top: 0.4rem; margin-top: 0.2rem;">
                <span class="text-depth-500">扩展次数</span>
                <span class="fee-value text-depth-400">第 {{ (marketInfo?.marketExpandCount ?? 0) + 1 }} 次</span>
              </div>
            </div>

            <p class="form-hint" style="margin-top: 0.5rem; text-align: center;">
              <template v-if="(marketInfo?.marketExpandCount ?? 0) < 10">
                前10次扩展消耗递增 — 第 N 次消耗 N×500 灵石 + N×10 灵铁
              </template>
              <template v-else>
                10次后扩展消耗仙玉递增 — 第 N 次消耗 {{ (marketInfo?.marketExpandCount ?? 0) - 9 }} 仙玉
              </template>
            </p>
          </div>
          <div class="modal-footer">
            <button class="btn-secondary" @click="closeExpandModal">取 消</button>
            <button class="btn-primary" :disabled="expandLoading" @click="confirmExpand">
              {{ expandLoading ? '扩展中...' : '确认扩展' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- 购买确认弹窗 -->
    <ConfirmDialog
      :show="showBuyConfirm"
      title="确认购买"
      confirm-text="确认购买"
      :loading="buyConfirmLoading"
      @confirm="confirmBuyAction"
      @cancel="showBuyConfirm = false; buyConfirmListing = null"
    >
      <p v-if="buyConfirmListing">
        确认消耗 <span style="color: #d4a574">{{ formatNumber(buyConfirmListing.price) }}灵石</span>
        <template v-if="buyConfirmListing.itemType !== 'equipment' && buyConfirmQty > 1">
          （单价 {{ formatNumber(Math.floor(buyConfirmListing.price / buyConfirmListing.quantity)) }}灵石）
        </template>
        购买
        <template v-if="buyConfirmQty > 1">×{{ buyConfirmQty }}</template>
        <span style="color: #6ee7b7">{{ getItemName(buyConfirmListing) }}</span>？
      </p>
    </ConfirmDialog>

    <!-- 货架扩展确认弹窗 -->
    <ConfirmDialog
      :show="showExpandConfirm"
      title="确认扩展货架"
      confirm-text="确认扩展"
      :loading="expandConfirmLoading"
      @confirm="doExpandSlot"
      @cancel="showExpandConfirm = false"
    >
      <p>
        确认消耗
        <template v-if="expandStonesCost > 0">
          <span style="color: #d4a574">{{ formatNumber(expandStonesCost) }}灵石</span> + <span style="color: #d4a574">{{ expandCarbonCost }}灵铁</span>
        </template>
        <template v-else>
          <span style="color: #d4a574">{{ expandJadeCost }}仙玉</span>
        </template>
        将货架从 <span style="color: #6ee7b7">{{ marketInfo?.marketSlots ?? '?' }} 格</span> 扩展至 <span style="color: #6ee7b7">{{ (marketInfo?.marketSlots ?? 0) + 1 }} 格</span>？
      </p>
    </ConfirmDialog>
  </div>
</template>

<style scoped>
/* ═══════════════════════════════════════════
   坊市 — Market View
   仙侠主题 · 古卷质感 · 水墨留白
   ═══════════════════════════════════════════ */

.market-page {
  padding: 0.75rem 0;
}
@media (min-width: 768px) {
  .market-page {
    padding: 1.5rem 2rem;
  }
}

/* ── Header ── */
.market-header {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.5rem;
}
.header-deco-line {
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(212, 165, 116, 0.25) 20%, rgba(212, 165, 116, 0.4) 50%, rgba(212, 165, 116, 0.25) 80%, transparent);
}
.header-content {
  text-align: center;
  flex-shrink: 0;
}
.market-title {
  font-family: var(--font-ink, 'Noto Serif SC', serif);
  font-size: 2rem;
  font-weight: 700;
  letter-spacing: 0.5em;
  color: var(--color-gold-400, #d4a574);
  text-shadow: 0 0 30px rgba(212, 165, 116, 0.2), 0 0 60px rgba(212, 165, 116, 0.08);
  padding: 0 0.5rem;
}
.market-subtitle {
  font-size: 0.7rem;
  color: var(--color-depth-500, #4b5563);
  letter-spacing: 0.25em;
  margin-top: 0.25rem;
}

/* ── Tabs ── */
.market-tabs {
  display: flex;
  gap: 0;
  margin-bottom: 1.25rem;
  border-bottom: var(--border-section);
  background: rgba(var(--color-overlay-rgb), 0.01);
  border-radius: 0.25rem 0.25rem 0 0;
  overflow-x: auto;
}
.market-tab {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.75rem 1.2rem;
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--color-depth-400, #6b7280);
  background: transparent;
  border: none;
  cursor: pointer;
  transition: all 0.25s ease;
  letter-spacing: 0.1em;
  white-space: nowrap;
}
.market-tab:hover {
  color: var(--color-depth-300, #9ca3af);
  background: var(--bg-section);
}
.market-tab.active {
  color: var(--color-jade-400, #6ee7b7);
  background: rgba(110, 231, 183, 0.03);
}
.tab-icon {
  font-size: 0.65rem;
  opacity: 0.5;
}
.market-tab.active .tab-icon {
  opacity: 1;
}
.tab-underline {
  position: absolute;
  bottom: -1px;
  left: 50%;
  transform: translateX(-50%) scaleX(0);
  width: 70%;
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--color-jade-400, #6ee7b7), transparent);
  transition: transform 0.3s ease;
  border-radius: 1px;
}
.market-tab.active .tab-underline {
  transform: translateX(-50%) scaleX(1);
}

/* ── Filter Panel ── */
.filter-panel {
  background: rgba(var(--color-depth-900-rgb), 0.4);
  border: var(--border-section);
  border-radius: 0.375rem;
  padding: 0.5rem 0.75rem;
  margin-bottom: 1rem;
}
.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  align-items: flex-end;
}
.filter-group {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  flex-shrink: 1;
  min-width: 0;
}
.filter-group:not(.filter-search-group) {
  flex: 1 1 0;
  min-width: 64px;
}
.filter-search-group {
  flex: 2 1 0;
  min-width: 100px;
}
@media (max-width: 640px) {
  .filter-row {
    gap: 0.3rem;
  }
  .filter-panel {
    padding: 0.4rem 0.5rem;
  }
  .filter-group:not(.filter-search-group) {
    min-width: 56px;
    flex: 1 1 0;
  }
  .filter-search-group {
    flex: 1 1 auto;
    min-width: 0;
    order: 1;
  }
  .filter-search-btn {
    order: 2;
  }
}
.filter-label {
  font-size: 0.625rem;
  color: var(--color-depth-500, #4b5563);
  letter-spacing: 0.15em;
  padding-left: 0.15rem;
}
.filter-select, .filter-input {
  background: rgba(var(--color-depth-900-rgb), 0.7);
  border: var(--border-section-strong);
  border-radius: 0.25rem;
  padding: 0.3rem 0.5rem;
  font-size: 0.75rem;
  color: var(--color-depth-200, #d1d5db);
  outline: none;
  transition: border-color 0.25s, box-shadow 0.25s;
  width: 100%;
  box-sizing: border-box;
}
.filter-select:focus, .filter-input:focus {
  border-color: rgba(110, 231, 183, 0.25);
  box-shadow: 0 0 12px rgba(110, 231, 183, 0.04);
}
.filter-search-btn {
  background: linear-gradient(135deg, rgba(110, 231, 183, 0.08), rgba(212, 165, 116, 0.04));
  border: 1px solid rgba(110, 231, 183, 0.15);
  color: var(--color-jade-400, #6ee7b7);
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: 0.1em;
  padding: 0.3rem 0.8rem;
  border-radius: 0.25rem;
  cursor: pointer;
  transition: all 0.25s;
  white-space: nowrap;
}
.filter-search-btn:hover {
  background: linear-gradient(135deg, rgba(110, 231, 183, 0.14), rgba(212, 165, 116, 0.08));
  border-color: rgba(110, 231, 183, 0.3);
  box-shadow: 0 0 16px rgba(110, 231, 183, 0.06);
}

/* ── State ── */
.state-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 4rem 1rem;
  text-align: center;
}
.state-text {
  font-size: 0.85rem;
  color: var(--color-depth-400, #6b7280);
  letter-spacing: 0.1em;
  margin-top: 1rem;
}
.state-subtext {
  font-size: 0.7rem;
  color: var(--color-depth-500, #4b5563);
  margin-top: 0.4rem;
  letter-spacing: 0.05em;
}

/* ── Loading ── */
.loading-ring {
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}
.loading-ring::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid rgba(110, 231, 183, 0.08);
}
.loading-ring-inner {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  border: 2px solid transparent;
  border-top-color: var(--color-jade-400, #6ee7b7);
  border-right-color: rgba(110, 231, 183, 0.3);
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}

/* ── Empty ── */
.empty-scroll-icon {
  width: 4rem;
  height: 4rem;
  border: var(--border-section-strong);
  border-radius: 0.25rem;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(var(--color-depth-900-rgb), 0.5);
  position: relative;
}
.empty-scroll-icon::before, .empty-scroll-icon::after {
  content: '';
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  width: 60%;
  height: 1px;
  background: rgba(var(--color-overlay-rgb), 0.04);
}
.empty-scroll-icon::before { top: 30%; }
.empty-scroll-icon::after { bottom: 30%; }
.empty-icon-symbol {
  font-size: 1.4rem;
  color: var(--color-depth-500, #4b5563);
  letter-spacing: 0.3em;
  font-family: var(--font-ink, 'Noto Serif SC', serif);
}

/* ═══════════════════════════════════════════
   Browse Tab — 浏览坊市
   ═══════════════════════════════════════════ */

.browse-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 1.5rem;
}

.browse-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  background: rgba(12, 12, 20, 0.4);
  border: var(--border-section);
  border-radius: 0.375rem;
  padding: 0.5rem 0.75rem;
  transition: border-color 0.2s, background 0.2s;
}
.browse-row:hover {
  border-color: rgba(110, 231, 183, 0.1);
  background: rgba(12, 12, 20, 0.6);
}

/* Square card */
.browse-card-square {
  width: 3.5rem;
  height: 3.5rem;
  flex-shrink: 0;
  border-radius: 0.3rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: var(--border-section-strong);
  position: relative;
  overflow: hidden;
  gap: 0.1rem;
}

.browse-card-enhance {
  position: absolute;
  top: 0.15rem;
  right: 0.15rem;
  font-size: 0.5rem;
  font-weight: 700;
  color: var(--color-gold-400, #d4a574);
  background: rgba(var(--color-depth-900-rgb), 0.85);
  padding: 0.04rem 0.25rem;
  border-radius: 0.12rem;
  border: 1px solid rgba(212, 165, 116, 0.25);
  line-height: 1.1;
}

.browse-card-type-badge {
  position: absolute;
  bottom: 0.15rem;
  right: 0.15rem;
  font-size: 0.5rem;
  font-weight: 600;
  padding: 0.05rem 0.3rem;
  border-radius: 0.12rem;
  background: rgba(var(--color-depth-900-rgb), 0.85);
  border: 1px solid var(--border-subtle-3);
  letter-spacing: 0.06em;
  line-height: 1.2;
  backdrop-filter: blur(2px);
}

.browse-card-name {
  font-size: 0.6rem;
  font-weight: 600;
  text-align: center;
  padding: 0 0.15rem;
  line-height: 1.2;
  word-break: break-all;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* Info — two columns, each stacked vertically */
.browse-info {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-evenly;
  gap: 0.25rem;
}

.browse-info-col {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 3.5rem;
  align-items: center;
}

.browse-info-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
}

.browse-info-lbl {
  font-size: 0.55rem;
  color: var(--color-depth-500, #4b5563);
  letter-spacing: 0.08em;
  line-height: 1.2;
}

.browse-info-val {
  font-size: 0.85rem;
  color: var(--color-depth-300, #9ca3af);
  letter-spacing: 0.03em;
  line-height: 1.4;
  white-space: nowrap;
  font-weight: 500;
}

.browse-info-divider {
  width: 1px;
  height: 2.2rem;
  background: rgba(var(--color-overlay-rgb), 0.04);
  flex-shrink: 0;
}

/* Action */
.browse-action {
  flex-shrink: 0;
}

.self-tag {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--color-depth-500, #4b5563);
  letter-spacing: 0.15em;
  padding: 0.35rem 1rem;
  background: var(--bg-section); border: var(--border-section);
  border-radius: 0.25rem;
  white-space: nowrap;
}

.buy-btn {
  background: linear-gradient(135deg, rgba(110, 231, 183, 0.1), rgba(110, 231, 183, 0.04));
  border: 1px solid rgba(110, 231, 183, 0.2);
  color: var(--color-jade-400, #6ee7b7);
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: 0.15em;
  padding: 0.35rem 1rem;
  border-radius: 0.25rem;
  cursor: pointer;
  transition: all 0.25s;
}
.buy-btn:hover {
  background: linear-gradient(135deg, rgba(110, 231, 183, 0.18), rgba(110, 231, 183, 0.08));
  border-color: rgba(110, 231, 183, 0.35);
  box-shadow: 0 0 16px rgba(110, 231, 183, 0.08);
}

/* ── Pagination ── */
.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 0.75rem;
  padding: 1rem 0;
}
.page-btn {
  background: rgba(var(--color-overlay-rgb), 0.03);
  border: var(--border-section-strong);
  color: var(--color-depth-400, #6b7280);
  font-size: 0.75rem;
  padding: 0.4rem 1rem;
  border-radius: 0.25rem;
  cursor: pointer;
  transition: all 0.2s;
  letter-spacing: 0.05em;
}
.page-btn:hover:not(.disabled) {
  background: rgba(var(--color-overlay-rgb), 0.06);
  color: var(--color-depth-300, #9ca3af);
  border-color: rgba(var(--color-overlay-rgb), 0.1);
}
.page-btn.disabled {
  opacity: 0.3;
  cursor: not-allowed;
}
.page-numbers {
  display: flex;
  gap: 0.3rem;
}
.page-num {
  width: 2rem;
  height: 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: 1px solid transparent;
  color: var(--color-depth-400, #6b7280);
  font-size: 0.75rem;
  border-radius: 0.2rem;
  cursor: pointer;
  transition: all 0.2s;
}
.page-num:hover {
  background: rgba(var(--color-overlay-rgb), 0.04);
  color: var(--color-depth-300, #9ca3af);
}
.page-num.current {
  background: rgba(110, 231, 183, 0.08);
  border-color: rgba(110, 231, 183, 0.15);
  color: var(--color-jade-400, #6ee7b7);
}

/* ═══════════════════════════════════════════
   物品上架 Tab — List Item
   ═══════════════════════════════════════════ */

/* Backpack type filter */
.backpack-type-filter {
  display: flex;
  gap: 0.35rem;
  margin-bottom: 1rem;
  flex-wrap: wrap;
}
.bp-type-btn {
  background: var(--bg-section);
  border: 1px solid rgba(var(--color-overlay-rgb), 0.05);
  color: var(--color-depth-400, #6b7280);
  font-size: 0.75rem;
  padding: 0.35rem 0.9rem;
  border-radius: 0.25rem;
  cursor: pointer;
  transition: all 0.2s;
  letter-spacing: 0.1em;
}
.bp-type-btn:hover {
  background: rgba(var(--color-overlay-rgb), 0.04);
  color: var(--color-depth-300, #9ca3af);
}
.bp-type-btn.active {
  background: rgba(110, 231, 183, 0.06);
  border-color: rgba(110, 231, 183, 0.2);
  color: var(--color-jade-400, #6ee7b7);
}

/* Backpack item grid */

.bp-card {
  cursor: pointer;
}

.bp-card-square {
  width: 100%;
  aspect-ratio: 1;
  border-radius: 0.375rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  transition: border-color 0.2s, background 0.2s;
  position: relative;
  overflow: hidden;
}
.bp-card-square:hover {
  border-color: rgba(110, 231, 183, 0.3);
  background-color: rgba(110, 231, 183, 0.06);
}

.bp-card-qty-badge {
  position: absolute;
  top: 0.3rem;
  right: 0.3rem;
  font-size: 0.6rem;
  font-weight: 700;
  color: var(--color-depth-200, #d1d5db);
}

.bp-card-enhance-badge {
  position: absolute;
  top: 0.3rem;
  right: 0.3rem;
  font-size: 0.55rem;
  font-weight: 700;
  color: var(--color-gold-400, #d4a574);
  background: rgba(var(--color-depth-900-rgb), 0.85);
  padding: 0.05rem 0.3rem;
  border-radius: 0.15rem;
  border: 1px solid rgba(212, 165, 116, 0.2);
  line-height: 1;
}

.bp-card-name {
  font-size: 0.7rem;
  font-weight: 600;
  text-align: center;
  padding: 0 0.25rem;
  line-height: 1.3;
  word-break: break-all;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.bp-card-type-label {
  position: absolute;
  bottom: 0.15rem;
  right: 0.15rem;
  font-size: 0.5rem;
  font-weight: 600;
  padding: 0.05rem 0.3rem;
  border-radius: 0.12rem;
  background: rgba(var(--color-depth-900-rgb), 0.85);
  border: 1px solid var(--border-subtle-3);
  letter-spacing: 0.06em;
  line-height: 1.2;
  backdrop-filter: blur(2px);
}

.cancel-btn {
  background: rgba(239, 68, 68, 0.06);
  border: 1px solid rgba(239, 68, 68, 0.12);
  color: var(--color-crimson-400, #f87171);
  font-size: 0.7rem;
  letter-spacing: 0.1em;
  padding: 0.3rem 0.8rem;
  border-radius: 0.25rem;
  cursor: pointer;
  transition: all 0.2s;
}
.cancel-btn:hover {
  background: rgba(239, 68, 68, 0.12);
  border-color: rgba(239, 68, 68, 0.25);
}

/* ═══════════════════════════════════════════
   Listing Detail Popup
   ═══════════════════════════════════════════ */

.detail-panel {
  position: relative;
  width: 100%;
  max-width: 420px;
  margin: 0 1rem;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
  background: var(--bg-modal-content);
  border: var(--border-section-strong);
  border-radius: 0.5rem;
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.5);
  overflow: hidden;
}

.detail-header {
  padding: 0.4rem 1.25rem;
  border-bottom: var(--border-section);
  position: relative;
}

.detail-header-title {
  display: block;
  text-align: center;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-depth-200, #d1d5db);
  letter-spacing: 0.15em;
}

.detail-close {
  position: absolute;
  top: 0.1rem;
  right: 0.35rem;
  font-size: 1.25rem;
  color: var(--color-depth-400, #6b7280);
  cursor: pointer;
  line-height: 1;
  padding: 0.1rem 0.25rem;
  user-select: none;
}
.detail-close:hover {
  color: var(--color-depth-200, #d1d5db);
}

.detail-body {
  padding: 1.25rem 1.5rem;
  overflow-y: auto;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.detail-icon-wrap {
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 0.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border: var(--border-section-strong);
  margin: 0 auto;
}

.detail-name-row {
  text-align: center;
}

.detail-name {
  font-family: var(--font-ink, 'Noto Serif SC', serif);
  font-size: 1.1rem;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.detail-slot {
  font-size: 0.7rem;
  color: var(--color-depth-500, #4b5563);
  letter-spacing: 0.05em;
}

.detail-tags {
  display: flex;
  justify-content: center;
  gap: 0.4rem;
  flex-wrap: wrap;
}

.detail-tag-gold {
  font-size: 0.65rem;
  color: var(--color-gold-400, #d4a574);
  background: rgba(212, 165, 116, 0.1);
  padding: 0.1rem 0.5rem;
  border-radius: 0.2rem;
  border: 1px solid rgba(212, 165, 116, 0.15);
}

.detail-tag-quality {
  font-size: 0.65rem;
  padding: 0.1rem 0.5rem;
  border-radius: 0.2rem;
  border: var(--border-section-strong);
}

.detail-tag-default {
  font-size: 0.65rem;
  color: var(--color-depth-400, #6b7280);
  background: rgba(var(--color-overlay-rgb), 0.03);
  padding: 0.1rem 0.5rem;
  border-radius: 0.2rem;
  border: var(--border-section-strong);
}

.detail-section {
  padding: 0.75rem;
  border-radius: 0.375rem;
  background: rgba(var(--color-overlay-rgb), 0.02);
  border: var(--border-section);
}

.detail-section-title {
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--color-depth-400, #6b7280);
  margin-bottom: 0.5rem;
}

.detail-attr-grid {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.detail-attr-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.75rem;
}

.detail-affix-list {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.detail-affix-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.7rem;
}

.detail-price-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.4rem;
}

.detail-price-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.05rem;
}

.detail-price-lbl {
  font-size: 0.6rem;
  color: var(--color-depth-500, #4b5563);
  letter-spacing: 0.05em;
}

.detail-price-val {
  font-size: 0.8rem;
  color: var(--color-depth-300, #9ca3af);
  letter-spacing: 0.02em;
}

.detail-action {
  padding-top: 0.5rem;
}

.detail-buy-btn {
  display: block;
  width: 100%;
  background: linear-gradient(135deg, rgba(110, 231, 183, 0.12), rgba(110, 231, 183, 0.05));
  border: 1px solid rgba(110, 231, 183, 0.25);
  color: var(--color-jade-400, #6ee7b7);
  font-size: 0.85rem;
  font-weight: 600;
  letter-spacing: 0.15em;
  padding: 0.55rem 1rem;
  border-radius: 0.3rem;
  cursor: pointer;
  transition: all 0.25s;
  text-align: center;
}
.detail-buy-btn:hover {
  background: linear-gradient(135deg, rgba(110, 231, 183, 0.2), rgba(110, 231, 183, 0.08));
  border-color: rgba(110, 231, 183, 0.4);
  box-shadow: 0 0 20px rgba(110, 231, 183, 0.08);
}

/* ═══════════════════════════════════════════
   Listing Modal
   ═══════════════════════════════════════════ */

.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
}
.modal-backdrop {
  position: absolute;
  inset: 0;
  background: var(--bg-dark-overlay);
  backdrop-filter: blur(4px);
}
.modal-panel {
  position: relative;
  width: 100%;
  max-width: 480px;
  margin: 0 1rem;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
  background: rgba(12, 12, 22, 0.98);
  border: var(--border-section-strong);
  border-radius: 0.5rem;
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.5);
}
.modal-header {
  padding: 1.25rem 1.5rem;
  border-bottom: var(--border-section);
  position: relative;
  text-align: center;
}
.modal-header-deco {
  position: absolute;
  top: 0;
  left: 20%;
  right: 20%;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(212, 165, 116, 0.15), transparent);
}
.modal-title {
  font-family: var(--font-ink, 'Noto Serif SC', serif);
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-depth-100, #f3f4f6);
  letter-spacing: 0.2em;
}
.modal-subtitle {
  font-size: 0.7rem;
  color: var(--color-depth-500, #4b5563);
  margin-top: 0.2rem;
  letter-spacing: 0.1em;
}
.modal-close {
  position: absolute;
  top: 1rem;
  right: 1rem;
  background: transparent;
  border: var(--border-section-strong);
  color: var(--color-depth-400, #6b7280);
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 0.25rem;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 0.75rem;
  transition: all 0.2s;
}
.modal-close:hover {
  color: var(--color-depth-200, #d1d5db);
  border-color: rgba(var(--color-overlay-rgb), 0.12);
}

.modal-body {
  padding: 1.25rem 1.5rem;
  overflow-y: auto;
  flex: 1;
}
.modal-section {
  margin-bottom: 1.25rem;
}
.modal-section:last-child {
  margin-bottom: 0;
}
.modal-step-label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--color-depth-300, #9ca3af);
  letter-spacing: 0.1em;
  margin-bottom: 0.6rem;
}
.step-num {
  font-family: var(--font-ink, 'Noto Serif SC', serif);
  font-size: 0.65rem;
  color: var(--color-gold-400, #d4a574);
  opacity: 0.6;
  font-weight: 400;
}

/* Selected item preview */
.selected-preview {
  background: rgba(var(--color-overlay-rgb), 0.02);
  border: var(--border-section);
  border-radius: 0.25rem;
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.preview-top {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.preview-type-badge {
  font-size: 0.65rem;
  padding: 0.05rem 0.4rem;
  border-radius: 0.2rem;
  background: rgba(var(--color-overlay-rgb), 0.03);
  border: var(--border-section-strong);
  letter-spacing: 0.05em;
}
.preview-name {
  font-family: var(--font-ink, 'Noto Serif SC', serif);
  font-size: 0.9rem;
  font-weight: 600;
  letter-spacing: 0.05em;
}
.preview-enhance {
  font-size: 0.65rem;
  color: var(--color-depth-400, #6b7280);
  background: rgba(var(--color-overlay-rgb), 0.03);
  padding: 0.05rem 0.35rem;
  border-radius: 0.15rem;
}

/* Form rows */
.form-row {
  margin-bottom: 0.75rem;
}
.form-label {
  font-size: 0.7rem;
  color: var(--color-depth-400, #6b7280);
  display: block;
  margin-bottom: 0.3rem;
  letter-spacing: 0.05em;
}
.qty-control {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}
.qty-btn {
  width: 1.75rem;
  height: 1.75rem;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(var(--color-overlay-rgb), 0.03);
  border: var(--border-section-strong);
  color: var(--color-depth-300, #9ca3af);
  border-radius: 0.2rem;
  cursor: pointer;
  font-size: 0.85rem;
  transition: all 0.2s;
}
.qty-btn:hover {
  background: rgba(var(--color-overlay-rgb), 0.06);
}
.qty-input {
  background: rgba(var(--color-depth-900-rgb), 0.6);
  border: var(--border-section-strong);
  border-radius: 0.25rem;
  padding: 0.35rem 0.5rem;
  font-size: 0.85rem;
  color: var(--color-depth-200, #d1d5db);
  outline: none;
  width: 4rem;
  text-align: center;
}
.qty-input:focus {
  border-color: rgba(110, 231, 183, 0.25);
}
.qty-max {
  font-size: 0.7rem;
  color: var(--color-depth-500, #4b5563);
}
.form-error {
  font-size: 0.65rem;
  color: var(--color-crimson-400, #f87171);
  margin-top: 0.3rem;
  letter-spacing: 0.03em;
}
.form-hint {
  font-size: 0.65rem;
  color: var(--color-depth-500, #4b5563);
  margin-top: 0.25rem;
  letter-spacing: 0.03em;
}
.price-input {
  background: rgba(var(--color-depth-900-rgb), 0.6);
  border: var(--border-section-strong);
  border-radius: 0.25rem;
  padding: 0.4rem 0.7rem;
  font-size: 0.85rem;
  color: var(--color-depth-200, #d1d5db);
  outline: none;
  width: 100%;
  transition: border-color 0.2s;
}
.price-input:focus {
  border-color: rgba(110, 231, 183, 0.25);
}

/* Fee display */
.fee-display {
  background: rgba(var(--color-depth-900-rgb), 0.4);
  border: 1px solid rgba(var(--color-overlay-rgb), 0.03);
  border-radius: 0.25rem;
  padding: 0.6rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}
.fee-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.7rem;
  color: var(--color-depth-400, #6b7280);
}
.fee-value {
  font-weight: 500;
}

/* Modal footer */
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  padding: 1rem 1.5rem;
  border-top: 1px solid rgba(var(--color-overlay-rgb), 0.04);
}
.btn-secondary {
  background: transparent;
  border: 1px solid var(--border-subtle-3);
  color: var(--color-depth-400, #6b7280);
  font-size: 0.8rem;
  letter-spacing: 0.1em;
  padding: 0.45rem 1.2rem;
  border-radius: 0.25rem;
  cursor: pointer;
  transition: all 0.2s;
}
.btn-secondary:hover {
  border-color: rgba(var(--color-overlay-rgb), 0.15);
  color: var(--color-depth-300, #9ca3af);
}
.btn-primary {
  background: linear-gradient(135deg, rgba(110, 231, 183, 0.1), rgba(110, 231, 183, 0.04));
  border: 1px solid rgba(110, 231, 183, 0.2);
  color: var(--color-jade-400, #6ee7b7);
  font-size: 0.8rem;
  font-weight: 500;
  letter-spacing: 0.1em;
  padding: 0.45rem 1.2rem;
  border-radius: 0.25rem;
  cursor: pointer;
  transition: all 0.25s;
}
.btn-primary:hover:not(:disabled) {
  background: linear-gradient(135deg, rgba(110, 231, 183, 0.18), rgba(110, 231, 183, 0.08));
  border-color: rgba(110, 231, 183, 0.35);
  box-shadow: 0 0 16px rgba(110, 231, 183, 0.06);
}
.btn-primary:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

/* ═══════════════════════════════════════════
   货架容量 + 每日限额
   ═══════════════════════════════════════════ */

.shelf-status-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.6rem 0.85rem;
  background: rgba(12, 12, 20, 0.4);
  border: var(--border-section);
  border-radius: 0.375rem;
  margin-bottom: 0.75rem;
  flex-wrap: wrap;
}
.shelf-status-left {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}
.shelf-status-icon {
  font-size: 0.85rem;
  color: var(--color-depth-500, #4b5563);
}
.shelf-status-label {
  font-size: 0.7rem;
  color: var(--color-depth-400, #6b7280);
  letter-spacing: 0.08em;
}
.shelf-status-value {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--color-depth-200, #d1d5db);
  letter-spacing: 0.05em;
}
.shelf-status-right {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}
.shelf-daily-label {
  font-size: 0.6rem;
  color: var(--color-depth-500, #4b5563);
  letter-spacing: 0.05em;
  white-space: nowrap;
}
.shelf-daily-bar-wrap {
  width: 60px;
  height: 4px;
  background: rgba(var(--color-overlay-rgb), 0.06);
  border-radius: 2px;
  overflow: hidden;
}
.shelf-daily-bar {
  height: 100%;
  background: linear-gradient(90deg, var(--color-jade-400, #6ee7b7), rgba(110, 231, 183, 0.4));
  border-radius: 2px;
  transition: width 0.3s ease;
}
.shelf-daily-bar.bar-warn {
  background: linear-gradient(90deg, #f87171, rgba(248, 113, 113, 0.4));
}
.shelf-daily-text {
  font-size: 0.65rem;
  color: var(--color-depth-500, #4b5563);
  white-space: nowrap;
}
.expand-slot-btn {
  background: linear-gradient(135deg, rgba(212, 165, 116, 0.08), rgba(212, 165, 116, 0.03));
  border: 1px solid rgba(212, 165, 116, 0.15);
  color: var(--color-gold-400, #d4a574);
  font-size: 0.7rem;
  letter-spacing: 0.08em;
  padding: 0.3rem 0.7rem;
  border-radius: 0.25rem;
  cursor: pointer;
  transition: all 0.25s;
  white-space: nowrap;
}
.expand-slot-btn:hover {
  background: linear-gradient(135deg, rgba(212, 165, 116, 0.14), rgba(212, 165, 116, 0.06));
  border-color: rgba(212, 165, 116, 0.3);
  box-shadow: 0 0 12px rgba(212, 165, 116, 0.06);
}
.slots-full-badge {
  font-size: 0.65rem;
  color: var(--color-depth-500, #4b5563);
  letter-spacing: 0.08em;
  padding: 0.25rem 0.6rem;
  background: rgba(var(--color-overlay-rgb), 0.02);
  border: var(--border-section);
  border-radius: 0.2rem;
  white-space: nowrap;
}

/* Expand modal */
.expand-info {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  padding: 1rem;
  background: rgba(var(--color-overlay-rgb), 0.02);
  border: var(--border-section);
  border-radius: 0.375rem;
}
.expand-current, .expand-next {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
}
.expand-lbl {
  font-size: 0.65rem;
  color: var(--color-depth-500, #4b5563);
  letter-spacing: 0.05em;
}
.expand-val {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-depth-200, #d1d5db);
  letter-spacing: 0.05em;
}
.expand-arrow {
  font-size: 1.2rem;
  color: var(--color-depth-500, #4b5563);
}
</style>
