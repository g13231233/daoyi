import mongoose from 'mongoose';
import { Character, Equipment, Skill, TowerProgress, Mail, Attribute } from '../models';
import { attributeService } from './AttributeService';
import { sectService } from './SectService';
import {
  buildPlayerState, processTick, useSkill as battleUseSkill,
  MonsterState, PlayerBattleState, SkillState, BattleTickResult,
} from './BattleShared';
import {
  TOWER_BASE_MONSTER, TOWER_MONSTER_PASSIVE_POOL,
  PASSIVE_SKILLS, ACTIVE_SKILLS, ALL_SKILLS,
} from '../types/game';
import { getRedis } from '../config/redis';
import { achievementService } from './AchievementService';
import { questService } from './QuestService';
import { AppError } from '../middleware/errorHandler';

/** 服务端战斗会话，防止客户端伪造战斗结果 */
interface TowerBattleSession {
  player: PlayerBattleState;
  monsters: MonsterState[];
  skills: SkillState[];
  floor: number;
  startedAt: number;
}

interface TowerMonsterConfig {
  name: string;
  hp: number;
  attack: number;
  skill: number;
  defense: number;
  speed: number;
  critRate: number;
  critDmg: number;
  dodge: number;
  hit?: number;
  block?: number;
  thorns?: number;
  lifeSteal?: number;
  penetrate?: number;
  minRarity: string;
  maxRarity: string;
  passives: string[];
  activeSkills: { name: string; rarity: string }[];
  expReward: number;
  stoneReward: number;
  isBoss: boolean;
}

function randomRarity(min: string, max: string): string {
  const rarities = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色'];
  const minIdx = rarities.indexOf(min);
  const maxIdx = rarities.indexOf(max);
  const idx = minIdx + Math.floor(Math.random() * (maxIdx - minIdx + 1));
  return rarities[idx];
}

/**
 * Tiered tower difficulty scaling:
 * F1-F30:   8% per floor (原版，低层保持友好)
 * F31-F60: 12% per floor (加速，中层挑战)
 * F61-F100: 16% per floor (高难度，高层压榨)
 * F101+:   20% per floor (无尽模式)
 */
function getTowerScale(floor: number): number {
  if (floor <= 30) return 1 + (floor - 1) * 0.08;
  if (floor <= 60) return 1 + 29 * 0.08 + (floor - 30) * 0.12;
  if (floor <= 100) return 1 + 29 * 0.08 + 30 * 0.12 + (floor - 60) * 0.16;
  return 1 + 29 * 0.08 + 30 * 0.12 + 40 * 0.16 + (floor - 100) * 0.20;
}

export class TowerService {
  /** 服务端战斗会话存储，key=characterId.toString() */
  private sessions = new Map<string, TowerBattleSession>();
  private readonly SESSION_TTL = 10 * 60 * 1000; // 10 分钟过期

  private getSession(characterId: string): TowerBattleSession | null {
    const session = this.sessions.get(characterId);
    if (!session) return null;
    if (Date.now() - session.startedAt > this.SESSION_TTL) {
      this.sessions.delete(characterId);
      return null;
    }
    return session;
  }

  private setSession(characterId: string, session: TowerBattleSession): void {
    this.sessions.set(characterId, session);
  }

  private deleteSession(characterId: string): void {
    this.sessions.delete(characterId);
  }

  /**
   * 服务端 tick：使用存储的战斗状态，客户端只传 skillIndex
   */
  processTickFromSession(characterId: string, skillIndex?: number): BattleTickResult | null {
    const session = this.getSession(characterId);
    if (!session) return null;
    const result = processTick(session.player, session.monsters, session.skills, skillIndex);
    // processTick 直接修改了 session 中的对象引用，无需重新赋值
    return result;
  }

  /**
   * 服务端 useSkill：使用存储的战斗状态，客户端只传 skillIndex
   */
  useSkillFromSession(characterId: string, skillIndex: number) {
    const session = this.getSession(characterId);
    if (!session) return null;
    const result = battleUseSkill(skillIndex, session.player, session.monsters, session.skills);
    return result;
  }

