<script setup lang="ts">
import { ref, computed } from 'vue'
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

interface AttrConfig { label: string; key: string; color: string; suffix?: string; male: number; female: number }

const attrList: AttrConfig[] = [
  { label: '气血', key: 'hp', color: 'text-crimson-400', male: 120, female: 90 },
  { label: '普攻', key: 'attack', color: 'text-orange-400', male: 22, female: 18 },
  { label: '技能', key: 'skill', color: 'text-yellow-400', male: 13, female: 18 },
  { label: '防御', key: 'defense', color: 'text-blue-400', male: 12, female: 8 },
  { label: '暴击率', key: 'critRate', color: 'text-purple-400', suffix: '%', male: 4, female: 6 },
  { label: '暴击伤害', key: 'critDmg', color: 'text-red-400', suffix: '%', male: 150, female: 150 },
  { label: '闪避', key: 'dodge', color: 'text-jade-400', suffix: '%', male: 4, female: 6 },
  { label: '攻速', key: 'speed', color: 'text-cyan-400', male: 1.0, female: 1.1 },
  { label: '生命偷取', key: 'lifeSteal', color: 'text-red-300', suffix: '%', male: 0.5, female: 1 },
  { label: '免疫控制', key: 'controlImmune', color: 'text-indigo-400', suffix: '%', male: 0, female: 1 },
  { label: '格挡', key: 'block', color: 'text-amber-400', suffix: '%', male: 2, female: 0 },
  { label: '穿透', key: 'penetrate', color: 'text-violet-400', suffix: '%', male: 0, female: 1 },
  { label: '反震', key: 'thorns', color: 'text-orange-500', suffix: '%', male: 0, female: 0 },
  { label: '治疗加深', key: 'healAmplify', color: 'text-green-400', suffix: '%', male: 0, female: 0 },
]

const displayAttrs = computed(() =>
  attrList.map(a => ({
    ...a,
    value: gender.value === 'female' ? a.female : a.male,
    diff: a.female !== a.male,
  }))
)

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

const maleAttrs = computed(() => attrList.map(a => a.male))
const femaleAttrs = computed(() => attrList.map(a => a.female))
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
        <!-- 道号 -->
        <div>
          <label class="block text-xs text-depth-300 mb-1.5">道号</label>
          <input v-model="name" class="input-field" placeholder="2-8个字" maxlength="8" />
          <p class="text-[10px] text-depth-300 mt-1">创建后不可修改</p>
        </div>

        <!-- 性别选择 -->
        <div>
          <label class="block text-xs text-depth-300 mb-2">性别</label>
          <div class="flex gap-3">
            <button class="flex-1 py-3 rounded-lg border text-center transition-all"
                    :class="gender === 'male' ? 'border-gold-400 bg-gold-400/10 text-gold-400' : 'border-white/10 text-depth-300 hover:text-depth-100 hover:border-white/20'"
                    @click="gender = 'male'">
              <span class="text-xl block mb-1 font-ink">乾</span>
              <span class="text-xs">男 · 阳刚</span>
            </button>
            <button class="flex-1 py-3 rounded-lg border text-center transition-all"
                    :class="gender === 'female' ? 'border-gold-400 bg-gold-400/10 text-gold-400' : 'border-white/10 text-depth-300 hover:text-depth-100 hover:border-white/20'"
                    @click="gender = 'female'">
              <span class="text-xl block mb-1 font-ink">坤</span>
              <span class="text-xs">女 · 阴柔</span>
            </button>
          </div>
        </div>

        <!-- 初始属性 -->
        <div class="bg-white/5 rounded-lg p-4 border border-white/5">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-xs text-depth-300 tracking-wider">初始属性</h3>
            <span class="text-[10px] text-depth-400"
                  :class="gender === 'female' ? 'text-jade-400' : 'text-gold-400'">
              {{ gender === 'female' ? '⚪ 阴柔之体' : '⚫ 阳刚之体' }}
            </span>
          </div>

          <div class="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
            <template v-for="attr in displayAttrs" :key="attr.key">
              <div class="flex items-center justify-between py-0.5">
                <span class="text-depth-300">{{ attr.label }}</span>
                <span :class="[attr.color, 'font-medium']">
                  {{ attr.suffix ? attr.value + attr.suffix : attr.value }}
                </span>
              </div>
            </template>
          </div>
        </div>

        <!-- 阴阳简述 -->
        <div class="text-[10px] text-depth-400 leading-relaxed text-center border-t border-white/5 pt-3">
          <template v-if="gender === 'male'">
            阳刚之体 · 气血旺盛、攻守兼备，以力证道
          </template>
          <template v-else>
            阴柔之体 · 灵动迅捷、技法精妙，以巧破敌
          </template>
        </div>

        <button class="btn-gold w-full py-3 text-base tracking-wider" :disabled="loading" @click="handleCreate">
          {{ loading ? '创建中...' : '踏入修仙路' }}
        </button>
      </div>
    </div>
  </div>
</template>
