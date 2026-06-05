import mongoose from 'mongoose';
import { ArenaRanking, Character, DailyRecord, SkillScheme, Skill, Attribute } from '../models';
import { AppError } from '../middleware';
import { attributeService } from './AttributeService';
import { questService } from './QuestService';
import { sectService } from './SectService';
import { mailService } from './MailService';
import { buildPlayerState, MonsterState, PlayerBattleState, SkillState } from './BattleShared';
import { ACTIVE_SKILLS, PASSIVE_SKILLS, ALL_SKILLS } from '../types/game';

export class ArenaService {
  /**
   * Initialize 30 arena ranking slots if they don't exist
   */
  async initSlots() {
    const count = await ArenaRanking.countDocuments();
    if (count >= 30) return;

    const existing = await ArenaRanking.find().select('rank');
    const existingRanks = new Set(existing.map(r => r.rank));

    const slots = [];
    for (let rank = 1; rank <= 30; rank++) {
      if (!existingRanks.has(rank)) {
        slots.push({ rank });
      }
    }

    if (slots.length > 0) {
      await ArenaRanking.insertMany(slots);
      console.log(`[Arena] Created ${slots.length} missing ranking slots`);
    }
  }

  /**
   * Get arena ranking list
   */
  async getRanking() {
    await this.initSlots();

    const rankings = await ArenaRanking.find()
      .sort({ rank: 1 })
      .populate('characterId', 'name realm realmLevel nameEffect');

    return rankings.map(r => ({
      rank: r.rank,
      characterId: r.characterId?._id?.toString(),
      name: (r.characterId as any)?.name || '空位',
      realm: (r.characterId as any)?.realm || '-',
      realmLevel: (r.characterId as any)?.realmLevel || 0,
      nameEffect: (r.characterId as any)?.nameEffect || '',
      bonus: this.calculateBonus(r.rank),
      defenseSchemeIndex: r.defenseSchemeIndex || 1,
    }));
  }

  /**
   * Calculate cultivation speed bonus based on rank
   */
  calculateBonus(rank: number): number {
    const clamped = Math.max(1, Math.min(30, rank));
    if (clamped === 1) return 0.30;
    if (clamped === 30) return 0.01;
    return 0.30 - (clamped - 1) * (0.29 / 29);
  }

  /**
   * Occupy an empty position
   */
  async occupyPosition(characterId: mongoose.Types.ObjectId, rank: number) {
    const existing = await ArenaRanking.findOne({ characterId });
    if (existing) throw new AppError(6001, '已有占领位置');

    const position = await ArenaRanking.findOne({ rank });
    if (!position) throw new AppError(6002, '位置不存在');
    if (position.characterId) throw new AppError(6003, '该位置已被占领');

    position.characterId = characterId;
    position.occupiedAt = new Date();
    await position.save();

    return { rank, bonus: this.calculateBonus(rank) };
  }