  /**
   * 服务端结算：根据存储的战斗状态判断胜负，不信任客户端传来的 victory
   */
  async finishFromServer(characterId: mongoose.Types.ObjectId, floor: number) {
    const cid = characterId.toString();
    const session = this.getSession(cid);
    if (!session) {
      throw new AppError(1005, '战斗状态已过期，请重新挑战');
    }
    if (session.floor !== floor) {
      throw new AppError(1005, '楼层不匹配');
    }

    const allMonstersDead = session.monsters.every(m => m.hp <= 0);
    const victory = allMonstersDead;

    // 清除会话
    this.deleteSession(cid);

    return this.finishFloor(characterId, floor, victory);
  }

  /**
   * Build monster state from config
   */
  buildMonsterState(config: TowerMonsterConfig): MonsterState {
    const rarity = randomRarity(config.minRarity, config.maxRarity);
    const state: MonsterState = {
      id: 0, name: config.name,
      hp: config.hp, maxHp: config.hp,
      attack: config.attack, skill: config.skill || 0,
      defense: config.defense, speed: config.speed || 1.0,
      critRate: config.critRate || 0.05, critDmg: config.critDmg || 1.5,
      dodge: config.dodge || 0.05,
      burnDps: 0, burnDuration: 0, burnRemaining: 0, burnAccum: 0,
      activeSkills: (config.activeSkills || []).map((as, idx) => {
        const cfg = ACTIVE_SKILLS[as.name as keyof typeof ACTIVE_SKILLS];
        const rd = cfg?.damageByRarity[rarity as keyof typeof cfg.damageByRarity] as any;
        return { name: as.name, rarity, cooldown: rd?.cooldown || 7, remainingCooldown: idx };
      }),
      passives: (config.passives || []).map(p => ({ name: '妖·' + p, rarity })),
      shield: 0, attackBoost: 0, dmgReduction: 0, stealRate: 0,
      regenPct: 0, shieldPct: 0, swordTrigger: 0, swordDmgPct: 0,
      penetratePct: 0, hpPctBonus: 0, heartDemonTrigger: 0, heartDemonDmg: 0,
      healSelfPct: 0, healBlocked: false, tickCounter: 0,
      hpCostPct: 0, atkSpeedPct: 0,
      block: config.block || 0, thorns: config.thorns || 0, hit: config.hit || 0,
      lifeSteal: config.lifeSteal || 0, fortune: 0, controlImmune: 0, penetrate: config.penetrate || 0, healAmplify: 0,
      slowPct: 0, vulnerabilityPct: 0, debuffRemaining: 0,
      hotHealPct: 0, hotRemaining: 0, hotAccum: 0,
      regenAccum: 0, hpCostAccum: 0,
    };

    if (config.passives) {
      for (const pName of config.passives) {
        const cfg = PASSIVE_SKILLS[pName as keyof typeof PASSIVE_SKILLS];
        if (!cfg || cfg.type !== 'passive') continue;
        const effect = cfg.effectByRarity[rarity as keyof typeof cfg.effectByRarity];
        if (!effect) continue;

        if ('attackPct' in effect) state.attackBoost += effect.attackPct;
        if ('dmgReduction' in effect) state.dmgReduction = Math.max(state.dmgReduction, effect.dmgReduction);
        if ('stealRate' in effect) state.stealRate = Math.max(state.stealRate, effect.stealRate);
        if ('regenPct' in effect) state.regenPct = Math.max(state.regenPct, effect.regenPct);
        if ('shieldPct' in effect) state.shieldPct = Math.max(state.shieldPct, effect.shieldPct);
        if ('triggerRate' in effect && 'swordDmgPct' in effect) {
          state.swordTrigger = Math.max(state.swordTrigger, effect.triggerRate || 0);
          state.swordDmgPct = Math.max(state.swordDmgPct, effect.swordDmgPct || 0);
        }
        if ('triggerRate' in effect && 'damagePct' in effect) {
          state.heartDemonTrigger = Math.max(state.heartDemonTrigger, effect.triggerRate || 0);
          state.heartDemonDmg = Math.max(state.heartDemonDmg, effect.damagePct || 0);
        }
        if ('penetratePct' in effect) state.penetratePct = Math.max(state.penetratePct, effect.penetratePct);
        if ('hpPct' in effect) state.hpPctBonus = Math.max(state.hpPctBonus, effect.hpPct);
        if ('teamHealPct' in effect) state.healSelfPct = Math.max(state.healSelfPct, effect.teamHealPct);
        if ('hpCostPct' in effect) state.hpCostPct = Math.max(state.hpCostPct, effect.hpCostPct);
        if ('atkSpeedPct' in effect) state.atkSpeedPct = Math.max(state.atkSpeedPct, effect.atkSpeedPct);
      }
    }

    // 吸血属性叠加到总吸血率
    if (state.lifeSteal > 0) {
      state.stealRate = Math.min((state.stealRate || 0) + state.lifeSteal, 0.80);
    }

    if (state.atkSpeedPct > 0) {
      state.speed = Math.min(state.speed * (1 + state.atkSpeedPct), state.speed * 5);
    }

    if (state.attackBoost > 0) {
      state.attack = Math.floor(state.attack * (1 + state.attackBoost));
    }
    if (state.hpPctBonus > 0) {
      const bonusHp = Math.floor(state.maxHp * state.hpPctBonus);
      state.maxHp += bonusHp;
      state.hp += bonusHp;
    }

    return state;
  }

