import mongoose from 'mongoose';
import { Character, WorldBossInstance, Skill } from '../models';
import { AppError } from '../middleware';
import { notificationService } from './NotificationService';
import { mailService } from './MailService';
import { attributeService } from './AttributeService';
import { getIO } from '../socket';
import { getRedis } from '../config/redis';
import {
  WORLD_BOSS_CONFIGS,
  BOSS_COMBAT_MULTIPLIERS,
  IWorldBossConfig,
  REALMS,
  ACTIVE_SKILLS,
  ALL_SKILLS,
} from '../types/game';
import { calculateDamage, isCritical, isDodged, rollChance } from '../utils';
import { buildPlayerState, processTick, SkillState } from './BattleShared';

const WANSHEN_ITEM = '万神帖';
const SERVER_ID = process.env.SERVER_ID || 's1';
const REALM_ORDER = ['练气','筑基','金丹','元婴','化神','炼虚','合体','大乘','渡劫','仙尊','圣尊','道尊'];

/**
 * In-memory cache for the current active World BOSS instance
 */
let _activeInstance: {
  bossConfig: IWorldBossConfig;
  instance: any; // Mongoose document
  bossAttack: number;
  bossDefense: number;
  bossCritRate: number;
  bossCritDmg: number;
  currentHp: number;
  maxHp: number;
  shield: number;           // 不灭神盾 shield value
  shieldTimer: number;      // seconds remaining on shield
  rageAttackPct: number;    // 灭世怒火 attack bonus %
  rageCritPct: number;      // 灭世怒火 crit bonus %
  lastShieldHpPct: number;  // last HP% threshold where shield was triggered
  formCycle: number;        // 混沌领域 form cycle counter
  lastFormChange: number;   // last form change time
  currentForm: string;      // 混沌领域 current form
  tickCount: number;
  broadcastTimer: NodeJS.Timeout | null;
  pendingSkillDamage: Record<string, { damage: number; skillName: string; isCrit: boolean }>;
} | null = null;

let _scheduleTimer: NodeJS.Timeout | null = null;
let _tickTimer: NodeJS.Timeout | null = null;
let _broadcastInterval: NodeJS.Timeout | null = null;
let _nextSessionTime: number = 0; // fixed timestamp (ms) for next session

// In-memory player battle states (persisted between hunt ticks)
const _playerStates = new Map<string, {
  playerState: import('./BattleShared').PlayerBattleState;
  skills: import('./BattleShared').SkillState[];
}>();

export class WorldBossService {
  // ── Schedule Management ──

  /**
   * Initialize the scheduler. Called on server start.
   * Calculates time until next BOSS session and starts it.
   */
  initScheduler() {
    this.scheduleNextSession();
  }

  private scheduleNextSession() {
    const now = new Date();
    const nextDate = new Date(now.getTime() + 60 * 1000);
    _nextSessionTime = nextDate.getTime();
    const msUntilNext = Math.max(1000, nextDate.getTime() - now.getTime());
    console.log(`[WorldBoss] Next session scheduled for ${nextDate.toLocaleString()} (in 1 min)`);
    if (_scheduleTimer) clearTimeout(_scheduleTimer);
    _scheduleTimer = setTimeout(() => this.startPreparePhase(), msUntilNext);
  }