  /**
   * Start an arena challenge battle — build both sides' states
   */
  async startBattle(characterId: mongoose.Types.ObjectId, targetRank: number) {
    // Check not self
    const challengerRank = await ArenaRanking.findOne({ characterId });
    if (challengerRank && challengerRank.rank === targetRank) {
      throw new AppError(6005, '不能挑战自己');
    }

    // Can only challenge higher ranks (lower number), not lower ranks
    if (challengerRank && targetRank > challengerRank.rank) {
      throw new AppError(6010, '只能向上挑战，不能挑战排名低于自己的对手');
    }

    // Check position occupied
    const target = await ArenaRanking.findOne({ rank: targetRank });
    if (!target || !target.characterId) throw new AppError(6002, '目标位置无人占领');

    // Check 挑战书
    const challengerChar = await Character.findById(characterId);
    if (!challengerChar) throw new AppError(2004, '角色不存在');

    const challengeBookQty = challengerChar.pillInventory?.get('挑战书') || 0;
    if (challengeBookQty < 1) {
      throw new AppError(6009, '需要挑战书才能挑战');
    }

    // ---- Build challenger state ----
    const challengerAttrs = await attributeService.getEffectiveAttributes(characterId);
    const challengerPassiveEffects = await attributeService.getPassiveEffects(characterId);
    const challengerPlayerState = buildPlayerState(challengerAttrs, challengerChar, challengerPassiveEffects, true);
    challengerPlayerState.hp = challengerPlayerState.maxHp;

    // Apply pill buffs to challenger
    const attrsDoc = await Attribute.findOne({ characterId });
    if (attrsDoc?.pillBuff) {
      if (attrsDoc.pillBuff.hpRegen) {
        challengerPlayerState.regenPct = Math.max(challengerPlayerState.regenPct, attrsDoc.pillBuff.hpRegen);
      }
      if (attrsDoc.pillBuff.defenseBoost) {
        challengerPlayerState.dmgReduction = Math.max(challengerPlayerState.dmgReduction, attrsDoc.pillBuff.defenseBoost);
      }
    }
    if (challengerChar.shield > 0) {
      challengerPlayerState.shield = challengerChar.shield;
    }

    // 涅槃丹: apply revive-once buff from active pill buffs
    const arenaNow = new Date();
    const arenaActiveBuffs = (challengerChar.pillBuffs || []).filter((b: any) => b.expiresAt > arenaNow);
    for (const buff of arenaActiveBuffs) {
      if (buff.effect?.reviveFullPct) {
        challengerPlayerState.autoRescueFullPct = Math.max(challengerPlayerState.autoRescueFullPct, buff.effect.reviveFullPct);
      }
    }

    // Challenger's active skills
    const challengerSkills: SkillState[] = [];
    if (challengerChar.equippedSkills && challengerChar.equippedSkills.length > 0) {
      const skills = await Skill.find({ _id: { $in: challengerChar.equippedSkills } });
      skills.forEach((s: any) => {
        const config = (ALL_SKILLS as any)[s.skillName as string];
        if (!config || config.type !== 'active') return;
        const rarityData = config.damageByRarity?.[s.rarity as string];
        if (!rarityData) return;
        challengerSkills.push({
          index: challengerSkills.length,
          name: s.skillName,
          rarity: s.rarity,
          cooldown: rarityData.cooldown,
          remainingCooldown: 0,
          type: 'active',
        });
      });
    }

    const challengerPassiveSkillNames = challengerPassiveEffects.map((pe: any) => ({
      name: pe.name,
      rarity: pe.rarity,
    }));

    // ---- Build defender state ----
    const defenderChar = await Character.findById(target.characterId);
    if (!defenderChar) throw new AppError(2004, '防守方角色不存在');

    const defenderAttrs = await attributeService.getEffectiveAttributes(target.characterId);

    // Load defender's defense scheme skills
    const defenseScheme = await SkillScheme.findOne({ characterId: target.characterId, schemeIndex: target.defenseSchemeIndex || 1 });
    let defenderSkillIds: mongoose.Types.ObjectId[] = [];

    if (defenseScheme && defenseScheme.skillIds.length > 0) {
      defenderSkillIds = defenseScheme.skillIds;
    } else {
      // Fall back to equipped skills
      defenderSkillIds = defenderChar.equippedSkills || [];
    }

    const defenderSkillsData = await Skill.find({ _id: { $in: defenderSkillIds } });

    // Build defender passive effects manually (using defense scheme skills)
    const defenderPassiveEffects: Array<{ name: string; rarity: string; effect: Record<string, number> }> = [];
    const defenderActiveSkillStates: SkillState[] = [];

    for (const skill of defenderSkillsData) {
      const activeConfig = ACTIVE_SKILLS[skill.skillName as keyof typeof ACTIVE_SKILLS];
      const passiveConfig = PASSIVE_SKILLS[skill.skillName as keyof typeof PASSIVE_SKILLS];

      if (activeConfig) {
        const rarityData = activeConfig.damageByRarity[skill.rarity as keyof typeof activeConfig.damageByRarity] as any;
        if (rarityData) {
          defenderActiveSkillStates.push({
            index: defenderActiveSkillStates.length,
            name: skill.skillName,
            rarity: skill.rarity,
            cooldown: rarityData.cooldown,
            remainingCooldown: 0,
            type: 'active',
          });
        }
      } else if (passiveConfig) {
        const effect = passiveConfig.effectByRarity[skill.rarity as keyof typeof passiveConfig.effectByRarity];
        if (effect) {
          defenderPassiveEffects.push({
            name: skill.skillName,
            rarity: skill.rarity,
            effect: effect as unknown as Record<string, number>,
          });
        }
      }
    }

    // Build defender as player state first, then convert to monster
    const defenderPlayerState = buildPlayerState(defenderAttrs, defenderChar, defenderPassiveEffects, true);
    defenderPlayerState.hp = defenderPlayerState.maxHp;

    // Apply pill buffs to defender
    const defenderAttrsDoc = await Attribute.findOne({ characterId: target.characterId });
    if (defenderAttrsDoc?.pillBuff) {
      if (defenderAttrsDoc.pillBuff.hpRegen) {
        defenderPlayerState.regenPct = Math.max(defenderPlayerState.regenPct, defenderAttrsDoc.pillBuff.hpRegen);
      }
      if (defenderAttrsDoc.pillBuff.defenseBoost) {
        defenderPlayerState.dmgReduction = Math.max(defenderPlayerState.dmgReduction, defenderAttrsDoc.pillBuff.defenseBoost);
      }
    }

    // Convert defender to monster state for use with processTick
    const defenderMonster = this.buildDefenderMonsterState(defenderPlayerState, defenderActiveSkillStates, defenderPassiveEffects, defenderChar.name);

    // Store battle info for finish
    // We store the defender info in the ranking temporarily or pass it back for the client to use in tick calls
    return {
      player: challengerPlayerState,
      monsters: [defenderMonster],
      skills: challengerSkills,
      passiveSkills: challengerPassiveSkillNames,
      targetRank,
      defenderName: defenderChar.name,
    };
  }