  async getProgress(characterId: mongoose.Types.ObjectId) {
    let progress = await TowerProgress.findOne({ characterId });
    if (!progress) {
      progress = await TowerProgress.create({ characterId, highestFloor: 0, currentFloor: 1, floorCache: [] });
    }
    return progress;
  }

  private async getOrCreateFloorCache(progress: any, floor: number): Promise<{ monsterPassives: string[]; monsterName: string; monsterRarity: string; monsterActiveSkill: { name: string; rarity: string } }> {
    const existing = progress.floorCache?.find((f: any) => f.floor === floor);
    if (existing) {
      // 兼容旧缓存：没有 monsterActiveSkill 则生成并保存
      if (!existing.monsterActiveSkill) {
        const activeSkillPool = Object.keys(ACTIVE_SKILLS);
        const activeSkillName = activeSkillPool[Math.floor(Math.random() * activeSkillPool.length)];
        existing.monsterActiveSkill = { name: activeSkillName, rarity: existing.monsterRarity };
        await progress.save();
      }
      return existing;
    }

    const isBoss = floor % 10 === 0;
    const passives = this.pickPassives(floor, isBoss);
    const name = isBoss ? `第${floor}层守卫` : `塔妖·${floor}层`;
    const rarity = randomRarity(isBoss ? '紫色' : '白色', isBoss ? '彩色' : '紫色');

    // Pick one random active skill
    const activeSkillPool = Object.keys(ACTIVE_SKILLS);
    const activeSkillName = activeSkillPool[Math.floor(Math.random() * activeSkillPool.length)];
    const monsterActiveSkill = { name: activeSkillName, rarity };

    progress.floorCache.push({ floor, monsterPassives: passives, monsterName: name, monsterRarity: rarity, monsterActiveSkill });
    // Keep cache bounded — trim oldest when exceeding limit
    if (progress.floorCache.length > 200) {
      progress.floorCache = progress.floorCache.slice(-100);
    }
    await progress.save();
    return { monsterPassives: passives, monsterName: name, monsterRarity: rarity, monsterActiveSkill };
  }

  async getFloorInfo(characterId: mongoose.Types.ObjectId, floor: number) {
    let progress = await TowerProgress.findOne({ characterId });
    if (!progress) {
      progress = await TowerProgress.create({ characterId, highestFloor: 0, currentFloor: 1, floorCache: [] });
    }

    const cached = await this.getOrCreateFloorCache(progress, floor);
    const scale = getTowerScale(floor);
    const base = TOWER_BASE_MONSTER;
    const bossFloor = floor % 10 === 0;

    const baseSpeed = base.speed || 0.6;
    const adjustedSpeed = Math.min(3.0, baseSpeed * (1 + (floor - 1) * 0.008));
    const adjustedCrit = Math.min(0.20, (base.critRate || 0.05) + (floor - 1) * 0.001);
    const adjustedDodge = Math.min(0.12, (base.dodge || 0.03) + (floor - 1) * 0.0006);
    const hpVal = Math.floor(base.hp * scale) * (bossFloor ? 1.2 : 1);
    const atkVal = Math.floor(base.attack * scale) * (bossFloor ? 1.2 : 1);
    const skillVal = Math.floor(base.skill * scale) * (bossFloor ? 1.2 : 1);
    const defVal = Math.floor(base.defense * scale) * (bossFloor ? 1.2 : 1);

    return {
      floor,
      isBoss: bossFloor,
      monsters: [{
        ...base,
        name: cached.monsterName,
        hp: Math.floor(hpVal),
        attack: Math.floor(atkVal),
        skill: Math.floor(skillVal),
        defense: Math.floor(defVal),
        speed: adjustedSpeed,
        critRate: adjustedCrit,
        dodge: adjustedDodge,
        passives: cached.monsterPassives,
        activeSkill: cached.monsterActiveSkill,
        rarity: cached.monsterRarity,
      }],
      rewards: this.getFloorRewards(floor),
    };
  }