  /**
   * Start the prepare phase (-5 min before BOSS)
   */
  private async startPreparePhase() {
    try {
      const now = new Date();
      const hours = now.getHours();
      const isMorning = hours < 15;
      const bossConfig = WORLD_BOSS_CONFIGS[Math.floor(Math.random() * WORLD_BOSS_CONFIGS.length)];

      // Calculate dynamic HP based on online players
      const activePlayers = await this.countOnlinePlayers();
      const dynamicHp = this.calculateDynamicHp(bossConfig.baseHp, activePlayers);
      const multipliers = BOSS_COMBAT_MULTIPLIERS[bossConfig.combatType];

      const finalHp = Math.floor(dynamicHp * multipliers.hp);
      const attack = Math.floor(bossConfig.baseAttack * multipliers.attack);
      const defense = Math.floor(bossConfig.baseDefense * multipliers.defense);

      const sessionDate = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`;
      const sessionHour = isMorning ? '10' : '22';
      const sessionId = `boss_${sessionDate}_${sessionHour}_${Date.now()}`;

      // Create instance in DB
      const prepareDurationMs = 5 * 1000; // 5 seconds prepare
      const prepareStart = new Date(now);
      const bossStart = new Date(now.getTime() + prepareDurationMs);

      const instance = new WorldBossInstance({
        bossId: bossConfig.id,
        sessionId,
        serverId: SERVER_ID,
        currentHp: finalHp,
        maxHp: finalHp,
        bossAttack: attack,
        bossDefense: defense,
        status: 'prepare',
        prepareStartTime: prepareStart,
        startTime: bossStart,
        participants: [],
        damageRanking: [],
      });
      await instance.save();

      _activeInstance = {
        bossConfig,
        instance,
        bossAttack: attack,
        bossDefense: defense,
        bossCritRate: bossConfig.critRate / 100,
        bossCritDmg: bossConfig.critDmg / 100,
        currentHp: finalHp,
        maxHp: finalHp,
        shield: 0,
        shieldTimer: 0,
        rageAttackPct: 0,
        rageCritPct: 0,
        lastShieldHpPct: 100,
        formCycle: 0,
        lastFormChange: 0,
        currentForm: 'balance',
        tickCount: 0,
        broadcastTimer: null,
        pendingSkillDamage: {},
      };

      console.log(`[WorldBoss] Prepare phase started: ${bossConfig.name} (${sessionId}), HP: ${finalHp}`);

      // Broadcast to all players
      this.broadcast('worldBoss:status', {
        status: 'prepare',
        bossName: bossConfig.name,
        bossType: bossConfig.type,
        combatType: bossConfig.combatType,
        bossSkills: bossConfig.skills,
        maxHp: finalHp,
        currentHp: finalHp,
        prepareStartTime: prepareStart,
        startTime: bossStart,
        sessionId,
      });

      // Broadcast preparation notice
      this.broadcast('worldBoss:notice', {
        message: '仙界深处传来异动，混沌之气即将涌现，请各位道友携带万神帖前往一探！',
        type: 'prepare',
      });

      // Schedule boss fight start (5 min from prepare)
      const msToFight = Math.max(1000, bossStart.getTime() - Date.now());
      setTimeout(() => this.startFightPhase(), msToFight);

      // Start broadcast interval for rankings
      this.startBroadcastInterval();

      // Schedule fight end (30 min after fight start)
      const fightDuration = bossConfig.timeLimit * 1000;
      setTimeout(() => this.endFight(false), msToFight + fightDuration);
    } catch (err) {
      console.error('[WorldBoss] prepare phase error:', err);
      this.scheduleNextSession();
    }
  }

  /**
   * Start the fighting phase (BOSS appears)
   */
  private async startFightPhase() {
    if (!_activeInstance) return;
    try {
      _activeInstance.instance.status = 'fighting';
      await _activeInstance.instance.save();
      _activeInstance.tickCount = 0;

      const bossName = _activeInstance.bossConfig.name;
      console.log(`[WorldBoss] Fight started: ${bossName}`);

      this.broadcast('worldBoss:status', {
        status: 'fighting',
        bossName,
        bossType: _activeInstance.bossConfig.type,
        combatType: _activeInstance.bossConfig.combatType,
        bossSkills: _activeInstance.bossConfig.skills,
        maxHp: _activeInstance.maxHp,
        currentHp: _activeInstance.currentHp,
        sessionId: _activeInstance.instance.sessionId,
      });

      this.broadcast('worldBoss:notice', {
        message: `混沌之气涌动，【${bossName}】降临仙界！请各位道友速往讨伐！`,
        type: 'boss_spawn',
      });

      // Start boss AI tick (server-side boss behavior)
      this.startBossTick();
    } catch (err) {
      console.error('[WorldBoss] start fight error:', err);
    }
  }

  /**
   * End the fight (BOSS killed or timeout)
   */
  private async endFight(killed: boolean) {
    if (!_activeInstance) return;
    try {
      const instance = _activeInstance;
      instance.instance.status = 'reward';
      instance.instance.killStatus = killed;
      instance.instance.endTime = new Date();
      instance.instance.currentHp = killed ? 0 : instance.currentHp;
      await instance.instance.save();

      this.stopBossTick();
      this.stopBroadcastInterval();

      // Update rankings
      await this.rebuildRankings();

      console.log(`[WorldBoss] Fight ended. Killed: ${killed}`);

      // Broadcast fight end
      this.broadcast('worldBoss:status', {
        status: 'reward',
        bossName: instance.bossConfig.name,
        killed,
        sessionId: instance.instance.sessionId,
      });

      if (!killed) {
        this.broadcast('worldBoss:notice', {
          message: `${instance.bossConfig.name}遁入混沌深处，各位道友下次再战！`,
          type: 'boss_escape',
        });
      } else {
        const lastHitCharId = this.findLastHitCharacter();
        if (lastHitCharId) {
          this.broadcast('worldBoss:notice', {
            message: `【${this.getParticipantName(lastHitCharId)}】成功击杀了【${instance.bossConfig.name}】，最后一击！`,
            type: 'boss_kill',
            lastHitCharacterId: lastHitCharId,
          });
        }
      }

      // Distribute rewards
      await this.distributeRewards(killed);

      // Transition to cooldown
      instance.instance.status = 'cooldown';
      await instance.instance.save();

      _activeInstance = null;

      // Schedule next session BEFORE broadcasting so _nextSessionTime is set
      this.scheduleNextSession();

      // Clean up old instances (keep last 50)
      await WorldBossInstance.deleteMany({
        _id: { $nin: await WorldBossInstance.find()
          .sort({ createdAt: -1 }).limit(50).select('_id').then(docs => docs.map(d => d._id))
        },
      });

      this.broadcast('worldBoss:status', {
        status: 'cooldown',
        bossName: instance.bossConfig.name,
        sessionId: instance.instance.sessionId,
        nextSessionTime: this.getNextSessionTime(),
      });
    } catch (err) {
      console.error('[WorldBoss] end fight error:', err);
      _activeInstance = null;
      this.scheduleNextSession();
    }
  }

  // ── Boss AI Tick ──

  private startBossTick() {
    if (_tickTimer) clearInterval(_tickTimer);
    _tickTimer = setInterval(() => this.processBossTick(), 3000); // Every 3 seconds
  }

  private stopBossTick() {
    if (_tickTimer) {
      clearInterval(_tickTimer);
      _tickTimer = null;
    }
  }

  private async processBossTick() {
    if (!_activeInstance || _activeInstance.instance.status !== 'fighting') return;
    try {
      const bi = _activeInstance;
      bi.tickCount++;
      const hpPct = bi.currentHp / bi.maxHp;

      // ── Get actively hunting participants for skill damage ──
      const huntingPlayers = (bi.instance.participants || []).filter((p: any) => p.isInBattle && p.isHunting);

      // ── 混沌神兽: 不灭神盾 + 践踏 ──
      if (bi.bossConfig.id === 'shenshou') {
        if (bi.shieldTimer > 0) {
          bi.shieldTimer = Math.max(0, bi.shieldTimer - 3);
          if (bi.shieldTimer <= 0) bi.shield = 0;
        }

        // Trigger shield at each 20% HP threshold lost
        const thresholds = [0.8, 0.6, 0.4, 0.2];
        for (const th of thresholds) {
          if (hpPct <= th && bi.lastShieldHpPct > th) {
            const shieldValue = Math.floor(bi.maxHp * 0.08);
            bi.shield += shieldValue;
            bi.shieldTimer = 15;
            bi.lastShieldHpPct = th;
            this.broadcast('worldBoss:bossSkill', {
              skillName: '不灭神盾',
              description: `${bi.bossConfig.name}开启了不灭神盾，吸收${shieldValue}点伤害！`,
            });
            break;
          }
        }

        // 践踏 - periodic AoE (every ~10 ticks = 30s)
        if (bi.tickCount % 10 === 0 && huntingPlayers.length > 0) {
          const stompDmg = Math.floor(bi.bossDefense * 1.5);
          for (const hp of huntingPlayers) {
            bi.pendingSkillDamage[hp.characterId] = {
              damage: stompDmg,
              skillName: '践踏',
              isCrit: false,
            };
          }
          this.broadcast('worldBoss:bossSkill', {
            skillName: '践踏',
            description: `${bi.bossConfig.name}发动践踏，对所有玩家造成${stompDmg}点伤害！`,
            aoeDamage: stompDmg,
          });
        }
      }

      // ── 混沌圣兽: 混沌领域 + 混沌冲击 ──
      if (bi.bossConfig.id === 'shengshou') {
        // Change form every 30s (every 10 ticks)
        if (bi.tickCount % 10 === 0) {
          const forms = ['defense', 'attack', 'balance'];
          bi.formCycle = (bi.formCycle + 1) % forms.length;
          bi.currentForm = forms[bi.formCycle];
          const formNames: Record<string, string> = { defense: '防御形态', attack: '攻击形态', balance: '均衡形态' };
          this.broadcast('worldBoss:bossSkill', {
            skillName: '混沌领域',
            description: `${bi.bossConfig.name}切换到${formNames[bi.currentForm]}！`,
            form: bi.currentForm,
          });
        }

        // 混沌冲击 - single-target every ~5 ticks = 15s
        if (bi.tickCount % 5 === 2 && huntingPlayers.length > 0) {
          const target = huntingPlayers[Math.floor(Math.random() * huntingPlayers.length)];
          const bossAtk = this.getCurrentBossAttack(bi);
          const crit = isCritical(bi.bossCritRate);
          const result = calculateDamage(bossAtk, 100, 2.0, crit, bi.bossCritDmg);
          bi.pendingSkillDamage[target.characterId] = {
            damage: result.damage,
            skillName: '混沌冲击',
            isCrit: result.isCrit,
          };
          this.broadcast('worldBoss:bossSkill', {
            skillName: '混沌冲击',
            description: `【${target.name}】被${bi.bossConfig.name}的混沌冲击命中，造成${result.damage}点伤害！`,
          });
        }
      }

      // ── 混沌魔兽: 灭世怒火 + 狂暴撕裂 ──
      if (bi.bossConfig.id === 'moshou') {
        // Rage increases every 10% HP lost
        const expectedRageAttackPct = Math.floor((1 - hpPct) / 0.1) * 0.05;
        const expectedRageCritPct = Math.floor((1 - hpPct) / 0.1) * 0.02;
        if (expectedRageAttackPct !== bi.rageAttackPct || expectedRageCritPct !== bi.rageCritPct) {
          bi.rageAttackPct = expectedRageAttackPct;
          bi.rageCritPct = expectedRageCritPct;
          this.broadcast('worldBoss:bossSkill', {
            skillName: '灭世怒火',
            description: `${bi.bossConfig.name}陷入狂暴，攻击力提升${(bi.rageAttackPct * 100).toFixed(0)}%，暴击率提升${(bi.rageCritPct * 100).toFixed(0)}%！`,
          });
        }

        // 狂暴撕裂 - triple hit every ~8 ticks = 24s
        if (bi.tickCount % 8 === 3 && huntingPlayers.length > 0) {
          const target = huntingPlayers[Math.floor(Math.random() * huntingPlayers.length)];
          const bossAtk = this.getCurrentBossAttack(bi);
          let totalDmg = 0;
          let hitMult = 1.0;
          for (let hit = 0; hit < 3; hit++) {
            const crit = isCritical(bi.bossCritRate + bi.rageCritPct);
            const result = calculateDamage(bossAtk, 50, hitMult, crit, bi.bossCritDmg);
            totalDmg += result.damage;
            hitMult += 0.2;
          }
          bi.pendingSkillDamage[target.characterId] = {
            damage: totalDmg,
            skillName: '狂暴撕裂',
            isCrit: false,
          };
          this.broadcast('worldBoss:bossSkill', {
            skillName: '狂暴撕裂',
            description: `【${target.name}】被${bi.bossConfig.name}的狂暴撕裂命中，连续3次攻击造成${totalDmg}点伤害！`,
          });
        }
      }

      // Save state periodically (best-effort, ParallelSaveError is safe to ignore)
      if (bi.tickCount % 5 === 0) {
        try {
          bi.instance.currentHp = bi.currentHp;
          await bi.instance.save();
        } catch (e: any) {
          if (e?.name !== 'ParallelSaveError') throw e;
        }
      }

      // Broadcast HP update (every tick = 3s as per doc)
      this.broadcast('worldBoss:hpUpdate', {
        currentHp: bi.currentHp,
        maxHp: bi.maxHp,
        hpPercent: (bi.currentHp / bi.maxHp * 100).toFixed(1),
      });

    } catch (err) {
      console.error('[WorldBoss] boss tick error:', err);
    }
  }

  // ── Broadcast ──

  private startBroadcastInterval() {
    if (_broadcastInterval) clearInterval(_broadcastInterval);
    _broadcastInterval = setInterval(() => this.broadcastRankings(), 3000);
  }

  private stopBroadcastInterval() {
    if (_broadcastInterval) {
      clearInterval(_broadcastInterval);
      _broadcastInterval = null;
    }
  }

  private async broadcastRankings() {
    if (!_activeInstance) return;
    const participants = _activeInstance.instance.participants || [];
    const inBattle = participants.filter((p: any) => p.isInBattle);
    const inBattleCount = inBattle.length;
    const totalParticipants = participants.length;

    // Build rankings (sorted by totalDamage desc)
    const sorted = [...participants].sort((a: any, b: any) => b.totalDamage - a.totalDamage);
    const top10 = sorted.slice(0, 10).map((p: any, i: number) => ({
      rank: i + 1,
      characterId: p.characterId,
      name: p.name,
      totalDamage: p.totalDamage,
    }));

    this.broadcast('worldBoss:ranking', {
      rankings: top10,
      totalParticipants,
      inBattleCount,
    });
  }

  private broadcast(event: string, data: any) {
    try {
      const io = getIO();
      io.emit(event, data);
    } catch {}
  }

  // ── Player Actions ──

  /**
   * Player enters the BOSS battlefield
   * Checks: realm >= 元婴, session is prepare/fighting
   */
  async enter(characterId: string, userId: string) {
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(4001, '角色不存在');

    // Check realm
    const charRealmIdx = REALM_ORDER.indexOf(character.realm);
    if (charRealmIdx < 3) { // 元婴 = index 3
      throw new AppError(4002, '元婴及以上境界方可进入');
    }

    // Check active session
    if (!_activeInstance || (_activeInstance.instance.status !== 'prepare' && _activeInstance.instance.status !== 'fighting')) {
      throw new AppError(4003, '当前没有进行中的BOSS战');
    }

    // Add/update participant
    const inst = _activeInstance.instance;
    const existing = inst.participants.find((p: any) => p.characterId === characterId);

    if (existing) {
      existing.enterCount += 1;
      existing.lastEnterAt = new Date();
      existing.isInBattle = true;
      existing.isHunting = false;
    } else {
      inst.participants.push({
        characterId,
        name: character.name,
        realm: character.realm,
        totalDamage: 0,
        reviveCount: 999,
        enterCount: 1,
        isInBattle: true,
        isHunting: false,
        joinedAt: new Date(),
        lastEnterAt: new Date(),
      });
    }
    await inst.save();

    // Notify
    this.broadcast('worldBoss:participantJoin', {
      characterId,
      name: character.name,
      realm: character.realm,
      totalParticipants: inst.participants.length,
    });

    return {
      bossId: _activeInstance.bossConfig.id,
      bossName: _activeInstance.bossConfig.name,
      bossType: _activeInstance.bossConfig.type,
      combatType: _activeInstance.bossConfig.combatType,
      currentHp: _activeInstance.currentHp,
      maxHp: _activeInstance.maxHp,
      bossAttack: _activeInstance.bossAttack,
      bossDefense: _activeInstance.bossDefense,
      status: _activeInstance.instance.status,
      participant: existing || inst.participants[inst.participants.length - 1],
    };
  }

  /**
   * Player starts hunting (click 开始围猎)
   * Creates a full battle state for the player and persists it server-side
   */
  async startHunt(characterId: string) {
    if (!_activeInstance || _activeInstance.instance.status !== 'fighting') {
      throw new AppError(4003, 'BOSS尚未刷新或战斗已结束');
    }

    const character = await Character.findById(characterId);
    if (!character) throw new AppError(4001, '角色不存在');

    // Get passive effects and build full player state
    const attrs = await this.getPlayerAttributes(characterId);
    let passiveEffects: any[] = [];
    try {
      passiveEffects = await attributeService.getPassiveEffects(new mongoose.Types.ObjectId(characterId));
    } catch {}
    const characterData = {
      currentHp: character.currentHp ?? attrs.maxHp,
      maxHp: attrs.maxHp,
    };
    const playerState = buildPlayerState(attrs, characterData, passiveEffects);
    playerState.hp = playerState.maxHp;

    // Apply pill buffs
    try {
      const { Attribute } = require('../models');
      const attrsDoc = await Attribute.findOne({ characterId: new mongoose.Types.ObjectId(characterId) });
      if (attrsDoc?.pillBuff) {
        const pb = attrsDoc.pillBuff;
        if (pb.hpRegen) playerState.regenPct = Math.max(playerState.regenPct, pb.hpRegen);
        if (pb.attackBoost) playerState.attackBoost = Math.max(playerState.attackBoost, pb.attackBoost);
        if (pb.defenseBoost) playerState.dmgReduction = Math.max(playerState.dmgReduction, pb.defenseBoost);
      }
    } catch {}

    // Load passive skills for display
    const passiveSkillDisplay: Array<{ name: string; rarity: string }> = [];
    for (const pe of passiveEffects) {
      if (!passiveSkillDisplay.find(p => p.name === pe.name)) {
        passiveSkillDisplay.push({ name: pe.name, rarity: pe.rarity });
      }
    }

    // Load equipped active skills
    const skillStates: import('./BattleShared').SkillState[] = [];
    if (character.equippedSkills && character.equippedSkills.length > 0) {
      const skills = await Skill.find({ _id: { $in: character.equippedSkills } });
      skills.forEach((s: any) => {
        const config = (ALL_SKILLS as any)[s.skillName as string];
        if (!config || config.type !== 'active') return;
        const rarityData = config.damageByRarity?.[s.rarity as string];
        if (!rarityData) return;
        skillStates.push({
          index: skillStates.length,
          name: s.skillName,
          rarity: s.rarity,
          cooldown: rarityData.cooldown,
          remainingCooldown: 0,
          type: 'active',
        });
      });
    }

    // Store full battle state server-side
    _playerStates.set(characterId, {
      playerState,
      skills: skillStates,
    });

    // Mark participant as hunting
    const inst = _activeInstance.instance;
    const participant = inst.participants.find((p: any) => p.characterId === characterId);
    if (participant) {
      participant.isHunting = true;
      participant.lastEnterAt = new Date();
    }
    await inst.save();

    return {
      player: {
        hp: playerState.hp,
        maxHp: playerState.maxHp,
        attack: playerState.attack,
        defense: playerState.defense,
        speed: playerState.speed,
        critRate: playerState.critRate,
        critDmg: playerState.critDmg,
        dodge: playerState.dodge,
        shield: playerState.shield,
      },
      skills: skillStates,
      passiveSkills: passiveSkillDisplay,
    };
  }

  /**
   * Process a hunting tick - runs full battle simulation with all combat details
   */
  async huntTick(characterId: string, clientPlayerState: any) {
    if (!_activeInstance || _activeInstance.instance.status !== 'fighting') {
      throw new AppError(4003, '战斗已结束');
    }

    const bi = _activeInstance;
    const inst = bi.instance;

    // Verify participant is hunting
    const participant = inst.participants.find((p: any) => p.characterId === characterId);
    if (!participant || !participant.isHunting) {
      throw new AppError(4005, '请先开始围猎');
    }

    // Get stored player battle state
    let stored = _playerStates.get(characterId);
    if (!stored) {
      throw new AppError(4005, '战斗状态已过期，请重新开始围猎');
    }

    const ps = stored.playerState;
    const skills = stored.skills;

    // Sync HP from client (authoritative source for player HP)
    ps.hp = Math.min(ps.maxHp, Math.max(0, clientPlayerState.hp || ps.maxHp));
    ps.shield = clientPlayerState.shield || 0;

    // Get skill index from request
    const skillIndex = clientPlayerState.skillIndex;
    ps.lastTickAt = undefined; // Reset tick timer for proper delta calculation

    // Build a MonsterState for the BOSS
    const bossMonster = this.buildBossMonsterState(bi);

    // Run full battle tick (pass skillIndex for manual cast)
    const tickResult = processTick(ps, [bossMonster], skills, skillIndex >= 0 ? skillIndex : undefined);

    // Calculate net damage to BOSS (initial HP - current HP)
    const damageToBoss = bi.currentHp - Math.max(0, bossMonster.hp);

    // Update shared BOSS HP
    bi.currentHp = Math.max(0, bossMonster.hp);

    // Sync shield back from MonsterState (processTick modifies it locally)
    bi.shield = Math.max(0, bossMonster.shield);

    // Track player total damage
    if (damageToBoss > 0) {
      participant.totalDamage += damageToBoss;
    }

    // Check for pending BOSS skill damage (from boss AI ticks)
    let damageToPlayer = 0;
    let bossSkillName = '';
    let isCritToPlayer = false;
    if (bi.pendingSkillDamage && bi.pendingSkillDamage[characterId]) {
      const pending = bi.pendingSkillDamage[characterId];
      damageToPlayer = pending.damage || 0;
      bossSkillName = pending.skillName || '';
      isCritToPlayer = pending.isCrit || false;
      delete bi.pendingSkillDamage[characterId];
    }

    // Apply player damage reduction + shield for boss skills
    if (damageToPlayer > 0) {
      if (ps.dmgReduction) {
        damageToPlayer = Math.max(1, Math.floor(damageToPlayer * (1 - ps.dmgReduction)));
      }
      if (ps.shield > 0) {
        const absorbed = Math.min(ps.shield, damageToPlayer);
        ps.shield -= absorbed;
        damageToPlayer -= absorbed;
      }
      damageToPlayer = Math.max(0, damageToPlayer);
      ps.hp -= damageToPlayer;
    }

    const isPlayerDead = ps.hp <= 0;

    // Save updated player state
    _playerStates.set(characterId, { playerState: ps, skills });

    // Collect all damage numbers for client display
    const dns = (tickResult.damageNumbers || []).map((dn: any) => ({
      type: dn.type,
      target: dn.type === 'monster_attack' ? 'player' : dn.target === -1 ? 'player' : 'boss',
      value: dn.value,
      isCrit: dn.isCrit || false,
      isDodge: dn.isDodge || false,
      label: dn.label || '',
    }));

    // Add boss skill damage as a separate number
    if (damageToPlayer > 0 && bossSkillName) {
      dns.push({
        type: 'monster_attack',
        target: 'player',
        value: damageToPlayer,
        isCrit: isCritToPlayer,
        isDodge: false,
        label: bossSkillName,
      });
    }

    // Sync back the player state for the client
    ps.hp = Math.max(0, ps.hp);
    const syncPlayer = {
      hp: ps.hp,
      maxHp: ps.maxHp,
      shield: ps.shield,
      attack: ps.attack,
      defense: ps.defense,
      speed: ps.speed,
    };

    // Check if BOSS is killed
    if (bi.currentHp <= 0) {
      inst.participants.forEach((p: any) => p.isLastHit = false);
      participant.isLastHit = true;
      bi.currentHp = 0;
      await inst.save();
      this.endFight(true);
    } else {
      await inst.save();
    }

    // Build skill cooldowns for client
    const skillCooldowns = skills.map(s => ({
      index: s.index,
      remaining: Math.max(0, Math.ceil(s.remainingCooldown || 0)),
    }));

    return {
      damageToBoss: Math.max(0, damageToBoss),
      bossCurrentHp: bi.currentHp,
      bossMaxHp: bi.maxHp,
      damageToPlayer,
      skillName: bossSkillName,
      isCritToPlayer,
      playerHp: Math.max(0, ps.hp),
      playerShield: Math.max(0, ps.shield || 0),
      playerDead: isPlayerDead,
      battleOver: bi.currentHp <= 0,
      damageNumbers: dns,
      player: syncPlayer,
      skillCooldowns,
    };
  }

  /**
   * Build a MonsterState from the current BOSS state for battle simulation
   */
  private buildBossMonsterState(bi: typeof _activeInstance): import('./BattleShared').MonsterState {
    if (!bi) throw new Error('No active boss instance');
    const bossAtk = this.getCurrentBossAttack(bi);
    const bossDef = this.getCurrentBossDefense(bi);
    return {
      id: 999,
      name: bi.bossConfig.name,
      hp: bi.currentHp,
      maxHp: bi.maxHp,
      attack: bossAtk,
      skill: Math.floor(bossAtk * 0.8),
      defense: bossDef,
      speed: 0.5,
      critRate: bi.bossCritRate + bi.rageCritPct,
      critDmg: bi.bossCritDmg,
      dodge: 0,
      burnDps: 0, burnDuration: 0, burnRemaining: 0, burnAccum: 0,
      activeSkills: [],
      passives: [],
      shield: bi.shield || 0,
      attackBoost: bi.rageAttackPct || 0,
      dmgReduction: 0, stealRate: 0,
      regenPct: 0, shieldPct: 0, swordTrigger: 0, swordDmgPct: 0,
      penetratePct: 0, hpPctBonus: 0, heartDemonTrigger: 0, heartDemonDmg: 0,
      healEnemyPct: 0, healSelfPct: 0, healBlocked: false, tickCounter: 0,
      hpCostPct: 0, atkSpeedPct: 0,
    };
  }

  /**
   * Player died, handle revive
   */
  async playerRevive(characterId: string) {
    if (!_activeInstance || _activeInstance.instance.status !== 'fighting') {
      throw new AppError(4003, '战斗已结束');
    }

    const inst = _activeInstance.instance;
    const participant = inst.participants.find((p: any) => p.characterId === characterId);
    if (!participant) throw new AppError(4001, '未参与本轮BOSS战');

    participant.isHunting = false;
    await inst.save();

    return {
      reviveCount: 999,
      message: '已复活',
    };
  }

  /**
   * Player leaves battlefield
   */
  async leave(characterId: string) {
    if (!_activeInstance) return { success: true };

    const inst = _activeInstance.instance;
    const participant = inst.participants.find((p: any) => p.characterId === characterId);
    if (participant) {
      participant.isInBattle = false;
      participant.isHunting = false;
      await inst.save();

    // Clear stored battle state
    _playerStates.delete(characterId);
    }

    this.broadcast('worldBoss:participantLeave', {
      characterId,
      totalParticipants: inst.participants.length,
    });

    return { success: true };
  }

  // ── Ranking Info ──

  /**
   * Get player's current session information
   */
  async getPlayerInfo(characterId: string) {
    if (!_activeInstance) return { active: false, status: 'cooldown' };

    const inst = _activeInstance.instance;
    const participant = inst.participants.find((p: any) => p.characterId === characterId);

    // Get player's rank
    const sorted = [...(inst.participants || [])].sort((a: any, b: any) => b.totalDamage - a.totalDamage);
    const myRank = sorted.findIndex((p: any) => p.characterId === characterId) + 1;

    // Top 10 rankings
    const top10 = sorted.slice(0, 10).map((p: any, i: number) => ({
      rank: i + 1,
      characterId: p.characterId,
      name: p.name,
      totalDamage: p.totalDamage,
    }));

    return {
      active: true,
      status: _activeInstance.instance.status,
      bossId: _activeInstance.bossConfig.id,
      bossName: _activeInstance.bossConfig.name,
      bossType: _activeInstance.bossConfig.type,
      combatType: _activeInstance.bossConfig.combatType,
      bossSkills: _activeInstance.bossConfig.skills,
      currentHp: _activeInstance.currentHp,
      maxHp: _activeInstance.maxHp,
      bossAttack: _activeInstance.bossAttack,
      bossDefense: _activeInstance.bossDefense,
      prepareStartTime: _activeInstance.instance.prepareStartTime,
      startTime: _activeInstance.instance.startTime,
      participant: participant || null,
      myRank: myRank || 0,
      topRankings: top10,
      totalParticipants: inst.participants.length,
      sessionId: inst.sessionId,
      nextSessionTime: this.getNextSessionTime(),
    };
  }

  /**
   * Get current session status for entrance display
   */
  async getSessionStatus() {
    if (!_activeInstance) {
      return {
        status: 'cooldown',
        nextSessionTime: this.getNextSessionTime(),
      };
    }

    const inst = _activeInstance.instance;
    return {
      status: inst.status,
      bossId: _activeInstance.bossConfig.id,
      bossName: _activeInstance.bossConfig.name,
      bossType: _activeInstance.bossConfig.type,
      bossSkills: _activeInstance.bossConfig.skills,
      currentHp: _activeInstance.currentHp,
      maxHp: _activeInstance.maxHp,
      prepareStartTime: inst.prepareStartTime,
      startTime: inst.startTime,
      totalParticipants: inst.participants?.length || 0,
      sessionId: inst.sessionId,
      nextSessionTime: this.getNextSessionTime(),
    };
  }

  // ── Reward Distribution ──

  private async distributeRewards(killed: boolean) {
    if (!_activeInstance) return;
    const inst = _activeInstance.instance;
    const participants = inst.participants || [];
    const sorted = [...participants].sort((a: any, b: any) => b.totalDamage - a.totalDamage);

    // Base exp values (adjust as needed)
    const baseExp = 50000;

    for (let i = 0; i < sorted.length; i++) {
      const p = sorted[i];
      const rank = i + 1;
      const damagePct = p.totalDamage / Math.max(1, _activeInstance.maxHp);
      let rewardItems: any[] = [];
      let expReward = 0;
      let spiritStone = 0;

      if (killed) {
        // Victory rewards
        expReward = baseExp;

        if (p.isLastHit) {
          // Last hit bonus - 仙界令牌 ×1
          rewardItems.push({
            type: 'material',
            name: '仙界令牌',
            quantity: 1,
          });
        }

        if (rank <= 3) {
          // 1-3: random 1-3 items from pool
          rewardItems.push(...this.generateRandomRewards(1, 3));
        } else if (rank <= 10) {
          // 4-10: random 1-2 items
          rewardItems.push(...this.generateRandomRewards(1, 2));
        } else if (rank <= 100) {
          // 11-100: 1 challenge book
          rewardItems.push({
            type: 'material',
            name: '挑战书',
            quantity: 1,
          });
        } else {
          // 100+: 100-1000 灵石
          spiritStone = 100 + Math.floor(Math.random() * 901);
        }
      } else {
        // Failure rewards - exp only based on damage %
        expReward = Math.floor(baseExp * Math.min(damagePct * 5, 0.6));
      }

      // Build mail attachments
      const attachments: any[] = [];

      if (expReward > 0) {
        // We'll add exp directly via character update
      }

      for (const item of rewardItems) {
        attachments.push(item);
      }

      if (spiritStone > 0) {
        attachments.push({ type: 'material', name: '灵石', quantity: spiritStone });
      }

      // Send mail with rewards
      const characterObjId = new mongoose.Types.ObjectId(p.characterId);
      const title = killed ? '世界BOSS讨伐成功奖励' : '世界BOSS讨伐失败补偿';
      const content = killed
        ? `恭喜你在讨伐${_activeInstance.bossConfig.name}中排名第${rank}名，伤害${p.totalDamage.toLocaleString()}！附件为你的奖励。`
        : `讨伐${_activeInstance.bossConfig.name}失败，根据你造成的伤害（${p.totalDamage.toLocaleString()}）发放修为补偿。`;

      try {
        await mailService.sendMail(characterObjId, title, content, attachments);

        // Add exp directly to character
        if (expReward > 0) {
          await Character.findByIdAndUpdate(p.characterId, { $inc: { exp: expReward } });
        }
      } catch (err) {
        console.error(`[WorldBoss] Failed to send reward to ${p.name}:`, err);
      }
    }

    console.log(`[WorldBoss] Rewards distributed to ${sorted.length} players. Killed: ${killed}`);
  }

  private generateRandomRewards(minCount: number, maxCount: number): any[] {
    const pool = [
      { type: 'material', name: '仙界令牌', weight: 10 },
      { type: 'material', name: '功法残卷', weight: 30 },
      { type: 'material', name: '天机密令', weight: 30 },
      { type: 'material', name: '挑战书', weight: 40 },
    ];

    const count = minCount + Math.floor(Math.random() * (maxCount - minCount + 1));
    const results: any[] = [];
    const totalWeight = pool.reduce((s, item) => s + item.weight, 0);

    for (let i = 0; i < count; i++) {
      let roll = Math.random() * totalWeight;
      for (const item of pool) {
        roll -= item.weight;
        if (roll <= 0) {
          results.push({ type: item.type, name: item.name, quantity: 1 });
          break;
        }
      }
    }

    return results;
  }

  // ── Helpers ──

  private async countOnlinePlayers(): Promise<number> {
    try {
      const redis = getRedis();
      const count = await redis.scard('online:users');
      return Math.max(1, count as number);
    } catch {
      return 1;
    }
  }

  private calculateDynamicHp(baseHp: number, onlinePlayers: number): number {
    const coefficient = Math.min(3.0, 1 + (onlinePlayers / 100) * 0.5);
    return Math.floor(baseHp * coefficient);
  }

  private getCurrentBossAttack(bi: typeof _activeInstance): number {
    if (!bi) return 500;
    let atk = bi.bossAttack;

    // 混沌圣兽: form-based attack bonus
    if (bi.bossConfig.id === 'shengshou' && bi.currentForm === 'attack') {
      atk = Math.floor(atk * 1.3);
    }

    // 混沌魔兽: rage bonus
    if (bi.bossConfig.id === 'moshou') {
      atk = Math.floor(atk * (1 + bi.rageAttackPct));
    }

    return atk;
  }

  private getCurrentBossDefense(bi: typeof _activeInstance): number {
    if (!bi) return 200;
    let def = bi.bossDefense;

    // 混沌圣兽: form-based defense bonus
    if (bi.bossConfig.id === 'shengshou' && bi.currentForm === 'defense') {
      def = Math.floor(def * 1.5);
    }

    return def;
  }

  private findLastHitCharacter(): string | null {
    if (!_activeInstance) return null;
    const participants = _activeInstance.instance.participants || [];
    const lastHitter = participants.find((p: any) => p.isLastHit);
    return lastHitter?.characterId || null;
  }

  private getParticipantName(characterId: string): string {
    if (!_activeInstance) return '';
    const p = _activeInstance.instance.participants?.find((p: any) => p.characterId === characterId);
    return p?.name || '';
  }

  private async getPlayerAttributes(characterId: string): Promise<any> {
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(4001, '角色不存在');

    try {
      const effective = await attributeService.getEffectiveAttributes(new mongoose.Types.ObjectId(characterId));
      return effective;
    } catch {
      // Fallback to character basic maxHp
      return {
        maxHp: character.maxHp || 1000,
        attack: 50,
        skill: 20,
        defense: 30,
        critRate: 5,
        critDmg: 150,
        dodge: 5,
        speed: 1,
      };
    }
  }

  private rebuildRankings() {
    if (!_activeInstance) return;
    const participants = _activeInstance.instance.participants || [];
    const sorted = [...participants].sort((a: any, b: any) => b.totalDamage - a.totalDamage);
    _activeInstance.instance.damageRanking = sorted.slice(0, 10).map((p: any, i: number) => ({
      rank: i + 1,
      characterId: p.characterId,
      name: p.name,
      totalDamage: p.totalDamage,
    }));
  }

  private getNextSessionTime(): string {
    const ts = _nextSessionTime || Date.now() + 60 * 1000;
    return new Date(ts).toISOString();
  }
  /**
   * Force start a boss session (admin only)
   */
  async forceStart() {
    await this.startPreparePhase();
    return { success: true, message: 'BOSS session forcefully started' };
  }
}

export const worldBossService = new WorldBossService();
