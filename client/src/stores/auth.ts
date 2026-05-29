import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { login as apiLogin, register as apiRegister } from '../services/authApi'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem('token'))
  const userId = ref<string | null>(localStorage.getItem('userId'))
  const uid = ref<number | null>(localStorage.getItem('uid') ? Number(localStorage.getItem('uid')) : null)
  const role = ref<string | null>(localStorage.getItem('role'))
  const hasCharacter = ref(localStorage.getItem('hasCharacter') === 'true')
  const characterName = ref<string | null>(localStorage.getItem('characterName'))

  const isLoggedIn = computed(() => !!token.value)
  const isAdmin = computed(() => role.value === 'admin')

  async function login(username: string, password: string) {
    try {
      const res: any = await apiLogin(username, password)
      const data = res.data
      token.value = data.token
      userId.value = data.userId
      uid.value = data.uid
      role.value = data.role || 'user'
      hasCharacter.value = data.hasCharacter
      characterName.value = data.characterName || null

      localStorage.setItem('token', data.token)
      localStorage.setItem('userId', data.userId)
      localStorage.setItem('uid', String(data.uid))
      localStorage.setItem('role', data.role || 'user')
      localStorage.setItem('hasCharacter', String(data.hasCharacter))
      if (data.characterName) localStorage.setItem('characterName', data.characterName)
      return data
    } catch (error: any) {
      const { useUiStore } = await import('./ui')
      useUiStore().showToast(error?.message || '登录失败', 'error')
      throw error
    }
  }

  async function register(username: string, password: string, contact?: string) {
    try {
      const res: any = await apiRegister(username, password, contact)
      const data = res.data
      token.value = data.token
      userId.value = data.userId
      uid.value = data.uid
      role.value = data.role || 'user'
      hasCharacter.value = false

      localStorage.setItem('token', data.token)
      localStorage.setItem('userId', data.userId)
      localStorage.setItem('uid', String(data.uid))
      localStorage.setItem('role', data.role || 'user')
      localStorage.setItem('hasCharacter', 'false')
      return data
    } catch (error: any) {
      const { useUiStore } = await import('./ui')
      useUiStore().showToast(error?.message || '注册失败', 'error')
      throw error
    }
  }

  function setHasCharacter(value: boolean, name?: string) {
    hasCharacter.value = value
    localStorage.setItem('hasCharacter', String(value))
    if (name) {
      characterName.value = name
      localStorage.setItem('characterName', name)
    }
  }

  function logout() {
    token.value = null
    userId.value = null
    uid.value = null
    role.value = null
    hasCharacter.value = false
    characterName.value = null
    localStorage.removeItem('token')
    localStorage.removeItem('userId')
    localStorage.removeItem('uid')
    localStorage.removeItem('role')
    localStorage.removeItem('characterId')
    localStorage.removeItem('hasCharacter')
    localStorage.removeItem('characterName')
    // Stop HP polling when logging out
    import('../stores/character').then(m => {
      const store = m.useCharacterStore()
      if (store.stopHpPolling) store.stopHpPolling()
    })
  }

  return {
    token,
    userId,
    uid,
    role,
    hasCharacter,
    characterName,
    isLoggedIn,
    isAdmin,
    login,
    register,
    setHasCharacter,
    logout,
  }
})
