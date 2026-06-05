<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { useNotificationStore } from '../stores/notification'
import { getSkillTreeInfo, allocateSkillPoint, resetSkillTree } from '../services/gameApi'
import { SKILL_TREE_BRANCHES } from '../utils/constants'

const characterStore = useCharacterStore()
const ui = useUiStore()
const notif = useNotificationStore()

const skillPoints = ref(0)
const skillTree = ref<Record<string, number>>({ combat: 0, farm: 0, alchemy: 0, cultivation: 0 })
const loading = ref(false)
const resetLoading = ref(false)
const selectedBranch = ref('combat')
const hoveredNode = ref<number | null>(null)
const showReset = ref(false)

onMounted(() => {
  notif.setCount('skill-tree', 0)
  loadSkillTree()
})

async function loadSkillTree() {
  loading.value = true
  try {
    const r: any = await getSkillTreeInfo()
    if (r.data) {
      skillPoints.value = r.data.skillPoints || 0
      skillTree.value = r.data.skillTree || { combat: 0, farm: 0, alchemy: 0, cultivation: 0 }
    }
  } catch (e: any) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

async function handleAllocate(branch: string) {
  if (skillPoints.value <= 0) {
    ui.showToast('技能点不足，突破大境界可获得技能点', 'error')
    return
  }
  if ((skillTree.value[branch] || 0) >= 12) {
    ui.showToast('该分支已满级', 'error')
    return
  }
  try {
    const r: any = await allocateSkillPoint(branch)
    if (r.data) {
      skillPoints.value = r.data.skillPoints
      skillTree.value = r.data.skillTree
      notif.setCount('skill-tree', skillPoints.value > 0 ? 1 : 0)
    }
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || e?.message || '加点失败', 'error')
  }
}

function handleResetClick() {
  if (totalPointsAllocated.value === 0) {
    ui.showToast('暂无已分配悟道点，无需重置', 'info')
    return
  }
  showReset.value = true
}

async function handleReset() {
  resetLoading.value = true
  try {
    await resetSkillTree()
    await loadSkillTree()
    ui.showToast('已重置悟道图，所有悟道点已返还', 'success')
    showReset.value = false
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '需要消耗忘尘丹才能重置', 'error')
  } finally {
    resetLoading.value = false
  }
}

const selectedBranchData = computed(() => {
  return SKILL_TREE_BRANCHES.find(b => b.id === selectedBranch.value)
})

const nodeDetails: Record<string, string[]> = {
  combat: [
    '普攻伤害+1% 技能伤害+1% 暴击率+0.5% 暴击伤害+2%',
    '普攻伤害+1.5% 技能伤害+1.5% 暴击率+0.5% 暴击伤害+3%',
    '普攻伤害+2% 技能伤害+2% 暴击率+0.5% 暴击伤害+3%',
    '普攻伤害+2.5% 技能伤害+2.5% 暴击率+1% 暴击伤害+4%',
    '普攻伤害+3% 技能伤害+3% 暴击率+1% 暴击伤害+4%',
    '普攻伤害+3.5% 技能伤害+3.5% 暴击率+1% 暴击伤害+5%',
    '普攻伤害+4% 技能伤害+4% 暴击率+1% 暴击伤害+5%',
    '普攻伤害+4.5% 技能伤害+4.5% 暴击率+1% 暴击伤害+6%',
    '普攻伤害+5% 技能伤害+5% 暴击率+1.5% 暴击伤害+6%',
    '普攻伤害+5.5% 技能伤害+5.5% 暴击率+1.5% 暴击伤害+7%',
    '普攻伤害+6% 技能伤害+6% 暴击率+1.5% 暴击伤害+7%',
    '普攻伤害+7% 技能伤害+7% 暴击率+2% 暴击伤害+8%',
  ],
  farm: [
    '灵田产出+3%', '灵田产出+4%', '灵田产出+5%', '灵田产出+6%',
    '灵田产出+7%', '灵田产出+8%', '灵田产出+9%', '灵田产出+10%',
    '灵田产出+11%', '灵田产出+12%', '灵田产出+14%', '灵田产出+16%',
  ],
  alchemy: [
    '炼丹产出+3%', '炼丹产出+4%', '炼丹产出+5%', '炼丹产出+6%',
    '炼丹产出+7%', '炼丹产出+8%', '炼丹产出+9%', '炼丹产出+10%',
    '炼丹产出+11%', '炼丹产出+12%', '炼丹产出+14%', '炼丹产出+16%',
  ],
  cultivation: [
    '修炼速度+3%', '修炼速度+4%', '修炼速度+5%', '修炼速度+6%',
    '修炼速度+7%', '修炼速度+8%', '修炼速度+9%', '修炼速度+10%',
    '修炼速度+11%', '修炼速度+12%', '修炼速度+14%', '修炼速度+16%',
  ],
}

