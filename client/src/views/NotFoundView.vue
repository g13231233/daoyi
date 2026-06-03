<script setup lang="ts">
import { useRouter } from 'vue-router'
const router = useRouter()
</script>

<template>
  <div class="h-full flex flex-col items-center justify-center gap-5 px-4">
    <div class="text-6xl font-ink font-bold text-gold-400/30 tracking-[0.2em]">404</div>
    <div class="text-depth-400 text-sm tracking-wider">此路径不在道中</div>
    <button class="btn-gold px-6 py-2.5 text-sm tracking-wider" @click="router.push('/')">
      返回洞府
    </button>
  </div>
</template>