  private pickPassives(floor: number, isBoss: boolean): string[] {
    const count = isBoss ? Math.min(4, 1 + Math.floor(floor / 10)) : Math.min(3, 1 + Math.floor(floor / 5));
    const pool = [...TOWER_MONSTER_PASSIVE_POOL];
    const picked: string[] = [];
    for (let i = 0; i < count && pool.length > 0; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }
    return picked;
  }

  private getFloorRewards(floor: number, reduced: boolean = false) {
    const baseExp = 50 + floor * 15;
    const baseStones = 20 + floor * 8;
    const ratio = reduced ? 0.5 : 1;
    return {
      exp: Math.floor(baseExp * ratio),
      spiritStones: Math.floor(baseStones * ratio),
      bonusExp: Math.floor(baseExp * 0.1 * ratio),
    };
  }

  /**
   * Apply floor-dependent stat scaling and advanced stat injection
   * Called after buildMonsterState to add progressive difficulty
   */
  private applyFloorScaling(monster: MonsterState, floor: number, isBoss: boolean): void {
    // Speed: scales from base 0.6 → ~1.1 at F50, ~1.7 at F100, ~2.6 at F200
    const baseSpeed = TOWER_BASE_MONSTER.speed || 0.6;
    monster.speed = Math.min(3.0, baseSpeed * (1 + (floor - 1) * 0.008));

    // Crit rate: +0.1% per floor, cap 20%
    monster.critRate = Math.min(0.20, (TOWER_BASE_MONSTER.critRate || 0.05) + (floor - 1) * 0.001);

    // Dodge: +0.06% per floor, cap 12%
    monster.dodge = Math.min(0.12, (TOWER_BASE_MONSTER.dodge || 0.03) + (floor - 1) * 0.0006);

    // Boss floor: +20% to core stats
    if (isBoss) {
      monster.maxHp = Math.floor(monster.maxHp * 1.2);
      monster.hp = monster.maxHp;
      monster.attack = Math.floor(monster.attack * 1.2);
      monster.skill = Math.floor(monster.skill * 1.2);
      monster.defense = Math.floor(monster.defense * 1.2);
    }

    // High-floor advanced stat injection
    // Block: F30+ starts at 1%, +0.03%/floor, cap 4%
    if (floor >= 30) {
      monster.block = Math.min(0.04, 0.01 + (floor - 30) * 0.0003);
    }
    // Penetrate: F40+ starts at 2%, +0.05%/floor, cap 8%
    if (floor >= 40) {
      monster.penetratePct = Math.min(0.08, 0.02 + (floor - 40) * 0.0005);
    }
    // Hit: F40+ starts at 2%, +0.04%/floor, cap 6%
    if (floor >= 40) {
      monster.hit = Math.min(0.06, 0.02 + (floor - 40) * 0.0004);
    }
    // Thorns: F60+ starts at 1%, +0.04%/floor, cap 4%
    if (floor >= 60) {
      monster.thorns = Math.min(0.04, 0.01 + (floor - 60) * 0.0004);
    }
  }

