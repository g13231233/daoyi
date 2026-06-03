<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useUiStore } from '../stores/ui'
import { useNotificationStore } from '../stores/notification'
import { getMails, claimMail, deleteMail, deleteReadMails, markMailRead, markAllMailRead } from '../services/gameApi'
import { qualityTextStyle, PILL_QUALITIES, MATERIAL_QUALITIES, ITEM_QUALITIES, FARM_HERB_QUALITIES } from '../utils/constants'

const ui = useUiStore()
const notif = useNotificationStore()

const mails = ref<any[]>([])
const unreadCount = ref(0)
const bagCapacity = ref(0)
const bagUsed = ref(0)
const loading = ref(false)
const isClaimingAll = ref(false)
const claimProgress = ref({ current: 0, total: 0 })
const showDeleteConfirm = ref(false)
const expandedMails = ref<Set<string>>(new Set())

const isBagFull = computed(() => bagCapacity.value > 0 && bagUsed.value >= bagCapacity.value)
const isBagNearlyFull = computed(() => bagCapacity.value > 0 && bagUsed.value >= bagCapacity.value * 0.85)

const currentPage = ref(1)
const pageSize = 10

const totalPages = computed(() => Math.max(1, Math.ceil(mails.value.length / pageSize)))
const pagedMails = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return mails.value.slice(start, start + pageSize)
})
const hasUnclaimed = computed(() => mails.value.some(m => !m.isClaimed && m.attachments?.length))
const hasDeletable = computed(() => mails.value.some(m => m.isRead && (m.isClaimed || !m.attachments?.length)))

onMounted(() => loadMails())

async function loadMails() {
  loading.value = true
  try {
    const r: any = await getMails()
    mails.value = r.data.mails || []
    unreadCount.value = r.data.unreadCount || 0
    bagCapacity.value = r.data.bagCapacity || 0
    bagUsed.value = r.data.bagUsed || 0
    notif.setCount('mail', unreadCount.value)
  } catch (e) { console.error(e) }
  finally { loading.value = false }
}

function toggleExpand(id: string) {
  if (expandedMails.value.has(id)) {
    expandedMails.value.delete(id)
  } else {
    expandedMails.value.add(id)
  }
}

async function handleMarkRead(mail: any) {
  if (mail.isRead) return
  try {
    await markMailRead(mail._id)
    mail.isRead = true
    unreadCount.value = Math.max(0, unreadCount.value - 1)
    notif.setCount('mail', unreadCount.value)
  } catch { /* ignore */ }
}

async function handleDelete(mailId: string) {
  try {
    await deleteMail(mailId)
    mails.value = mails.value.filter(m => m._id !== mailId)
    unreadCount.value = mails.value.filter(m => !m.isRead).length
    notif.setCount('mail', unreadCount.value)
    ui.showToast('删除成功', 'success')
    if (currentPage.value > totalPages.value) {
      currentPage.value = totalPages.value
    }
  } catch (e: any) {
    ui.showToast(e?.message || '删除失败', 'error')
  }
}

async function handleClaim(mail: any) {
  try {
    await claimMail(mail._id)
    mail.isClaimed = true
    mail.isRead = true
    ui.showToast('领取成功', 'success')
    unreadCount.value = Math.max(0, unreadCount.value - 1)
    notif.setCount('mail', unreadCount.value)
  } catch (e: any) {
    ui.showToast(e?.message || '领取失败', 'error')
  }
}

async function handleClaimAll() {
  const unclaimed = mails.value
    .filter(m => !m.isClaimed && m.attachments?.length)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())

  let claimedCount = 0

  if (unclaimed.length > 0) {
    if (isBagFull.value) {
      ui.showToast('包裹已满，无法领取附件', 'error')
    } else {
      // Flatten to attachments for progress tracking
      const allItems: { mailId: string }[] = []
      for (const mail of unclaimed) {
        for (const _ of mail.attachments) {
          allItems.push({ mailId: mail._id })
        }
      }

      isClaimingAll.value = true
      claimProgress.value = { current: 0, total: allItems.length }

      for (const mail of unclaimed) {
        try {
          await claimMail(mail._id)
          mail.isClaimed = true
          mail.isRead = true
          claimedCount++
          claimProgress.value.current += mail.attachments.length
        } catch (e: any) {
          const msg = e?.message || '领取失败'
          if (msg.includes('背包') || msg.includes('空间')) {
            ui.showToast('背包已满，领取终止', 'error')
          } else {
            ui.showToast(msg, 'error')
          }
          break
        }
      }

      isClaimingAll.value = false
    }
  }

  // Mark all remaining unread mails as read
  try {
    await markAllMailRead()
    mails.value.forEach(m => { m.isRead = true })
  } catch { /* best effort */ }

  unreadCount.value = 0
  notif.setCount('mail', 0)
  if (claimedCount > 0) {
    ui.showToast(`领取完成，共领取 ${claimedCount} 封邮件`, 'success')
  } else if (unclaimed.length === 0) {
    ui.showToast('没有未读邮件', 'info')
  }
}

