<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const router = useRouter()
const auth = useAuthStore()
const username = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')

async function handleLogin() {
  if (!username.value || !password.value) { error.value = '请输入用户名和密码'; return }
  loading.value = true; error.value = ''
  try {
    const data = await auth.login(username.value, password.value)
    router.push(data.hasCharacter ? '/' : '/create-character')
  } catch (err: any) {
    error.value = err?.response?.data?.message || err?.data?.message || '登录失败'
  } finally { loading.value = false }
}
</script>

<template>
  <div class="h-full flex items-center justify-center relative bg-depth-900 overflow-y-auto py-4">
    <div class="card card-gold w-full max-w-sm mx-4 p-6 relative">
      <div class="text-center mb-4">
        <img src="/img/logo.png" alt="道奕" class="h-40 object-contain mx-auto" />
        <p class="text-depth-300 text-xs mt-1 tracking-[0.1em]">— 放置挂机 · 修仙之旅 —</p>
      </div>

      <div v-if="error" class="bg-crimson-400/10 border border-crimson-400/20 text-crimson-400 px-4 py-2.5 rounded-lg mb-4 text-sm text-center">
        {{ error }}
      </div>

      <div class="space-y-4">
        <div>
          <label class="block text-xs text-depth-300 mb-1.5">道号</label>
          <input v-model="username" class="input-field" placeholder="4-16位字母数字" />
        </div>
        <div>
          <label class="block text-xs text-depth-300 mb-1.5">密码</label>
          <input v-model="password" type="password" class="input-field" placeholder="请输入密码" @keydown.enter="handleLogin" />
        </div>
        <button class="btn-gold w-full py-2.5 tracking-wider" :disabled="loading" @click="handleLogin">
          {{ loading ? '入定中...' : '进入修仙' }}
        </button>
        <div class="text-center text-xs text-depth-300 pt-2 flex items-center justify-center gap-3">
          <router-link to="/register" class="text-gold-400 hover:text-gold-300 transition-colors">注册账号</router-link>
          <span class="text-depth-500">|</span>
          <router-link to="/forgot-password" class="text-depth-400 hover:text-gold-400 transition-colors"> 忘记密码</router-link>
        </div>
      </div>
    </div>
  </div>
</template>
