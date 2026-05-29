<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useUiStore } from '../stores/ui'
import {
  generateRedemptionCode,
  listRedemptionCodes,
  getRedemptionItems,
} from '../services/gameApi'

const ui = useUiStore()

// Form state
const expiresAt = ref('')
const maxUses = ref(100)
const rewards = ref<{ type: string; name: string; quantity: number; quality: string }[]>([])
const submitting = ref(false)

// Server data
const itemOptions = ref<Record<string, { name: string; defaultQuantity: number }[]>>({
  material: [],
  pill: [],
  skill: [],
  item: [],
})

// List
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

onMounted(async () => {
  fetchCodes()
  setDefaultExpiry()
  addReward()

  try {
    const res: any = await getRedemptionItems()
    itemOptions.value = res.data || { material: [], pill: [], skill: [], item: [] }
    // Auto-select first item for existing rewards
    rewards.value.forEach(r => {
      const items = getItemsForType(r.type)
      if (items.length > 0 && !r.name) {
        r.name = items[0].name
        r.quantity = items[0].defaultQuantity
      }
    })
  } catch {
    ui.showToast('加载物品列表失败', 'error')
  }
})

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

async function handleSubmit() {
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
  } catch {
    // silent
  } finally {
    loadingList.value = false
  }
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

</script>

<template>
  <div class="max-w-4xl mx-auto space-y-6">
    <!-- Header -->
    <div class="relative text-center py-6">
      <div class="absolute inset-0 bg-gradient-to-b from-gold-400/[0.03] to-transparent pointer-events-none"></div>
      <h1 class="text-2xl font-ink font-bold tracking-[0.2em] text-gold-300 relative">仙 令 管 理</h1>
      <p class="text-xs text-depth-400 tracking-wider mt-1.5 relative">生成与管理游戏兑换码</p>
      <div class="h-px bg-gradient-to-r from-transparent via-gold-400/15 to-transparent mt-4"></div>
    </div>

    <!-- Generate form -->
    <div class="card card-gold">
      <div class="card-title px-6 pt-5 pb-3">— 生成新仙令 —</div>
      <div class="px-6 pb-6 space-y-5">
        <!-- Rewards -->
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
              <!-- Type -->
              <select v-model="reward.type" class="input-field h-9 text-xs px-2 w-16" @change="onTypeChange(reward)">
                <option v-for="rt in REWARD_TYPES" :key="rt.value" :value="rt.value">{{ rt.label }}</option>
              </select>

              <!-- Item -->
              <select v-model="reward.name" class="input-field h-9 text-xs px-2 min-w-[120px] flex-1" @change="onItemChange(reward)">
                <option value="" disabled>选择物品</option>
                <option v-for="item in getItemsForType(reward.type)" :key="item.name" :value="item.name">{{ item.name }}</option>
              </select>

              <!-- Quality (for skill/pill) -->
              <select v-if="reward.type !== 'material' && reward.type !== 'item'" v-model="reward.quality" class="input-field h-9 text-xs px-2 w-16">
                <option value="">品质</option>
                <option v-for="q in QUALITIES" :key="q" :value="q">{{ q }}</option>
              </select>

              <!-- Quantity -->
              <div class="flex items-center gap-1.5 shrink-0">
                <span class="text-[10px] text-depth-400">×</span>
                <input
                  v-model.number="reward.quantity"
                  type="number"
                  class="input-field h-9 text-xs px-2 w-16 text-center"
                  min="1"
                />
              </div>

              <!-- Delete -->
              <button class="w-7 h-7 flex items-center justify-center text-crimson-400/50 hover:text-crimson-400 rounded hover:bg-white/[0.05] transition-colors shrink-0" @click="removeReward(i)">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          </div>
        </div>

        <!-- Expiry & Max uses -->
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

        <!-- Submit -->
        <button
          class="btn-gold w-full h-11"
          :class="{ 'opacity-50': submitting }"
          @click="handleSubmit"
        >
          <span v-if="submitting" class="flex items-center justify-center gap-2">
            <svg class="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10" stroke-dasharray="32" stroke-dashoffset="32" stroke-linecap="round"/>
            </svg>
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
          <div
            v-for="c in codes" :key="c._id"
            class="flex items-center gap-3 p-3 rounded-lg border border-white/[0.04] bg-depth-800/40 text-xs hover:border-white/[0.08] transition-colors"
          >
            <div class="flex items-center gap-1.5 shrink-0">
              <span class="font-mono text-sm font-bold tracking-wider text-jade-300">{{ c.code }}</span>
              <button class="p-1 text-depth-400 hover:text-jade-300 transition-colors" @click="copyCode(c.code)" title="复制">
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                </svg>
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
</template>