  /**
   * Convert a defender's player state and skills into a MonsterState for use with processTick
   */
  private buildDefenderMonsterState(
    defender: PlayerBattleState,
    skills: SkillState[],
    passiveEffects: Array<{ name: string; rarity: string; effect: Record<string, number> }>,
    name: string,
  ): MonsterState {
    const state: MonsterState = {
      id: -1,
      name: name || '防守者',
      hp: defender.hp,
      maxHp: defender.maxHp,
      attack: defender.attack,
      skill: defender.skill || 0,
      defense: defender.defense,
      speed: defender.speed,
      critRate: defender.critRate / 100,
      critDmg: defender.critDmg,
      dodge: defender.dodge / 100,
      burnDps: 0, burnDuration: 0, burnRemaining: 0, burnAccum: 0,
      activeSkills: skills.map((s, idx) => ({
        name: s.name,
        rarity: s.rarity,
        cooldown: s.cooldown,
        remainingCooldown: idx, // stagger initial cooldowns
      })),
      passives: passiveEffects.map(pe => ({ name: pe.name, rarity: pe.rarity })),
      shield: defender.shield || 0,
      attackBoost: 0,
      dmgReduction: defender.dmgReduction || 0,
      stealRate: defender.stealRate || 0,
      regenPct: defender.regenPct || 0,
      shieldPct: defender.shieldPct || 0,
      swordTrigger: defender.swordTrigger || 0,
      swordDmgPct: defender.swordDmgPct || 0,
      penetratePct: defender.penetratePct || 0,
      hpPctBonus: 0,
      heartDemonTrigger: 0,
      heartDemonDmg: 0,
      healSelfPct: 0,
      healBlocked: false,
      tickCounter: 0,
      hpCostPct: 0,
      atkSpeedPct: 0,
      block: defender.block || 0,
      thorns: defender.thorns || 0,
      hit: (defender.hit || 0) / 100,
      lifeSteal: defender.lifeSteal || 0,
      fortune: 0, controlImmune: 0,
      penetrate: defender.penetrate || 0,
      healAmplify: defender.healAmplify || 0,
      slowPct: 0, vulnerabilityPct: 0, debuffRemaining: 0,
      hotHealPct: 0, hotRemaining: 0, hotAccum: 0,
      regenAccum: 0, hpCostAccum: 0,
    };

    // Apply additional monster-specific passive effects from defense scheme
    for (const pe of passiveEffects) {
      switch (pe.name) {
        case '太阴冥咒':
          state.heartDemonTrigger = (pe.effect.triggerRate || 0);
          state.heartDemonDmg = (pe.effect.damagePct || 0);
          break;
        case '仁心真经':
          state.healSelfPct = (pe.effect.teamHealPct || 0);
          break;
        case '化血魔功':
          state.hpCostPct = pe.effect.hpCostPct || 0;
          state.atkSpeedPct = pe.effect.atkSpeedPct || 0;
          break;
      }
    }

    if (state.atkSpeedPct > 0) {
      state.speed = Math.min(state.speed * (1 + state.atkSpeedPct), state.speed * 5);
    }

    if (state.dmgReduction > 0) {
      state.dmgReduction = Math.min(state.dmgReduction, 0.5);
    }

    return state;
  }