const branchColors: Record<string, string> = {
  combat: '#e74c3c',
  farm: '#2ecc71',
  alchemy: '#9b59b6',
  cultivation: '#f39c12',
}

const branchGradients: Record<string, string> = {
  combat: 'linear-gradient(135deg, #e74c3c, #c0392b)',
  farm: 'linear-gradient(135deg, #2ecc71, #27ae60)',
  alchemy: 'linear-gradient(135deg, #9b59b6, #8e44ad)',
  cultivation: 'linear-gradient(135deg, #f39c12, #e67e22)',
}

const branchIcons: Record<string, string> = {
  combat: '⚔️', farm: '🌿', alchemy: '⚗️', cultivation: '🧘',
}

function getNodeStatus(branchId: string, level: number): 'allocated' | 'available' | 'locked' {
  const current = skillTree.value[branchId] || 0
  if (level <= current) return 'allocated'
  if (level === current + 1 && skillPoints.value > 0) return 'available'
  return 'locked'
}

const totalPointsAllocated = computed(() => {
  let total = 0
  for (const v of Object.values(skillTree.value)) {
    total += v as number
  }
  return total
})
</script>

<template>
  <div class="st">
    <!-- Header -->
    <div class="st-hd">
      <h1 class="st-tt">悟道图</h1>
      <p class="st-sub">每突破一个大境界获得1悟道点</p>
    </div>

    <!-- Top bar -->
    <div class="st-top">
      <div class="st-orb">
        <span class="st-orb-n">{{ skillPoints }}</span>
        <span class="st-orb-l">技能点</span>
      </div>
      <span class="st-used">已分配 {{ totalPointsAllocated }}/12</span>
    </div>

    <!-- Branch tabs -->
    <div class="st-tabs">
      <button
        v-for="branch in SKILL_TREE_BRANCHES"
        :key="branch.id"
        class="st-tab"
        :class="{ active: selectedBranch === branch.id }"
        :style="selectedBranch === branch.id ? {
          borderColor: branchColors[branch.id],
          boxShadow: `0 0 12px ${branchColors[branch.id]}30`,
        } : {}"
        @click="selectedBranch = branch.id"
      >
        <span class="st-tab-lv">{{ skillTree[branch.id] || 0 }}/{{ branch.maxLevel }}</span>
        <span class="st-tab-n">{{ branch.name }}</span>
      </button>
    </div>

    <!-- Detail -->
    <div class="st-detail" v-if="selectedBranchData">
      <div class="st-dh">
        <div class="st-di">
          <span class="st-di-i">{{ branchIcons[selectedBranch] }}</span>
          <span class="st-di-n">{{ selectedBranchData.name }}</span>
          <span class="st-di-d">{{ selectedBranchData.description }}</span>
        </div>
        <div class="st-dh-actions">
          <button v-if="!showReset" class="st-rst-sm has" @click="handleResetClick">重置</button>
          <div v-else class="st-rstc-sm">
            <span>消耗 <b style="color:#f472b6">忘尘丹</b></span>
            <button :disabled="resetLoading" @click="handleReset">确认</button>
            <button @click="showReset = false">取消</button>
          </div>
          <button
            class="st-add"
            :disabled="skillPoints <= 0 || (skillTree[selectedBranch] || 0) >= 12"
            :style="{ background: branchGradients[selectedBranch] }"
            @click="handleAllocate(selectedBranch)"
          >
            + 加点
          </button>
        </div>
      </div>

      <!-- Progress bar -->
      <div class="st-barw">
        <div
          class="st-barf"
          :style="{
            width: ((skillTree[selectedBranch] || 0) / 12 * 100) + '%',
            background: branchGradients[selectedBranch],
          }"
        ></div>
        <span class="st-barl">{{ skillTree[selectedBranch] || 0 }} / 12</span>
      </div>

      <!-- Nodes row -->
      <div class="st-nodes">
        <div
          v-for="lvl in 12"
          :key="lvl"
          class="st-nd"
          @mouseenter="hoveredNode = lvl"
          @mouseleave="hoveredNode = null"
          @click="getNodeStatus(selectedBranch, lvl) === 'available' && handleAllocate(selectedBranch)"
        >
          <div
            class="st-nd-d"
            :class="{
              'nd-on': lvl <= (skillTree[selectedBranch] || 0),
              'nd-av': lvl === (skillTree[selectedBranch] || 0) + 1 && skillPoints > 0,
              'nd-off': lvl > (skillTree[selectedBranch] || 0) + 1,
            }"
            :style="lvl <= (skillTree[selectedBranch] || 0) ? { background: branchGradients[selectedBranch], borderColor: branchColors[selectedBranch] } : {}"
          >
            <span v-if="lvl <= (skillTree[selectedBranch] || 0)">✓</span>
            <span v-else-if="lvl === (skillTree[selectedBranch] || 0) + 1 && skillPoints > 0">+</span>
            <span v-else>{{ lvl }}</span>
          </div>
          <span class="st-nd-l">{{ lvl }}层</span>
        </div>
      </div>

      <!-- Hover popup -->
      <transition name="f">
        <div v-if="hoveredNode !== null" class="st-pop">
          <span class="st-pop-t">{{ selectedBranchData.name }} · 第{{ hoveredNode }}层</span>
          <span class="st-pop-b">{{ nodeDetails[selectedBranch]?.[hoveredNode - 1] || '' }}</span>
          <span class="st-pop-s" :class="getNodeStatus(selectedBranch, hoveredNode)">{{
            getNodeStatus(selectedBranch, hoveredNode) === 'allocated' ? '已激活' :
            getNodeStatus(selectedBranch, hoveredNode) === 'available' ? '可加点' : '未解锁'
          }}</span>
        </div>
      </transition>
    </div>

    <div v-if="loading" class="st-mask"><div class="st-sp"></div></div>
  </div>
