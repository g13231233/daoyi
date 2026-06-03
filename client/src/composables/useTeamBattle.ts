import { ref } from 'vue'
import { getSocket } from '../services/socket'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'

const X_OFFSETS = [-80, 80, -50, 50, -25, 25, -105, 105, 0]

export interface FloatItem {
  id: number
  text: string
  type: string
  target: 'monster' | 'player'
  targetIdx: number
  xOffset: number
}

const FLOAT_DURATION = 1200

// ===== Module-level state (persists across component mounts) =====
const battleActive = ref(false)
const battleResult = ref<any>(null)
const monsters = ref<any[]>([])
const members = ref<any[]>([])
const mapId = ref(0)
const currentWave = ref(0)
const latency = ref<number | undefined>(undefined)
const currentEffect = ref<string | null>(null)
const activeFloats = ref<FloatItem[]>([])
const roomGone = ref(false)
let floatId = 0
let listenersSetup = false
let pingInterval: any = null

function useSocket() {
  const s = getSocket()
  if (!s) {
    console.warn('[useTeamBattle] socket not available — call getSocket() later')
  }
  return s
}

export function useTeamBattle(teamId: string) {
  const characterStore = useCharacterStore()
  const ui = useUiStore()

  function addFloat(text: string, type: string, target: 'monster' | 'player', targetIdx: number) {
    const id = ++floatId
    const sameTarget = activeFloats.value.filter(f => f.target === target && f.targetIdx === targetIdx)
    const xOffset = X_OFFSETS[sameTarget.length % X_OFFSETS.length]
    activeFloats.value.push({ id, text, type, target, targetIdx, xOffset })
    setTimeout(() => {
      activeFloats.value = activeFloats.value.filter(f => f.id !== id)
    }, FLOAT_DURATION)
  }

  function processAttackDamage(dmg: any, attackerType: string, targetType: string, targetId: string | number, attackerId?: string | number) {
    if (dmg.isDodge) {
      let target = targetType === 'monster' ? 'monster' as const : 'player' as const
      let targetIdx = 0
      if (target === 'monster') {
        targetIdx = monsters.value.findIndex((m: any) => m.id === targetId)
      } else {
        targetIdx = members.value.findIndex((m: any) => m.characterId === targetId)
      }
      if (targetIdx >= 0) {
        addFloat('闪避', 'dodge', target, targetIdx)
      }
      return
    }

    let target = targetType === 'monster' ? 'monster' as const : 'player' as const
    let targetIdx = 0

    if (target === 'monster') {
      targetIdx = monsters.value.findIndex((m: any) => m.id === targetId)
    } else {
      targetIdx = members.value.findIndex((m: any) => m.characterId === targetId)
    }
    if (targetIdx < 0) return

    if (dmg.shieldAbsorbed && dmg.shieldAbsorbed > 0) {
      addFloat(`护盾 ${dmg.shieldAbsorbed}`, 'shield', target, targetIdx)
    }

    if (dmg.value > 0) {
      if (dmg.isCrit) {
        const prefix = dmg.label ? `${dmg.label} ` : ''
        addFloat(`${prefix}暴击 ${dmg.value}`, 'crit', target, targetIdx)
      } else if (attackerType === 'player') {
        addFloat(`普攻 ${dmg.value}`, 'player_attack', target, targetIdx)
      } else {
        const prefix = dmg.label ? `${dmg.label} ` : ''
        addFloat(`${prefix}${dmg.value}`, 'monster_attack', target, targetIdx)
      }
    }

    if (dmg.swordDmg && dmg.swordDmg > 0) {
      addFloat(`飞剑 ${dmg.swordDmg}`, 'passive', target, targetIdx)
    }

    // 金钟神笈 — Monster shield gain when hit by player
    if (dmg.monsterShieldGain && dmg.monsterShieldGain > 0) {
      addFloat(`护盾+ ${dmg.monsterShieldGain}`, 'shield', target, targetIdx)
    }

    // 五气朝元 — Life steal (heals the attacker)
    if (dmg.steal && dmg.steal > 0) {
      let stealIdx = 0
      if (attackerType === 'player' && attackerId) {
        stealIdx = members.value.findIndex((m: any) => m.characterId === attackerId)
        if (stealIdx < 0) stealIdx = 0
      }
      addFloat(`窃血 ${dmg.steal}`, 'passive', 'player', stealIdx)
    }

    if (dmg.teamHeal && dmg.teamHeal > 0) {
      addFloat(`仁心 ${dmg.teamHeal}`, 'heal', 'player', targetIdx >= 0 ? targetIdx : 0)
    }

    if (dmg.rescueHeal && dmg.rescueHeal > 0) {
      addFloat(`护心 ${dmg.rescueHeal}`, 'heal', 'player', targetIdx >= 0 ? targetIdx : 0)
    }

    // 五气朝元 — Monster life steal (heals the monster attacker)
    if (dmg.monsterSteal && dmg.monsterSteal > 0) {
      const monIdx = monsters.value.findIndex((m: any) => m.id === attackerId)
      if (monIdx >= 0) addFloat(`窃血 ${dmg.monsterSteal}`, 'passive', 'monster', monIdx)
    }

    // 万剑朝宗 — Monster flying sword (damages the target)
    if (dmg.monsterSword && dmg.monsterSword > 0) {
      addFloat(`怪飞剑 ${dmg.monsterSword}`, 'passive', target, targetIdx)
    }

    // 太阴冥咒 — Monster counterattack (shows on the monster)
    if (dmg.heartDemonDmg && dmg.heartDemonDmg > 0) {
      const monName = targetType === 'monster'
        ? (monsters.value.find((m: any) => m.id === targetId)?.name || '')
        : ''
      addFloat(`心魔(${monName}) ${dmg.heartDemonDmg}`, 'passive', target, targetIdx)
    }
  }

  function processSkillDamage(damageNumbers: any[], memberIndex: number) {
    for (const dn of damageNumbers) {
      // Status text (value=0 with label): 禁疗!, 灼烧, 寒蚀!, 木灵 等
      if (dn.value <= 0 && dn.label) {
        let target: 'monster' | 'player' = 'monster'
        let targetIdx = 0
        if (dn.target === -1) {
          target = 'player'
          targetIdx = memberIndex
        } else {
          targetIdx = monsters.value.findIndex((m: any) => m.id === dn.target)
          if (targetIdx < 0) targetIdx = 0
        }
        const st = dn.type === 'regen' ? 'heal' : dn.type
        addFloat(dn.label, st, target, targetIdx)
        continue
      }
      if (dn.value <= 0) continue
      let type = dn.isCrit ? 'crit' : 'skill'
      let target: 'monster' | 'player' = 'monster'
      let targetIdx = 0

      if (dn.target === -1) {
        target = 'player'
        targetIdx = memberIndex
      } else {
        targetIdx = monsters.value.findIndex((m: any) => m.id === dn.target)
        if (targetIdx < 0) targetIdx = 0
      }

      addFloat(`${dn.label || '技能'} ${dn.value}`, type, target, targetIdx)
    }
  }

  function requestTeamInfo() {
    const sock = useSocket()
    if (!sock) return
    sock.emit('team:info')
  }

  function startBattle() {
    const sock = useSocket()
    if (!sock) {
      ui.showToast('Socket 未连接', 'error')
      return
    }
    sock.emit('team:startBattle', { teamId })
  }

  /**
   * Request current battle room state from server (used when re-entering battle view)
   */
  function requestBattleState() {
    const sock = useSocket()
    if (!sock) return
    sock.emit('team:getBattleState', { teamId })
  }

  function useSkill(skillIndex: number) {
    const sock = useSocket()
    if (!sock) return
    sock.emit('team:useSkill', { skillIndex })
  }

  function retreat() {
    const sock = useSocket()
    if (!sock) return
    sock.emit('team:retreat', { teamId })
    ui.showToast('已撤退', 'info')
  }

  function restartBattle() {
    const sock = useSocket()
    if (!sock) return
    sock.emit('team:restartBattle', { teamId })
    ui.showToast('再次挑战！', 'info')
  }

  function setTarget(monsterId: number) {
    const sock = useSocket()
    if (!sock) return
    sock.emit('team:setTarget', { monsterId })
  }

  function setupListeners() {
    if (listenersSetup) return
    listenersSetup = true

    const sock = useSocket()
    if (!sock) return

    sock.on('team:battleStarted', (data: any) => {
      battleActive.value = true
      monsters.value = data.monsters || []
      members.value = data.members || []
      mapId.value = data.mapId || 0
      currentWave.value = data.currentWave || 1
      battleResult.value = null
      activeFloats.value = []
    })

    sock.on('team:entityAttack', (data: any) => {
      monsters.value = data.monsters || []
      members.value = data.members || []
      processAttackDamage(data.damage, data.attackerType, data.targetType, data.targetId, data.attackerId)
      if (data.finished) {
        battleActive.value = false
      }
    })

    sock.on('team:statusTick', (data: any) => {
      monsters.value = data.monsters || []
      members.value = data.members || []
      if (data.statusDmgNumbers) {
        for (const dn of data.statusDmgNumbers) {
          if (dn.value > 0) {
            const memberIdx = dn.memberIdx != null ? dn.memberIdx : 0
            addFloat(`${dn.label} ${dn.value}`, 'passive', 'player', memberIdx)
          }
        }
      }
      if (data.monsterStatusDmgNumbers) {
        for (const dn of data.monsterStatusDmgNumbers) {
          if (dn.value > 0) {
            const monIdx = monsters.value.findIndex((m: any) => m.id === dn.monsterId)
            if (monIdx >= 0) addFloat(`${dn.label} ${dn.value}`, 'passive', 'monster', monIdx)
          }
        }
      }
    })

    sock.on('team:skillUsed', (data: any) => {
      currentEffect.value = data.skillName
      setTimeout(() => { currentEffect.value = null }, 1200)
      if (data.monsters) monsters.value = data.monsters
      if (data.members) members.value = data.members
      const memberIdx = members.value.findIndex((m: any) => m.characterId === data.memberId)
      if (data.damageNumbers) {
        processSkillDamage(data.damageNumbers, memberIdx >= 0 ? memberIdx : 0)
      }
    })

    sock.on('team:battleEnd', (data: any) => {
      battleActive.value = false
      battleResult.value = data
      if (data.victory) {
        ui.showToast('战斗胜利！', 'success')
      } else {
        ui.showToast('战斗失败', 'error')
      }
    })

    // team:info_result handler — used to get mapId and battle state before battle starts
    sock.on('team:info_result', (data: any) => {
      if (!data) return
      if (data.mapId != null && mapId.value === 0) {
        mapId.value = data.mapId
      }
      if (data.status === 'fighting' && !battleActive.value) {
        battleActive.value = true
      }
    })

    // team:nextWave handler — spawned a new wave of monsters
    sock.on('team:nextWave', (data: any) => {
      if (data.monsters) monsters.value = data.monsters
      if (data.wave) currentWave.value = data.wave
    })

    // team:battleState handler — response from team:getBattleState
    sock.on('team:battleState', (data: any) => {
      if (!data) return
      if (data.finished) {
        battleActive.value = false
        if (data.battleResult) {
          battleResult.value = data.battleResult
        } else if (!battleResult.value) {
          // Room cleaned up and we have no result — battle ended while away
          roomGone.value = true
        }
        return
      }
      if (data.monsters) monsters.value = data.monsters
      if (data.members) members.value = data.members
      if (data.mapId) mapId.value = data.mapId
      if (data.battleActive !== undefined) battleActive.value = data.battleActive
    })

    // General socket error handler for team battle events
    sock.on('error', (e: any) => {
      if (e.message) {
        ui.showToast(e.message, 'error')
      }
    })
  }

  function cleanupListeners() {
    // Keep socket listeners alive for background battle
    // Only clean up timers
    if (pingInterval) {
      clearInterval(pingInterval)
      pingInterval = null
    }
  }

  function startPing() {
    if (pingInterval) return
    const sock = useSocket()
    if (!sock) return
    pingInterval = setInterval(() => {
      const start = Date.now()
      sock.emit('ping')
      sock.once('pong', () => {
        latency.value = Date.now() - start
      })
    }, 5000)
  }

  return {
    battleActive,
    battleResult,
    monsters,
    members,
    mapId,
    currentWave,
    latency,
    currentEffect,
    activeFloats,
    roomGone,

    startBattle,
    requestBattleState,
    useSkill,
    retreat,
    restartBattle,
    setTarget,
    setupListeners,
    cleanupListeners,
    startPing,
    requestTeamInfo,
  }
}