function handleDeleteRead() {
  if (!hasDeletable.value) {
    ui.showToast('没有可删除的已读邮件', 'info')
    return
  }
  showDeleteConfirm.value = true
}

async function confirmDeleteRead() {
  try {
    const r: any = await deleteReadMails()
    showDeleteConfirm.value = false
    await loadMails()
    ui.showToast(`已删除 ${r.data?.deletedCount || 0} 封邮件`, 'success')
    if (currentPage.value > totalPages.value) {
      currentPage.value = totalPages.value
    }
  } catch (e: any) {
    ui.showToast(e?.message || '删除失败', 'error')
  }
}

function prevPage() {
  if (currentPage.value > 1) currentPage.value--
}

function nextPage() {
  if (currentPage.value < totalPages.value) currentPage.value++
}

function canDelete(mail: any): boolean {
  // 无附件的已读邮件可直接删除（如世界BOSS失败补偿邮件）
  return mail.isRead && (mail.isClaimed || !mail.attachments?.length)
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr)
  const now = new Date()
  const diff = now.getTime() - d.getTime()
  const days = Math.floor(diff / 86400000)
  if (days === 0) return '今天'
  if (days === 1) return '昨天'
  return `${d.getMonth() + 1}/${d.getDate()}`
}

function getItemQuality(att: any): string | undefined {
  if (att.quality) return att.quality
  // 对于没有直接 quality 字段的道具，从常亮表中查找
  return PILL_QUALITIES[att.name] || ITEM_QUALITIES[att.name] || MATERIAL_QUALITIES[att.name] || FARM_HERB_QUALITIES[att.name] || undefined
}

function getItemStyle(att: any): Record<string, string> {
  const q = getItemQuality(att)
  return q ? qualityTextStyle(q) : { color: '#a0a0b0' }
}
</script>

