<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const router = useRouter()
const auth = useAuthStore()
const username = ref('')
const password = ref('')
const confirmPassword = ref('')
const contact = ref('')
const loading = ref(false)
const error = ref('')

async function handleRegister() {
  if (!username.value || !password.value) { error.value = '请填写所有字段'; return }
  if (password.value !== confirmPassword.value) { error.value = '两次密码不一致'; return }
  if (password.value.length < 6) { error.value = '密码至少6位'; return }
  loading.value = true; error.value = ''
  try {
    await auth.register(username.value, password.value, contact.value)
    router.push('/create-character')
  } catch (err: any) {
    error.value = err?.response?.data?.message || '注册失败'
  } finally { loading.value = false }
}
</script>

<template>
  <div class="h-full flex items-center justify-center relative bg-depth-900 overflow-y-auto py-4">
    <div class="card card-gold w-full max-w-sm mx-4 p-8 relative">
      <div class="text-center mb-8">
        <h1 class="text-xl font-ink font-bold text-gold-400">注 册</h1>
        <p class="text-depth-300 text-xs mt-2">踏入修仙之路</p>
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
          <input v-model="password" type="password" class="input-field" placeholder="6-20位密码" />
        </div>
        <div>
          <label class="block text-xs text-depth-300 mb-1.5">确认密码</label>
          <input v-model="confirmPassword" type="password" class="input-field" placeholder="再次输入密码" />
        </div>
        <div>
          <label class="block text-xs text-depth-300 mb-1.5">联系方式（选填）</label>
          <input v-model="contact" class="input-field" placeholder="手机号 / QQ号，用于找回密码" @keydown.enter="handleRegister" />
        </div>
        <button class="btn-gold w-full py-2.5 tracking-wider" :disabled="loading" @click="handleRegister">
          {{ loading ? '注册中...' : '踏入修仙' }}
        </button>
        <div class="text-center text-xs text-depth-300 pt-2">
          已有道缘？<router-link to="/login" class="text-gold-400 hover:text-gold-300 transition-colors"> 立即登录</router-link>
        </div>
      </div>
    </div>
  </div>
</template>