</template>

<style scoped>
.st {
  max-width: 680px; margin: 0 auto; padding: 24px 16px 40px; position: relative;
}
.st-hd { text-align: center; margin-bottom: 20px; }
.st-tt {
  font-size: 15px; font-weight: 700;
  color: #d4a574;
  font-family: 'Noto Serif SC', 'STSong', serif;
  letter-spacing: 0.12em;
  margin: 0;
}
.st-sub {
  font-size: 12px; color: var(--text-muted,#6a5f4e);
  letter-spacing: 2px; margin: 4px 0 0;
  font-family: 'Noto Serif SC', 'STSong', serif;
}

/* Top bar */
.st-top {
  display: flex; align-items: center; gap: 12px;
  padding: 10px 16px; margin-bottom: 16px;
  border: 1px solid var(--border-subtle,#2a2a35);
  background: var(--bg-depth-900,#0d0d14);
}
.st-orb { display: flex; align-items: baseline; gap: 5px; }
.st-orb-n { font-size: 20px; font-weight: 700; color: var(--gold,#d4a574); }
.st-orb-l { font-size: 11px; color: var(--text-muted,#6a5f4e); letter-spacing: 1px; }
.st-used { margin-left: auto; font-size: 12px; color: var(--text-muted,#5a4f3e); }
.st-rst {
  padding: 4px 10px; border: 1px solid var(--border-subtle,#2a2a35);
  background: transparent; color: var(--text-muted,#5a4f3e);
  font-size: 11px; cursor: pointer; letter-spacing: 1px;
}
.st-rst:hover { border-color: rgba(244,114,182,0.3); color: #f472b6; }
.st-rstc { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--text-muted,#6a5f4e); }
.st-rstc button {
  padding: 2px 8px; border: 1px solid var(--border-subtle,#2a2a35);
  background: transparent; color: var(--text-secondary,#8a7e6b);
  font-size: 11px; cursor: pointer;
}
.st-rstc button:first-of-type { border-color: rgba(244,114,182,0.3); color: #f472b6; }
.st-rstc button:disabled { opacity: 0.4; cursor: not-allowed; }

/* Branch tabs */
.st-tabs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 16px; }
.st-tab {
  padding: 10px 4px; text-align: center; cursor: pointer;
  background: var(--bg-depth-800,#12121a);
  border: 1px solid var(--border-subtle,#2a2a35);
  transition: all 0.25s;
}
.st-tab:hover { border-color: var(--text-muted,#5a4f3e); }
.st-tab.active { background: var(--bg-depth-700,#1a1a25); }
.st-tab-lv { display: block; font-size: 18px; font-weight: 700; color: var(--jade,#6ee7b7); margin-bottom: 2px; }
.st-tab-n { font-size: 13px; color: var(--text-secondary,#b0a898); letter-spacing: 1px; }
.st-tab.active .st-tab-n { color: var(--text-primary,#e8e0d0); }

/* Detail */
.st-detail { padding: 16px; background: var(--bg-depth-900,#0d0d14); border: 1px solid var(--border-subtle,#2a2a35); }
.st-dh { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.st-di { display: flex; align-items: center; gap: 8px; }
.st-di-i { font-size: 18px; }
.st-di-n { font-size: 15px; font-weight: 600; color: var(--text-primary,#e8e0d0); letter-spacing: 2px; }
.st-di-d { font-size: 12px; color: var(--text-muted,#8a7e6b); }
.st-dh-actions { display: flex; align-items: center; gap: 8px; }
.st-rst-sm {
  padding: 6px 12px; border: 1px solid var(--border-subtle,#2a2a35);
  background: transparent; color: var(--text-muted,#5a4f3e);
  font-size: 12px; letter-spacing: 1px; cursor: pointer;
}
.st-rst-sm:hover { border-color: rgba(244,114,182,0.3); color: #f472b6; }
.st-rstc-sm { display: flex; align-items: center; gap: 4px; font-size: 11px; color: var(--text-muted,#6a5f4e); }
.st-rstc-sm button {
  padding: 4px 8px; border: 1px solid var(--border-subtle,#2a2a35);
  background: transparent; color: var(--text-secondary,#8a7e6b);
  font-size: 11px; cursor: pointer;
}
.st-rstc-sm button:first-of-type { border-color: rgba(244,114,182,0.3); color: #f472b6; }
.st-rstc-sm button:disabled { opacity: 0.4; cursor: not-allowed; }
.st-add {
  padding: 6px 16px; border: none; color: #fff;
  font-size: 13px; font-weight: 600; cursor: pointer; letter-spacing: 1px;
}
.st-add:disabled { opacity: 0.3; cursor: not-allowed; }
.st-add:not(:disabled):hover { opacity: 0.85; }

/* Progress bar */
.st-barw { height: 6px; background: var(--bg-depth-700,#1a1a25); position: relative; margin-bottom: 20px; }
.st-barf { height: 100%; transition: width 0.3s; }
.st-barl { position: absolute; right: 6px; top: 50%; transform: translateY(-50%); font-size: 9px; color: var(--text-muted,#6a5f4e); }

/* Nodes row */
.st-nodes { display: flex; gap: 6px; justify-content: space-between; margin-bottom: 14px; }
.st-nd { display: flex; flex-direction: column; align-items: center; gap: 4px; cursor: default; }
.st-nd-d {
  width: 28px; height: 28px; border-radius: 50%;
  border: 2px solid var(--border-subtle,#262633);
  background: var(--bg-depth-800,#12121a);
  display: flex; align-items: center; justify-content: center;
  font-size: 11px; font-weight: 700; color: var(--text-muted,#4a3f2e);
  transition: all 0.2s;
}
.nd-on { color: #fff; box-shadow: 0 0 6px rgba(0,0,0,0.2); }
.nd-av {
  border-color: var(--jade,#6ee7b7); color: var(--jade,#6ee7b7);
  cursor: pointer; animation: pul 1.5s ease-in-out infinite;
}
.nd-av:hover { background: rgba(110,231,183,0.12); transform: scale(1.1); }
.nd-off { opacity: 0.4; }
.st-nd-l { font-size: 10px; color: var(--text-muted,#5a4f3e); white-space: nowrap; }

@keyframes pul {
  0%, 100% { box-shadow: 0 0 0 0 rgba(110,231,183,0); }
  50% { box-shadow: 0 0 8px 2px rgba(110,231,183,0.15); }
}

/* Hover popup */
.st-pop {
  padding: 10px 14px; background: var(--bg-depth-700,#1a1a25);
  border: 1px solid var(--border-subtle,#2a2a35);
  display: flex; flex-direction: column; gap: 4px;
}
.st-pop-t { font-size: 12px; font-weight: 600; color: var(--text-primary,#e8e0d0); }
.st-pop-b { font-size: 12px; color: var(--jade,#6ee7b7); letter-spacing: 0.5px; }
.st-pop-s { font-size: 11px; letter-spacing: 1px; }
.st-pop-s.allocated { color: #6ee7b7; }
.st-pop-s.available { color: #6ee7b7; }
.st-pop-s.locked { color: #5a4f3e; }

.f-enter-active, .f-leave-active { transition: opacity 0.2s; }
.f-enter-from, .f-leave-to { opacity: 0; }

.st-mask { position: absolute; inset: 0; background: rgba(10,10,15,0.7); display: flex; align-items: center; justify-content: center; z-index: 10; }
.st-sp { width: 26px; height: 26px; border: 2px solid var(--border-subtle,#2a2a35); border-top-color: var(--jade,#6ee7b7); border-radius: 50%; animation: sk 0.7s linear infinite; }
@keyframes sk { to { transform: rotate(360deg); } }

@media (max-width: 640px) {
  .st { padding: 16px 10px 32px; }
  .st-tt { font-size: 20px; letter-spacing: 6px; }
  .st-di-d { display: none; }
  .st-nd-d { width: 22px; height: 22px; font-size: 10px; }
  .st-nodes { gap: 3px; }
  .st-tab-lv { font-size: 15px; }
  .st-tab-n { font-size: 12px; }
}
</style>
