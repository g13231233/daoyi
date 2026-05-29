<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { getSkills, equipSkill, unequipSkill, decomposeSkills } from '../services/gameApi'
import { QUALITY_HEX, qualityTextStyle } from '../utils/constants'

const characterStore = useCharacterStore()
const ui = useUiStore()
const skillsData = ref<any>(null)
const loading = ref(false)
const realmOrder = ['练气','筑基','金丹','元婴','化神','炼虚','合体','大乘','渡劫','仙尊','圣尊','道尊']
const currentSlots = () => characterStore.character ? Math.min(realmOrder.indexOf(characterStore.character.realm)+1, 5) : 1
const isSkillEquipped = (skillId: string) => {
  return characterStore.character?.equippedSkills?.includes(skillId) || false
}

onMounted(() => loadSkills())
async function loadSkills() {
  loading.value=true
  try {
    const r:any=await getSkills()
    if (r.data?.skills) {
      r.data.skills = r.data.skills.filter((sk: any) => sk.quantity > 0)
    }
    skillsData.value=r.data
  } catch(e){console.error(e)}
  finally{loading.value=false}
}
async function hEquip(id:string) { try{await equipSkill(id); ui.showToast('装备成功','success'); await Promise.all([loadSkills(), characterStore.fetchCharacter()])}catch(e:any){ui.showToast(e?.response?.data?.message||'装备失败','error')} }
async function hUnequip(id:string) { try{await unequipSkill(id); ui.showToast('卸下成功','success'); await Promise.all([loadSkills(), characterStore.fetchCharacter()])}catch(e:any){ui.showToast(e?.response?.data?.message||'卸下失败','error')} }
function skillCardStyle(rarity: string): Record<string, string> {
  const hex = QUALITY_HEX[rarity]
  if (!hex || rarity === '白色') return {}
  return { borderColor: `${hex}44` }
}
async function hDecompose(id:string) {
  try{
    const r:any = await decomposeSkills([id])
    const d = r.data || {}
    const parts: string[] = []
    if (d.obtainedScrolls > 0) parts.push(`获得 ${d.obtainedScrolls} 功法残卷`)
    if (d.failed > 0) parts.push(`${d.failed} 本失败`)
    ui.showToast(parts.length ? parts.join('，') : '分解成功', 'success')
    loadSkills()
  }catch(e:any){ui.showToast(e?.response?.data?.message||'分解失败','error')}
}
</script>

<template>
  <div class="max-w-4xl mx-auto space-y-6">
    <div class="flex items-center gap-3 animate-fade-in">
      <h1 class="text-xl font-ink font-bold text-gold-400">功 法</h1>
      <span class="text-xs text-depth-400">修炼武学，提升战力</span>
    </div>

    <div v-if="loading" class="flex items-center justify-center py-16">
      <span class="text-depth-400 text-sm animate-breathe">加载中...</span>
    </div>
    <template v-else>
      <!-- Schemes -->
      <div v-if="skillsData?.schemes?.length" class="card p-4 animate-fade-in">
        <h2 class="card-title">方案</h2>
        <div class="flex gap-2">
          <div v-for="s in skillsData.schemes" :key="s.schemeIndex"
               class="card-section px-4 py-2 text-xs cursor-pointer hover:bg-white/[0.05] transition-colors text-depth-200">{{ s.name||`方案${s.schemeIndex}` }}</div>
        </div>
      </div>

      <!-- Skills list -->
      <div class="card p-5 md:p-6 animate-fade-in">
        <div class="flex items-center justify-between mb-4">
          <h2 class="card-title mb-0">已获取功法</h2>
          <span class="text-xs text-depth-400 bg-white/[0.03] px-2.5 py-1 rounded">功法槽: {{ currentSlots() }}/5</span>
        </div>

        <div v-if="!skillsData?.skills?.length" class="text-center py-12">
          <div class="text-3xl mb-3 opacity-30">📜</div>
          <div class="text-sm text-depth-400">暂无功法，前往宝库或地图获取</div>
        </div>
        <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <div v-for="sk in skillsData.skills" :key="sk._id"
               class="card-section p-3.5 flex items-center gap-3 card-hover"
               :style="skillCardStyle(sk.rarity)">
            <div class="w-11 h-11 rounded-lg flex items-center justify-center shrink-0 border border-white/5"
                 :style="{background: `linear-gradient(135deg, ${QUALITY_HEX[sk.rarity]||'#666'}22, ${QUALITY_HEX[sk.rarity]||'#666'}08)`}">
              <span class="text-sm">📜</span>
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2">
                <span class="font-bold text-sm" :style="qualityTextStyle(sk.rarity)">{{ sk.skillName }}</span>
              </div>
              <div class="text-[11px] text-depth-400 mt-0.5">数量: {{ sk.quantity }}</div>
            </div>
            <div class="flex gap-1.5 shrink-0">
              <button v-if="!isSkillEquipped(sk._id)" class="btn-primary text-[10px] px-2.5 py-1.5 rounded-lg" @click="hEquip(sk._id)">装备</button>
              <button v-else class="btn-secondary text-[10px] px-2.5 py-1.5 rounded-lg" @click="hUnequip(sk._id)">卸下</button>
              <button class="btn-danger text-[10px] px-2.5 py-1.5 rounded-lg" @click="hDecompose(sk._id)">分解</button>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
