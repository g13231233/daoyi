<script setup lang="ts">
import { ref } from 'vue'
import { useMonthlyCardStore, CARD_TIERS } from '../stores/monthlyCard'
import { purchaseCard as apiPurchase, getMonthlyCardStatus } from '../services/gameApi'
import { useCharacterStore } from '../stores/character'

const store = useMonthlyCardStore()
const characterStore = useCharacterStore()

const isPurchasing = ref<string | null>(null)
const jade = ref(0)

async function handlePurchase(cardType: 'monthly' | 'quarterly' | 'yearly') {
  isPurchasing.value = cardType
  try {
    const res: any = await apiPurchase(cardType)
    if (res.code === 0) {
      if (res.data.expiresAt) {
        store.syncFromServer({
          cardType: res.data.cardType,
          isActive: true,
          remainingDays: Math.max(0, Math.ceil((res.data.expiresAt - Date.now()) / 86400000)),
          expiresAt: res.data.expiresAt,
        })
      }
      jade.value = res.data.jade ?? 0
      await characterStore.fetchCharacter()
    } else {
      alert(res.message || '购买失败')
    }
  } catch (e: any) {
    alert(e?.message || '购买失败，请检查仙玉是否充足')
  } finally {
    isPurchasing.value = null
  }
}

// Check status on mount
async function checkStatus() {
  try {
    const res: any = await getMonthlyCardStatus()
    if (res.code === 0) {
      store.syncFromServer(res.data)
    }
  } catch { /* ignore */ }
  jade.value = characterStore.character?.jade ?? 0
}
checkStatus()
</script>