  async startFloor(characterId: mongoose.Types.ObjectId, floor: number) {
    const character = await Character.findById(characterId);
    if (!character) throw new Error('Character not found');
    if (!Number.isInteger(floor) || floor < 1) {
      throw new AppError(1005, '无效的楼层参数');
    }

    const started = await Character.findOneAndUpdate(
      { _id: characterId, isInBattle: false },
      { isInBattle: true },
      { new: true }
    );
    if (!started) {
      throw new Error('已在战斗中');
    }

    try {
      const attrs = await attributeService.getEffectiveAttributes(characterId);
      const passiveEffects = await attributeService.getPassiveEffects(characterId);
      const playerState = buildPlayerState(attrs, character, passiveEffects);

    // Reset HP to full for each floor
    playerState.hp = playerState.maxHp;

    // Apply pill buffs
    const attrsDoc = await Attribute.findOne({ characterId });
    if (attrsDoc?.pillBuff) {
      if (attrsDoc.pillBuff.hpRegen) {
        playerState.regenPct = Math.max(playerState.regenPct, attrsDoc.pillBuff.hpRegen);
      }
      if (attrsDoc.pillBuff.defenseBoost) {
        playerState.dmgReduction = Math.max(playerState.dmgReduction, attrsDoc.pillBuff.defenseBoost);
      }
    }
    if (character.shield > 0) {
      playerState.shield = character.shield;
    }

    const now = new Date();
    const activeBuffs = (character.pillBuffs || []).filter((b: any) => b.expiresAt > now);
    for (const buff of activeBuffs) {
      if (buff.effect?.reviveHpPct) {
        playerState.autoRescuePct = Math.max(playerState.autoRescuePct, buff.effect.reviveHpPct);
      }
      if (buff.effect?.reviveFullPct) {
        playerState.autoRescueFullPct = Math.max(playerState.autoRescueFullPct, buff.effect.reviveFullPct);
      }
      if (buff.effect?.shieldBattlePct) {
        playerState.shield = Math.floor(playerState.maxHp * buff.effect.shieldBattlePct);
      }
      if (buff.effect?.battleHpCostPct && buff.effect?.battleAtkBoostPct) {
        const cost = Math.floor(playerState.maxHp * buff.effect.battleHpCostPct);
        playerState.hp = Math.max(1, playerState.hp - cost);
        playerState.attack = Math.floor(playerState.attack * (1 + buff.effect.battleAtkBoostPct));
        playerState.baseAttack = Math.floor(playerState.baseAttack * (1 + buff.effect.battleAtkBoostPct));
      }
    }

    // Build floor monster (use cached passives so monsters don't change on refresh)
    let progress = await TowerProgress.findOne({ characterId });
    if (!progress) {
      progress = await TowerProgress.create({ characterId, highestFloor: 0, currentFloor: 1, floorCache: [] });
    }
    const cached = await this.getOrCreateFloorCache(progress, floor);
    const isBossFloor = floor % 10 === 0;
    const scale = getTowerScale(floor);
    const base = TOWER_BASE_MONSTER;
    const monsterConfig: TowerMonsterConfig = {
      name: cached.monsterName,
      hp: Math.floor(base.hp * scale),
      attack: Math.floor(base.attack * scale),
      skill: Math.floor(base.skill * scale),
      defense: Math.floor(base.defense * scale),
      speed: base.speed || 1.0,
      critRate: base.critRate || 0.05,
      critDmg: base.critDmg || 1.5,
      dodge: base.dodge || 0.05,
      minRarity: cached.monsterRarity,
      maxRarity: cached.monsterRarity,
      passives: cached.monsterPassives,
      activeSkills: [cached.monsterActiveSkill],
      expReward: 0,
      stoneReward: 0,
      isBoss: isBossFloor,
    };
    const monster = this.buildMonsterState(monsterConfig);
    // 先应用境界缩放，再重新施加被动攻速加成（buildMonsterState会被缩放覆盖）
    this.applyFloorScaling(monster, floor, isBossFloor);
    if (monster.atkSpeedPct > 0) {
      monster.speed = Math.min(monster.speed * (1 + monster.atkSpeedPct), monster.speed * 5);
    }

    // Get equipped active skills
    const skillStates: SkillState[] = [];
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

    const passiveSkillNames = passiveEffects.map((pe: any) => ({
      name: pe.name,
      rarity: pe.rarity,
    }));

    // 存储服务端战斗会话，防止客户端伪造战斗结果
    this.setSession(characterId.toString(), {
      player: playerState,
      monsters: [monster],
      skills: skillStates,
      floor,
      startedAt: Date.now(),
    });

    return {
      player: playerState,
      monsters: [monster],
      skills: skillStates,
      passiveSkills: passiveSkillNames,
      floor,
      isBoss: floor % 10 === 0,
    };
    } catch (error) {
      // Reset isInBattle on error to prevent permanent battle lock
      await Character.findByIdAndUpdate(characterId, { isInBattle: false });
      throw error;
    }
  }

