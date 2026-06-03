<script setup lang="ts">
defineProps<{
  type: string
  name: string
  value?: number
  duration?: number
}>()
</script>

<template>
  <div class="status-text" :class="[`status-${type}`]" :title="`${name}${duration ? ` · ${Math.ceil(duration)}s` : ''}${value ? ` · ${value}` : ''}`">
    <span class="status-text__name">{{ name }}</span>
    <span v-if="duration" class="status-text__duration">{{ Math.ceil(duration) }}s</span>
    <span v-else-if="value && value > 0" class="status-text__value">{{ value }}</span>
  </div>
</template>

<style scoped>
.status-text {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 10px;
  line-height: 1.4;
  cursor: default;
  border: 1px solid var(--border-subtle-3);
}
.status-text__name { }
.status-text__duration { color: rgba(var(--color-overlay-rgb), 0.7); }
.status-text__value { color: rgba(var(--color-overlay-rgb), 0.7); }

.status-burn { background: rgba(251,146,60,0.15); border-color: rgba(251,146,60,0.25); color: #fb923c; }
.status-shield { background: rgba(96,165,250,0.15); border-color: rgba(96,165,250,0.25); color: #60a5fa; }
.status-heal_block { background: rgba(180,180,180,0.12); border-color: rgba(180,180,180,0.2); color: #aaa; }
.status-dodge { background: rgba(168,165,160,0.12); border-color: rgba(168,165,160,0.2); color: #a8a5a0; }
.status-sword { background: rgba(250,204,21,0.15); border-color: rgba(250,204,21,0.25); color: #facc15; }
.status-heart_demon { background: rgba(192,132,252,0.15); border-color: rgba(192,132,252,0.25); color: #c084fc; }
.status-attack_boost { background: rgba(251,146,60,0.12); border-color: rgba(251,146,60,0.2); color: #fb923c; }
.status-regen { background: rgba(52,211,153,0.15); border-color: rgba(52,211,153,0.25); color: #34d399; }
.status-steal { background: rgba(244,114,182,0.15); border-color: rgba(244,114,182,0.25); color: #f472b6; }
.status-armor { background: rgba(96,165,250,0.12); border-color: rgba(96,165,250,0.2); color: #60a5fa; }
.status-danger { background: rgba(239,68,68,0.2); border-color: rgba(239,68,68,0.4); color: #ef4444; animation: pulse-danger 1.5s ease-in-out infinite; }
.status-titan { background: rgba(250,204,21,0.12); border-color: rgba(250,204,21,0.2); color: #facc15; }
.status-blood_cost { background: rgba(185,28,28,0.15); border-color: rgba(185,28,28,0.25); color: #b91c1c; }
.status-pudo { background: rgba(212,165,116,0.12); border-color: rgba(212,165,116,0.2); color: #d4a574; }
.status-yuhuo { background: rgba(96,165,250,0.12); border-color: rgba(96,165,250,0.2); color: #60a5fa; }
.status-wuse { background: rgba(192,132,252,0.12); border-color: rgba(192,132,252,0.2); color: #c084fc; }

@keyframes pulse-danger {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.6; }
}
</style>
