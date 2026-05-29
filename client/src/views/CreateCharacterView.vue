<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { createCharacter } from '../services/gameApi'
import { connectSocket } from '../services/socket'

const router = useRouter()
const auth = useAuthStore()
const name = ref('')
const gender = ref<'male' | 'female'>('male')
const loading = ref(false)
const error = ref('')

async function handleCreate() {
  if (!name.value) { error.value = '请输入角色名'; return }
  loading.value = true; error.value = ''
  try {
    const res: any = await createCharacter(name.value, gender.value)
    if (auth.token) connectSocket(auth.token)
    auth.setHasCharacter(true, name.value)
    router.push('/')
  } catch (err: any) {
    const msg = err?.response?.data?.message || ''
    if (msg.includes('已有角色')) { auth.setHasCharacter(true); router.push('/'); return }
    error.value = msg || '创建失败'
  } finally { loading.value = false }
}
</script>

<template>
  <div class="h-full flex items-center justify-center relative bg-depth-900 overflow-y-auto py-4">
    <div class="card card-gold w-full max-w-md mx-4 p-8 relative">
      <div class="text-center mb-6">
<h1 class="text-lg font-ink font-bold text-gold-400">创 建 角 色</h1>
        <p class="text-depth-300 text-xs mt-2">踏入修仙之路，开启你的传说</p>
      </div>

      <div v-if="error" class="bg-crimson-400/10 border border-crimson-400/20 text-crimson-400 px-4 py-2 rounded-lg mb-4 text-sm text-center">
        {{ error }}
      </div>

      <div class="space-y-5">
        <div>
          <label class="block text-xs text-depth-300 mb-1.5">道号</label>
          <input v-model="name" class="input-field" placeholder="2-8个中文 或 4-16位字母" maxlength="16" />
          <p class="text-[10px] text-depth-300 mt-1">创建后不可修改</p>
        </div>

        <div>
          <label class="block text-xs text-depth-300 mb-2">性别</label>
          <div class="flex gap-3">
            <button class="flex-1 py-3 rounded-lg border text-center transition-all"
                    :class="gender === 'male' ? 'border-gold-400 bg-gold-400/10 text-gold-400' : 'border-white/10 text-depth-300 hover:text-depth-100 hover:border-white/20'"
                    @click="gender = 'male'">
              <span class="text-xl block mb-1 font-ink">乾</span>
              <span class="text-xs">男</span>
            </button>
            <button class="flex-1 py-3 rounded-lg border text-center transition-all"
                    :class="gender === 'female' ? 'border-gold-400 bg-gold-400/10 text-gold-400' : 'border-white/10 text-depth-300 hover:text-depth-100 hover:border-white/20'"
                    @click="gender = 'female'">
              <span class="text-xl block mb-1 font-ink">坤</span>
              <span class="text-xs">女</span>
            </button>
          </div>
        </div>

        <div class="bg-white/5 rounded-lg p-4 border border-white/5">
          <h3 class="text-xs text-depth-300 mb-2 tracking-wider">初始属性</h3>
          <div class="grid grid-cols-2 gap-2 text-xs">
            <div class="text-depth-200">气血: <span class="text-crimson-400">100</span></div>
            <div class="text-depth-200">普攻: <span class="text-orange-400">20</span></div>
            <div class="text-depth-200">技能: <span class="text-yellow-400">15</span></div>
            <div class="text-depth-200">防御: <span class="text-blue-400">10</span></div>
            <div class="text-depth-200">暴击率: <span class="text-purple-400">5%</span></div>
            <div class="text-depth-200">闪避: <span class="text-jade-400">5%</span></div>
          </div>
        </div>

        <button class="btn-gold w-full py-3 text-base tracking-wider" :disabled="loading" @click="handleCreate">
          {{ loading ? '创建中...' : '踏入修仙路' }}
        </button>
      </div>
    </div>
  </div>
</template>
