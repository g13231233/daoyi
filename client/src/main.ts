import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { useUiStore } from './stores/ui'
import { setRouter } from './services/http'
import './styles/index.css'

const app = createApp(App)

const pinia = createPinia()
app.use(pinia)
app.use(router)

// Inject router into http service so 401 interceptor can do soft nav (not full-page reload)
setRouter(router)

// Global error handler — catch component rendering errors so they don't blank the page silently
app.config.errorHandler = (err, _instance, info) => {
  console.error('[Vue Error]', err, info)
  try {
    const ui = useUiStore(pinia)
    ui.showToast?.('界面渲染异常，请刷新重试', 'error')
  } catch {
    // UI store itself might have crashed, do nothing
  }
}

// Handle chunk loading failures and other unhandled promise rejections
window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason
  console.warn('[Unhandled Rejection]', reason)
  if (reason && typeof reason === 'object' && 'message' in reason) {
    const msg = String(reason.message || '')
    if (msg.includes('Loading chunk') || msg.includes('dynamically imported') || msg.includes('import(')) {
      event.preventDefault()
      // Try to show a toast, then reload
      try {
        const ui = useUiStore(pinia)
        ui.showToast?.('模块加载失败，自动刷新中...', 'error')
      } catch {}
      setTimeout(() => { window.location.reload() }, 1500)
    }
  }
})

app.mount('#app')