  /**
   * Finish an arena challenge battle — apply results
   */
  async finishBattle(characterId: mongoose.Types.ObjectId, targetRank: number, victory: boolean) {
    const challengerChar = await Character.findById(characterId);
    if (!challengerChar) throw new AppError(2004, '角色不存在');

    const target = await ArenaRanking.findOne({ rank: targetRank });
    if (!target) throw new AppError(6002, '目标位置不存在');

    if (victory) {
      // Consume 挑战书 on win
      const currentQty = challengerChar.pillInventory?.get('挑战书') || 0;
      if (currentQty <= 1) {
        challengerChar.pillInventory!.delete('挑战书');
      } else {
        challengerChar.pillInventory!.set('挑战书', currentQty - 1);
      }
      challengerChar.markModified('pillInventory');
      await challengerChar.save();

      // 宗门每周任务#1：斩仙试炼（追踪胜利场次）
      if (challengerChar.sectId) {
        sectService.updateMissionProgress(challengerChar._id, 'weekly', 1, 1).catch(() => {});
      }
      // 宗门每日任务#9：斩仙试炼（挑战即算，不论输赢）
      if (challengerChar.sectId) {
        sectService.updateMissionProgress(challengerChar._id, 'daily', 9, 1).catch(() => {});
      }

      // 每日任务：斩仙台挑战
      questService.reportProgress(challengerChar._id.toString(), 'daily_arena', 1).catch(() => {});

      // Swap positions: challenger takes target's rank, defender gets challenger's old rank
      const challengerExisting = await ArenaRanking.findOne({ characterId });
      if (challengerExisting) {
        const challengerOldRank = challengerExisting.rank;
        if (challengerOldRank === targetRank) {
          return { victory, newRank: targetRank, bonus: this.calculateBonus(targetRank) };
        }

        // Capture defender's characterId BEFORE the swap
        const defenderCharId = target.characterId;

        // Atomic 3-step rank swap using findOneAndUpdate with conditions:
        // Step 1: Free up challenger's old rank (原子操作)
        await ArenaRanking.findOneAndUpdate(
          { _id: challengerExisting._id, rank: challengerOldRank },
          { $set: { rank: -1 } }
        );
        // Step 2: Move defender into challenger's old rank — only if target rank unchanged
        await ArenaRanking.findOneAndUpdate(
          { _id: target._id, rank: targetRank, characterId: defenderCharId },
          { $set: { rank: challengerOldRank } }
        );
        // Step 3: Move challenger into target's rank (从 -1 到 targetRank)
        await ArenaRanking.findOneAndUpdate(
          { _id: challengerExisting._id, rank: -1 },
          { $set: { rank: targetRank, characterId, occupiedAt: new Date() } }
        );

        // Restore both challenger and defender HP
        const restoreHp = async (cid: mongoose.Types.ObjectId) => {
          const c = await Character.findById(cid);
          if (c) {
            const attrs = await attributeService.getEffectiveAttributes(cid);
            c.currentHp = attrs.maxHp;
            c.shield = 0;
            await c.save();
          }
        };
        await restoreHp(characterId);
        if (defenderCharId) await restoreHp(defenderCharId);

        // Send mail to defeated defender
        if (defenderCharId) {
          const challengerName = challengerChar.name;
          mailService.sendMail(
            defenderCharId,
            '斩仙台——位置被夺',
            `道友 ${challengerName} 挑战了你的斩仙台第${targetRank}名位置，挑战成功，你的排名已被取代。`,
          ).catch(() => {});
        }
      } else {
        // Challenger doesn't have a rank yet — take over target's position (原子操作)
        const noRankDefenderId = target.characterId;
        const taken = await ArenaRanking.findOneAndUpdate(
          { _id: target._id, rank: targetRank, characterId: noRankDefenderId },
          { $set: { characterId, occupiedAt: new Date() } },
          { new: true }
        );
        if (!taken) {
          // 目标位置已被其他挑战者抢占 — 尝试随机分配一个空位
          return { victory: false, expLoss: 0, message: '目标位置已被其他玩家抢占' };
        }

        // Restore challenger HP
        const restoreHp = async (cid: mongoose.Types.ObjectId) => {
          const c = await Character.findById(cid);
          if (c) {
            const attrs = await attributeService.getEffectiveAttributes(cid);
            c.currentHp = attrs.maxHp;
            c.shield = 0;
            await c.save();
          }
        };
        await restoreHp(characterId);

        // Send mail to defeated defender
        if (noRankDefenderId) {
          const challengerName = challengerChar.name;
          mailService.sendMail(
            noRankDefenderId,
            '斩仙台——位置被夺',
            `道友 ${challengerName} 挑战了你的斩仙台第${targetRank}名位置，挑战成功，你的排名已被取代。`,
          ).catch(() => {});
        }
      }

      return { victory, newRank: targetRank, bonus: this.calculateBonus(targetRank) };
    } else {
      // Defeat — lose 1% current exp (挑战书 NOT consumed)
      const expLoss = Math.floor(challengerChar.exp * 0.01);
      challengerChar.exp = Math.max(0, challengerChar.exp - expLoss);
      challengerChar.currentHp = challengerChar.maxHp;
      challengerChar.shield = 0;
      await challengerChar.save();

      // Send mail to defender that someone failed to challenge them
      const defenderId = target.characterId;
      if (defenderId) {
        const challengerName = challengerChar.name;
        mailService.sendMail(
          defenderId,
          '斩仙台——挑战失败',
          `道友 ${challengerName} 挑战你的斩仙台第${targetRank}名位置，挑战失败。`,
        ).catch(() => {});
      }

      return { victory: false, expLoss };
    }
  }

  async setDefenseScheme(characterId: mongoose.Types.ObjectId, schemeIndex: number) {
    if (schemeIndex < 1 || schemeIndex > 5) throw new AppError(6007, '方案索引无效');

    const position = await ArenaRanking.findOne({ characterId });
    if (!position) throw new AppError(6006, '未占领任何位置');

    const scheme = await SkillScheme.findOne({ characterId, schemeIndex });
    if (!scheme) throw new AppError(6008, '该功法方案不存在');

    position.defenseSchemeIndex = schemeIndex;
    await position.save();
    return { defenseSchemeIndex: schemeIndex };
  }
}

export const arenaService = new ArenaService();