  async finishFloor(characterId: mongoose.Types.ObjectId, floor: number, victory: boolean) {
    const character = await Character.findById(characterId);
    if (!character) throw new Error('Character not found');
    character.isInBattle = false;

    let progress = await TowerProgress.findOne({ characterId });
    if (!progress) {
      progress = await TowerProgress.create({ characterId, highestFloor: 0, currentFloor: 1, floorCache: [] });
    }

    const isNewFloor = floor > progress.highestFloor;
    const reduced = !isNewFloor;

    if (victory) {
      const rewards = this.getFloorRewards(floor, reduced);

      // 预生成下一层的怪物缓存，确保玩家进入下一层时功法已固定
      const nextFloor = floor + 1;
      const nextCached = progress.floorCache?.find((f: any) => f.floor === nextFloor);
      if (!nextCached) {
        const isNextBoss = nextFloor % 10 === 0;
        const nextPassives = this.pickPassives(nextFloor, isNextBoss);
        const nextRarity = randomRarity(isNextBoss ? '紫色' : '白色', isNextBoss ? '彩色' : '紫色');
        const nextActiveSkillPool = Object.keys(ACTIVE_SKILLS);
        const nextActiveSkillName = nextActiveSkillPool[Math.floor(Math.random() * nextActiveSkillPool.length)];
        progress.floorCache.push({
          floor: nextFloor,
          monsterPassives: nextPassives,
          monsterName: isNextBoss ? `第${nextFloor}层守卫` : `塔妖·${nextFloor}层`,
          monsterRarity: nextRarity,
          monsterActiveSkill: { name: nextActiveSkillName, rarity: nextRarity },
        });
        // Keep cache bounded
        if (progress.floorCache.length > 200) {
          progress.floorCache = progress.floorCache.slice(-100);
        }
      }

      // Apply bonus exp from passive (吸星大法)
      const passives = await attributeService.getPassiveEffects(characterId);
      const xxdh = passives.find(p => p.name === '吸星大法');
      const extraExpPct = xxdh ? xxdh.effect.expBonus : 0;

      // 普渡众仙
      let onlineExpBonus = 0;
      try {
        const pdzx = passives.find(p => p.name === '普渡众仙');
        if (pdzx) {
          const redis = getRedis();
          const onlineCount = await redis.scard('online:users');
          const perPlayer = pdzx.effect.perPlayerPct || 0;
          const maxPct = pdzx.effect.maxPct || 0;
          const pct = Math.min(perPlayer * onlineCount, maxPct);
          if (pct > 0) onlineExpBonus = Math.floor(rewards.exp * pct);
        }
      } catch { /* Redis unavailable */ }

      const bonusExp = extraExpPct > 0 ? Math.floor(rewards.exp * extraExpPct) : 0;
      character.exp += rewards.exp + bonusExp + onlineExpBonus;
      character.spiritStones += rewards.spiritStones;

      // Update progress
      if (isNewFloor) {
        progress.highestFloor = floor;
        // 首次通关奖励 1 仙玉
        character.jade = (character.jade || 0) + 1;
      }
      progress.currentFloor = floor + 1;
      if (isNewFloor) {
        progress.totalFloorsCleared += 1;
      }
      await progress.save();

      // Restore character
      const effectiveAttrs = await attributeService.getEffectiveAttributes(characterId);
      character.maxHp = effectiveAttrs.maxHp;
      character.currentHp = effectiveAttrs.maxHp;
      character.shield = 0;
      await character.save();

      // 成就追踪：通天塔层数
      try {
        await achievementService.updateProgress(characterId.toString(), 'tower_floor', 0, {
          floor: progress.highestFloor,
        });
      } catch (e) {
        console.error('[Achievement] Failed to update tower progress:', e);
      }

      // 宗门任务#4：通天试炼（每日，追踪通关层数）
      if (character.sectId) {
        sectService.updateMissionProgress(character._id, 'daily', 4, 1).catch(() => {});
      }

      // 每周任务：通天塔累计层数
      questService.reportProgress(character._id.toString(), 'weekly_tower', 1).catch(() => {});

      return {
        victory,
        floor,
        nextFloor: floor + 1,
        rewards: { ...rewards, jade: isNewFloor ? 1 : 0 },
        isNewFloor,
      };
    }

    // Defeat — restore character HP
    const effectiveAttrs = await attributeService.getEffectiveAttributes(characterId);
    character.maxHp = effectiveAttrs.maxHp;
    character.currentHp = effectiveAttrs.maxHp;
    character.shield = 0;
    await character.save();

    return {
      victory,
      floor,
      nextFloor: floor,
      rewards: null,
    };
  }
}

export const towerService = new TowerService();
