import axios from 'axios'
import type { Router } from 'vue-router'

let _router: Router | null = null

// Setter so main.ts can inject the router instance (avoids full-page reload on 401)
export function setRouter(router: Router) {
  _router = router
}

const http = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor - add auth token
http.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor
http.interceptors.response.use(
  (response) => {
    const { data } = response
    if (data.code !== 0) {
      return Promise.reject(data)
    }
    return data
  },
  (error) => {
    if (error.response?.status === 401) {
      const msg: string = error.response?.data?.message || ''
      if (msg.includes('其他设备')) {
        // Kicked by another device — show the themed modal instead of silent redirect
        window.dispatchEvent(new CustomEvent('force-logout'))
        return Promise.reject(error.response?.data || error)
      }
      // Token expired or other auth error — clear state and redirect
      localStorage.removeItem('token')
      localStorage.removeItem('userId')
      localStorage.removeItem('hasCharacter')
      localStorage.removeItem('characterName')
      localStorage.removeItem('characterId')
      // Use router if available (soft nav, keeps Pinia/state), fall back to hard redirect
      if (_router) {
        _router.push('/login')
      } else {
        window.location.href = '/login'
      }
    }
    // Normalize 4xx/5xx errors to match the { code, message, data } format
    // so catch blocks get the Chinese server message instead of axios English text
    if (error.response?.data) {
      return Promise.reject(error.response.data)
    }
    return Promise.reject(error)
  }
)

export default http