<template>
  <div class="max-w-3xl mx-auto space-y-4">
    <!-- Header -->
    <div class="flex items-center justify-between animate-fade-in">
      <div class="flex items-center gap-3">
        <h1 class="text-xl font-ink font-bold text-gold-400 tracking-[0.08em]">邮 箱</h1>
        <span v-if="unreadCount > 0"
              class="text-[11px] text-crimson-400 bg-crimson-400/10 px-2.5 py-0.5 rounded-full border border-crimson-400/15">
          {{ unreadCount }} 未读
        </span>
      </div>
      <div class="text-[11px] text-depth-500 font-mono">
        第 {{ currentPage }} / {{ totalPages }} 页
      </div>
    </div>

    <!-- Bag full warning -->
    <div v-if="isBagFull"
         class="flex items-center gap-3 px-4 py-3 rounded-lg border animate-fade-in"
         style="border-color: rgba(212,165,116,0.25);background: rgba(212,165,116,0.08)">
      <svg class="w-5 h-5 shrink-0" style="color:#d4a574" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
        <line x1="12" y1="9" x2="12" y2="13"/>
        <line x1="12" y1="17" x2="12.01" y2="17"/>
      </svg>
      <span class="text-xs tracking-wider leading-relaxed" style="color:#d4a574">
        包裹已满（{{ bagUsed }}/{{ bagCapacity }}），
        <span class="text-depth-300">请先</span>
        <router-link to="/bag" class="font-medium underline underline-offset-2 hover:brightness-110" style="color:#d4a574">整理包裹</router-link>
        <span class="text-depth-300">后再领取邮件附件</span>
      </span>
    </div>
    <div v-else-if="isBagNearlyFull"
         class="flex items-center gap-3 px-4 py-3 rounded-lg border animate-fade-in"
         style="border-color: rgba(110,231,183,0.15);background: rgba(110,231,183,0.05)">
      <svg class="w-5 h-5 shrink-0" style="color:#6ee7b7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
        <line x1="12" y1="9" x2="12" y2="13"/>
        <line x1="12" y1="17" x2="12.01" y2="17"/>
      </svg>
      <span class="text-xs tracking-wider leading-relaxed" style="color:#6ee7b7">
        包裹空间紧张（{{ bagUsed }}/{{ bagCapacity }}），建议及时<router-link to="/bag" class="font-medium underline underline-offset-2 hover:brightness-110" style="color:#6ee7b7">整理包裹</router-link>
      </span>
    </div>

    <!-- Action bar -->
    <div class="flex items-center gap-2 animate-fade-in">
      <button class="btn-primary btn-sm tracking-wider"
              :class="{ 'opacity-50 cursor-not-allowed': isClaimingAll || isBagFull }"
              :disabled="isClaimingAll || isBagFull"
              :title="isBagFull ? '包裹已满，请先整理' : ''"
              @click="handleClaimAll">
        {{ isClaimingAll ? '领取中...' : '一键领取' }}
      </button>
      <button class="btn-secondary btn-sm tracking-wider"
              :class="!hasDeletable ? 'opacity-40 cursor-not-allowed' : ''"
              :disabled="!hasDeletable"
              @click="handleDeleteRead">
        删除已读
      </button>
    </div>

    <!-- Progress bar -->
    <div v-if="isClaimingAll" class="animate-fade-in">
      <div class="flex items-center gap-3">
        <div class="flex-1 h-2 rounded-full overflow-hidden"
             style="background: rgba(var(--color-overlay-rgb), 0.06)">
          <div class="h-full rounded-full transition-all duration-300"
               style="background: linear-gradient(90deg, #6ee7b7, #34d399);"
               :style="{ width: (claimProgress.total > 0 ? (claimProgress.current / claimProgress.total) * 100 : 0) + '%' }">
          </div>
        </div>
        <span class="text-[11px] text-jade-400 shrink-0 font-mono">
          {{ claimProgress.current }} / {{ claimProgress.total }}
        </span>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <span class="text-depth-400 text-sm animate-breathe tracking-wider">加载中...</span>
    </div>

    <!-- Empty state -->
    <div v-else-if="mails.length === 0" class="flex flex-col items-center justify-center py-20 animate-fade-in">
      <svg class="w-12 h-12 text-depth-500 mb-4 opacity-40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">
        <rect x="2" y="4" width="20" height="16" rx="2"/>
        <path d="M22 7l-10 7L2 7"/>
      </svg>
      <span class="text-sm text-depth-400 tracking-wider">暂无邮件</span>
    </div>

    <!-- Mail list -->
    <div v-else class="space-y-2 animate-fade-in">
      <div v-for="mail in pagedMails" :key="mail._id"
           class="card p-4 transition-all duration-200"
           :class="{ 'card-gold': !mail.isRead }"
           @click="handleMarkRead(mail)">
        <div class="flex items-start gap-3">
          <!-- Unread dot -->
          <div class="pt-1.5 shrink-0">
            <span v-if="!mail.isRead"
                  class="block w-2 h-2 rounded-full bg-jade-400"
                  style="box-shadow: 0 0 6px rgba(110,231,183,0.4)"></span>
          </div>

          <!-- Main content -->
          <div class="flex-1 min-w-0">
            <!-- Title row -->
            <div class="flex items-center gap-2 cursor-pointer" @click.stop="toggleExpand(mail._id)">
              <h3 class="text-sm font-bold truncate transition-colors duration-200"
                  :class="mail.isRead ? 'text-depth-300' : 'text-depth-100'">
                {{ mail.title || '(无标题)' }}
              </h3>
              <svg class="w-3 h-3 shrink-0 text-depth-500 transition-transform duration-200"
                   :class="expandedMails.has(mail._id) ? 'rotate-180' : ''"
                   viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </div>

            <!-- Meta -->
            <div class="flex items-center gap-2 mt-1">
              <span class="text-[11px] text-depth-500">{{ mail.sender || '系统' }}</span>
              <span class="w-px h-3 bg-white/[0.06] shrink-0"></span>
              <span class="text-[11px] text-depth-500">{{ formatDate(mail.createdAt) }}</span>
              <span v-if="mail.isClaimed"
                    class="text-[10px] text-depth-500 bg-white/[0.03] px-1.5 py-0.5 rounded">已领取</span>
            </div>

            <!-- Content (expandable) -->
            <div v-if="expandedMails.has(mail._id) && mail.content"
                 class="text-xs text-depth-400 mt-2 leading-relaxed p-2.5 rounded"
                 style="background: rgba(var(--color-overlay-rgb), 0.02); border: var(--border-section)">
              {{ mail.content }}
            </div>

            <!-- Attachment info -->
            <div v-if="mail.attachments?.length"
                 class="mt-2 flex flex-wrap items-center gap-1.5">
              <span class="text-[10px] text-gold-400/80 bg-gold-400/5 px-2 py-0.5 rounded border border-gold-400/10">
                附件 {{ mail.attachments.length }} 件
              </span>
              <div v-if="expandedMails.has(mail._id)" class="inline">
                <template v-for="(att, ai) in mail.attachments" :key="ai">
                  <span class="text-[10px] leading-relaxed tracking-wider"
                        :style="getItemStyle(att)">
                    {{ att.name }}<template v-if="att.quantity > 1"> ×{{ att.quantity }}</template>
                  </span>
                  <span v-if="ai < mail.attachments.length - 1" class="text-depth-500 text-[10px]">、</span>
                </template>
              </div>
            </div>
          </div>

          <!-- Actions -->
          <div class="flex gap-1.5 shrink-0 pt-0.5">
            <button v-if="!mail.isClaimed && mail.attachments?.length"
                    class="text-[10px] px-2.5 py-1.5 rounded-lg font-medium tracking-wider transition-all duration-200 border"
                    :class="isBagFull ? 'opacity-50 cursor-not-allowed' : ''"
                    :title="isBagFull ? '包裹已满，请先整理' : ''"
                    :disabled="isBagFull"
                    style="color:#6ee7b7;border-color:rgba(110,231,183,0.25);background:rgba(110,231,183,0.08)"
                    @click.stop="isBagFull ? ui.showToast('包裹已满，请先整理再领取', 'error') : handleClaim(mail)">
              {{ isBagFull ? '包裹已满' : '领取' }}
            </button>
            <button v-else-if="mail.isClaimed"
                    class="text-[10px] px-2.5 py-1.5 rounded-lg text-depth-500 bg-white/[0.02] border border-white/[0.04] cursor-default">
              已领取
            </button>
            <button :class="canDelete(mail)
              ? 'text-depth-400 hover:text-crimson-400 border-white/[0.06] hover:border-crimmon-400/30'
              : 'text-depth-600 cursor-not-allowed border-white/[0.03]'"
                    class="text-[10px] px-2.5 py-1.5 rounded-lg font-medium transition-all duration-200 border bg-white/[0.02]"
                    :disabled="!canDelete(mail)"
                    :title="!canDelete(mail) ? (mail.isRead ? '请先领取附件' : '请先阅读邮件') : ''"
                    @click.stop="canDelete(mail) && handleDelete(mail._id)">
              删除
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Pagination -->
    <div v-if="mails.length > pageSize" class="flex items-center justify-center gap-4 pt-2 pb-4 animate-fade-in">
      <button class="flex items-center gap-1 text-xs text-depth-400 hover:text-depth-200 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              :disabled="currentPage <= 1"
              @click="prevPage">
        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
        上一页
      </button>
      <span class="text-xs text-depth-500 font-mono">{{ currentPage }} / {{ totalPages }}</span>
      <button class="flex items-center gap-1 text-xs text-depth-400 hover:text-depth-200 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              :disabled="currentPage >= totalPages"
              @click="nextPage">
        下一页
        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="9 18 15 12 9 6"/>
        </svg>
      </button>
    </div>

    <!-- Delete read confirmation dialog -->
    <Teleport to="body">
      <div v-if="showDeleteConfirm" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)"
           @click.self="showDeleteConfirm = false">
        <div class="relative w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border p-6"
             style="border-color: rgba(var(--color-overlay-rgb), 0.06); background: var(--bg-modal-content);">
          <h2 class="text-base font-ink font-bold text-depth-100 mb-1 text-center tracking-wider">删 除 确 认</h2>
          <div class="ink-divider my-4"></div>
          <p class="text-sm text-depth-300 text-center leading-relaxed">
            确定删除所有已读邮件？
          </p>
          <p class="text-xs text-depth-500 text-center mt-2">
            未读邮件和未领取附件的邮件不会被删除
          </p>
          <div class="flex gap-3 mt-6">
            <button class="btn-secondary flex-1 py-2.5 tracking-wider" @click="showDeleteConfirm = false">
              取消
            </button>
            <button class="flex-1 py-2.5 tracking-wider rounded-lg font-medium transition-all duration-200 border"
                    style="color:#f87171;border-color:rgba(248,113,113,0.3);background:rgba(248,113,113,0.08)"
                    @click="confirmDeleteRead">
              确认删除
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>