<template>
  <div class="max-w-4xl mx-auto space-y-6 pb-8 animate-fade-in">

    <!-- Header with Jade balance -->
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-xl font-ink font-bold text-gold-400 tracking-wider">仙玉卡牌</h1>
        <p class="text-xs text-depth-400 mt-1">消耗仙玉购买卡牌，激活专属修炼加成与特权</p>
      </div>
      <div class="flex items-center gap-2 px-3 py-1.5 rounded border border-gold/20 text-xs text-gold-400 bg-gold/5">
        <span>仙玉</span>
        <span class="font-bold">{{ jade.toLocaleString() }}</span>
      </div>
    </div>

    <!-- Active Card Status -->
    <div v-if="store.isActive"
      class="flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-jade/10 bg-jade/[0.02]">
      <span class="w-1.5 h-1.5 rounded-full bg-jade-400" />
      <span class="text-xs text-jade-400">
        {{ store.activeCardTier?.name }}生效中 · 剩余 {{ store.remainingDays }} 天
        <span v-if="store.activeCardTier"> · 称号「{{ store.activeCardTier.titleName }}」</span>
      </span>
    </div>

    <!-- Card Tiers -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div v-for="tier in CARD_TIERS" :key="tier.type"
        class="relative rounded-lg border overflow-hidden transition-all duration-300 flex flex-col"
        :class="[
          store.cardType === tier.type && store.isActive
            ? 'border-jade/30 bg-jade/[0.02]'
            : 'border-white/[0.06] bg-white/[0.01] hover:border-gold/30 hover:bg-gold/[0.02]'
        ]">

        <!-- Background glow for active -->
        <div v-if="store.cardType === tier.type && store.isActive"
          class="absolute inset-0 opacity-[0.04] pointer-events-none"
          style="background: radial-gradient(ellipse at 50% 0%, hsla(160, 60%, 55%, 1) 0%, transparent 70%);" />

        <div class="relative p-5 flex flex-col flex-1">
          <!-- Tier name & icon -->
          <div class="text-center mb-4">
            <div class="text-lg font-ink font-bold tracking-wider"
              :class="tier.type === 'yearly' ? 'text-gold-300' : tier.type === 'quarterly' ? 'text-gold-400' : 'text-jade-400'">
              {{ tier.name }}
            </div>
            <div class="text-[10px] text-depth-500 mt-0.5">{{ tier.durationDays }} 天有效期</div>
          </div>

          <!-- Price -->
          <div class="text-center mb-4">
            <span class="text-2xl font-bold font-ink text-gold-400">{{ tier.price.toLocaleString() }}</span>
            <span class="text-xs text-depth-400 ml-1">仙玉</span>
            <div class="text-[10px] text-depth-500 mt-0.5">
              日均 {{ (tier.price / tier.durationDays).toFixed(1) }} 仙玉
            </div>
          </div>

          <!-- Benefits -->
          <div class="space-y-2 mb-5 flex-1">
            <div class="flex items-center gap-2 text-xs">
              <span class="w-1 h-1 rounded-full bg-jade-400 shrink-0" />
              <span class="text-depth-200">修炼加成</span>
              <span class="ml-auto font-bold text-jade-400">{{ tier.benefits.cultivationBonus }}</span>
            </div>
            <div class="flex items-center gap-2 text-xs">
              <span class="w-1 h-1 rounded-full bg-gold-400 shrink-0" />
              <span class="text-depth-200">坊市税费</span>
              <span class="ml-auto font-bold text-gold-400">{{ tier.benefits.marketTaxReduction }}</span>
            </div>
            <div class="flex items-center gap-2 text-xs">
              <span class="w-1 h-1 rounded-full bg-depth-400 shrink-0" />
              <span class="text-depth-200">最大修炼</span>
              <span class="ml-auto font-bold text-depth-100">{{ tier.benefits.maxCultivationHours }} 小时</span>
            </div>
            <div class="flex items-center gap-2 text-xs">
              <span class="w-1 h-1 rounded-full bg-jade-400 shrink-0" />
              <span class="text-depth-200">自动突破</span>
              <span class="ml-auto font-bold text-jade-400">✓</span>
            </div>
            <div class="flex items-center gap-2 text-xs">
              <span class="w-1 h-1 rounded-full bg-gold-400 shrink-0" />
              <span class="text-depth-200">专属称号</span>
              <span class="ml-auto font-bold text-gold-400">{{ tier.titleName }}</span>
            </div>
          </div>

          <!-- Action button -->
          <button
            class="w-full text-center py-2.5 rounded text-xs font-bold tracking-wider transition-all duration-200 disabled:opacity-40"
            :class="store.cardType === tier.type && store.isActive
              ? 'border border-jade/30 text-jade-400 bg-jade/5 hover:bg-jade/10'
              : 'border border-gold/30 text-gold-400 bg-gold/5 hover:bg-gold/10'"
            :disabled="isPurchasing !== null"
            @click="handlePurchase(tier.type)">
            <span v-if="isPurchasing === tier.type" class="inline-flex items-center gap-2">
              <span class="w-3 h-3 rounded-full border border-current border-t-transparent animate-spin" />
              购买中...
            </span>
            <span v-else-if="store.cardType === tier.type && store.isActive">续费</span>
            <span v-else>购买</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Benefit comparison note -->
    <div class="p-4 rounded-lg border border-white/5 bg-white/[0.01]">
      <h2 class="text-sm font-bold text-depth-200 mb-3 tracking-wider text-center">特权说明</h2>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-depth-400 leading-relaxed">
        <div>
          <span class="font-bold text-jade-400">修炼加成</span>：提升修炼时获得的修为速度，与斩仙台、宗门灵脉加成叠加
        </div>
        <div>
          <span class="font-bold text-gold-400">坊市税费减免</span>：在坊市购买物品时减免交易税，年卡完全免税
        </div>
        <div>
          <span class="font-bold text-depth-200">最大修炼时间</span>：延长单次持续修炼的时间上限（默认 8 小时）
        </div>
        <div>
          <span class="font-bold text-jade-400">自动突破</span>：修炼或离线收益结算时自动尝试突破，无需手动操作
        </div>
      </div>
    </div>

    <!-- Jade source note -->
    <div class="text-center text-[10px] text-depth-500">
      仙玉可在通天塔挑战中获得，每首次通关一层获得 1 仙玉
    </div>
  </div>
</template>
