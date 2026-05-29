<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { forgotPassword } from '../services/authApi'

const router = useRouter()
const username = ref('')
const contact = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const loading = ref(false)
const error = ref('')
const success = ref(false)

async function handleReset() {
  if (!username.value || !contact.value || !newPassword.value) {
    error.value = '请填写所有字段'
    return
  }
  if (newPassword.value !== confirmPassword.value) {
    error.value = '两次密码不一致'
    return
  }
  if (newPassword.value.length < 6) {
    error.value = '密码至少6位'
    return
  }
  loading.value = true
  error.value = ''
  try {
    await forgotPassword(username.value, contact.value, newPassword.value)
    success.value = true
  } catch (err: any) {
    error.value = err?.response?.data?.message || '密码修改失败'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="h-full flex items-center justify-center relative bg-depth-900 overflow-y-auto py-4">
    <div class="card card-gold w-full max-w-sm mx-4 p-8 relative">
      <div class="text-center mb-8">
        <h1 class="text-xl font-ink font-bold text-gold-400">忘 记 密 码</h1>
        <p class="text-depth-300 text-xs mt-2">通过预留联系方式重置密码</p>
      </div>

      <div v-if="error" class="bg-crimson-400/10 border border-crimson-400/20 text-crimson-400 px-4 py-2.5 rounded-lg mb-4 text-sm text-center">
        {{ error }}
      </div>

      <div v-if="success" class="bg-jade-400/10 border border-jade-400/20 text-jade-400 px-4 py-4 rounded-lg mb-4 text-sm text-center">
        <p>密码修改成功！</p>
        <p class="mt-2">
          <router-link to="/login" class="text-gold-400 hover:text-gold-300 transition-colors"> 立即登录</router-link>
        </p>
      </div>

      <div v-else class="space-y-4">
        <div>
          <label class="block text-xs text-depth-300 mb-1.5">道号</label>
          <input v-model="username" class="input-field" placeholder="注册时使用的道号" />
        </div>
        <div>
          <label class="block text-xs text-depth-300 mb-1.5">预留联系方式</label>
          <input v-model="contact" class="input-field" placeholder="注册时预留的手机号或QQ号" />
        </div>
        <div>
          <label class="block text-xs text-depth-300 mb-1.5">新密码</label>
          <input v-model="newPassword" type="password" class="input-field" placeholder="6-20位新密码" />
        </div>
        <div>
          <label class="block text-xs text-depth-300 mb-1.5">确认新密码</label>
          <input v-model="confirmPassword" type="password" class="input-field" placeholder="再次输入新密码" @keydown.enter="handleReset" />
        </div>
        <button class="btn-gold w-full py-2.5 tracking-wider" :disabled="loading" @click="handleReset">
          {{ loading ? '处理中...' : '重置密码' }}
        </button>
        <div class="text-center text-xs text-depth-300 pt-2">
          <router-link to="/login" class="text-gold-400 hover:text-gold-300 transition-colors"> 返回登录</router-link>
        </div>
      </div>
    </div>
  </div>
</template>
