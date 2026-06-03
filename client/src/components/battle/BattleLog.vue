<script setup lang="ts">
defineProps<{
  logs: string[]
}>()
</script>

<template>
  <div class="battle-log">
    <div v-for="(log, i) in logs" :key="i" class="battle-log__entry">{{ log }}</div>
    <div v-if="!logs.length" class="battle-log__empty">暂无战斗日志</div>
  </div>
</template>

<style scoped>
.battle-log {
  max-height: 120px; overflow-y: auto; padding: 8px 12px;
  background: rgba(var(--color-depth-900-rgb), 0.5); border-radius: 0.5rem;
  font-size: 11px; line-height: 1.6;
}
.battle-log__entry { color: rgba(var(--color-overlay-rgb), 0.5); }
.battle-log__empty { color: rgba(var(--color-overlay-rgb), 0.15); font-style: italic; }
</style>
