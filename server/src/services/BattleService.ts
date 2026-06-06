import mongoose from 'mongoose';
import { Character, Equipment, Mail, Attribute, Skill, MapProgress } from '../models';
import { attributeService } from './AttributeService';
import { dropService } from './DropService';
import { sectService } from './SectService';
import { achievementService } from './AchievementService';
import { questService } from './QuestService';
import { buildPlayerState, buildMonsterStates, processTick, useSkill, MonsterState, PlayerBattleState, SkillState } from './BattleShared';
import { MONSTER_CONFIG, MAP_CONFIG, ALL_SKILLS, ACTIVE_SKILLS, PASSIVE_SKILLS, FARM_HERBS, REALM_CONFIG, ENCHANT_MATERIAL_MAP } from '../types/game';
import { getRedis } from '../config/redis';
import { getIO } from '../socket';

const HERB_NAMES = new Set(FARM_HERBS.map(h => h.name));

export class BattleService {
  async initBattle(characterId: mongoose.Types.ObjectId, mapId: number) {
    const mapConfig = MAP_CONFIG.find(m => m.id === mapId);
    if (!mapConfig) throw new Error('Map not found');

    const monsters = MONSTER_CONFIG.filter(m => m.mapId === mapId);
    if (monsters.length === 0) throw new Error('No monsters on this map');

    const character = await Character.findById(characterId);
    if (!character) throw new Error('Character not found');

    // Build atomically deduct query: stamina always, heaven token if 仙界 map
    const updateInc: Record<string, number> = { stamina: -5 };
    const extraQueryFilter: Record<string, any> = {};
    if (mapConfig.type === '仙界') {
      updateInc.heavenTokens = -1;
      extraQueryFilter.heavenTokens = { $gte: 1 };
    }

    // Atomically deduct stamina (and heaven token for 仙界) at battle start to prevent race conditions
    const updatedChar = await Character.findOneAndUpdate(
      { _id: characterId, stamina: { $gte: 5 }, ...extraQueryFilter },
      { $inc: updateInc, isInBattle: true },
      { new: true }
    );
    if (!updatedChar) {
      if (mapConfig.type === '仙界') {
        // Check which condition failed for a better error message
        const freshChar = await Character.findById(characterId).select('stamina heavenTokens');
        if (!freshChar || freshChar.stamina < 5) throw new Error('体力不足，需要5点体力');
        throw new Error('仙界令牌不足，挑战仙界地图需要1个仙界令牌');
      }
      throw new Error('体力不足，需要5点体力');
    }
    character.stamina = updatedChar.stamina;
    character.heavenTokens = updatedChar.heavenTokens;

    const attrs = await attributeService.getEffectiveAttributes(characterId);
    const passiveEffects = await attributeService.getPassiveEffects(characterId);

    const playerState = buildPlayerState(attrs, character, passiveEffects);

    // Apply continuous pill buffs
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

    // Build monster states (wave 1 only)
    const wave1Ids = mapConfig.waves?.[1] || [];
    let wave1Configs: any[] = wave1Ids.length > 0
      ? MONSTER_CONFIG.filter(m => wave1Ids.includes(m.id))
      : monsters; // fallback: all monsters

    // Solo 凡间: 只有1只怪，降低数值到70%
    if (mapConfig.type === '凡间') {
      wave1Configs = [wave1Configs[0]].filter(Boolean).map(m => ({
        ...m,
        hp: Math.floor(m.hp * 0.7),
        attack: Math.floor(m.attack * 0.7),
        skill: Math.floor(m.skill * 0.7),
        defense: Math.floor(m.defense * 0.7),
      }));
    }

    const monsterStates = buildMonsterStates(wave1Configs);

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

    return {
      player: playerState,
      monsters: monsterStates,
      skills: skillStates,
      passiveSkills: passiveSkillNames,
      mapConfig,
    };
  }

  async finishBattle(characterId: mongoose.Types.ObjectId, mapId: number, victory: boolean, extraExpPct: number = 0, currentHp?: number) {
    const character = await Character.findById(characterId);
    if (!character) throw new Error('Character not found');

    // 安全限制：额外经验倍率上限 500%（由技能提供，客户端不可伪造）
    extraExpPct = Math.min(5, Math.max(0, extraExpPct));

    if (!victory) {
      const defeatAttrs = await attributeService.getEffectiveAttributes(characterId);
      character.maxHp = defeatAttrs.maxHp;
      character.currentHp = defeatAttrs.maxHp;
      character.shield = 0;
      character.isInBattle = false;
      await character.save();
      return { victory: false, rewards: null };
    }

    const mapConfig = MAP_CONFIG.find(m => m.id === mapId);
    if (!mapConfig) throw new Error('Map not found');

    // Stamina & heaven tokens already deducted atomically at battle start (initBattle)

    // Get character fortune for drop rate bonus
    const effectiveAttrs = await attributeService.getEffectiveAttributes(characterId);
    const fortune = effectiveAttrs.fortune || 0;

    // Solo 凡间: only 1 monster, white-only drops, reduced rewards
    const isSoloMortal = mapConfig.type === '凡间';
    const wave1MonsterIds = isSoloMortal ? (([...(mapConfig.waves?.[1] || [])].slice(0, 1)) as number[]) : [];

    const rewards = isSoloMortal
      ? await dropService.generateRewards(characterId, mapId, { isSoloMortal: true, monsterIds: wave1MonsterIds, fortune })
      : await dropService.generateRewards(characterId, mapId, { fortune });

    // Broadcast 彩色 drops to all players
    try {
      const colorfulItems = (rewards.items || []).filter((item: any) => item.quality === '彩色');
      if (colorfulItems.length > 0) {
        const io = getIO();
        for (const item of colorfulItems) {
          const itemType = item.type === 'equipment' ? '装备' : '功法';
          io.emit('chat:message', {
            channel: 'world',
            from: '系统',
            content: `恭喜 ${character.name} 在战斗中获得了${itemType}【${item.name}】！`,
            time: new Date().toISOString(),
            segments: [
              { text: `恭喜 ${character.name} 在战斗中获得了${itemType}【` },
              { text: item.name, color: '彩色' },
              { text: '】！' },
            ],
          });
        }
      }
    } catch (e) {
      console.error('[Battle] Failed to broadcast colorful drop:', e);
    }

    // Realm-based battle exp multiplier to keep combat relevant at high levels
    const realmCfg = REALM_CONFIG.find(r => r.name === character.realm);
    const realmIdx = realmCfg !== undefined ? REALM_CONFIG.indexOf(realmCfg) : 0;
    const expMult = Math.max(1, 1 + realmIdx * 1.5); // 练气1x, 道尊17.5x
    rewards.exp = Math.floor(rewards.exp * expMult);

    // Bag capacity check — count unique skill entries (stacked), not total quantities
    const equipmentCount = await Equipment.countDocuments({ characterId, isEquipped: false });
    const skillCount = await Skill.countDocuments({ characterId });
    // Count unique key types in pill/material Maps (stacked items share one slot)
    const pillSlots = character.pillInventory?.size || 0;
    const materialSlots = character.materialInventory?.size || 0;
    const totalItems = equipmentCount + skillCount + pillSlots + materialSlots;

    if (totalItems >= character.bagCapacity && rewards.items.length > 0) {
      // Bag full — roll back skill quantity increments and delete equipment
      const equipIds: mongoose.Types.ObjectId[] = [];
      for (const item of rewards.items) {
        if (item.type === 'equipment' && item.id) {
          equipIds.push(new mongoose.Types.ObjectId(item.id));
        }
        if (item.type === 'skill' && item.skillId) {
          // Rollback skill $inc (quantity would be 1 since it was just incremented)
          Skill.findOneAndUpdate(
            { characterId, skillId: item.skillId, rarity: item.quality, quantity: { $gt: 0 } },
            { $inc: { quantity: -1 } },
          ).catch(() => {});
        }
      }
      if (equipIds.length > 0) {
        await Equipment.deleteMany({ _id: { $in: equipIds } });
      }

      const mail = new Mail({
        characterId,
        sender: '系统',
        title: '战斗奖励（背包已满）',
        content: '背包已满，战斗奖励已转移至邮件，请清理背包后领取。',
        attachments: rewards.items.map((item: any) => ({
          type: item.type,
          itemId: item.id || undefined,
          name: item.name,
          quantity: item.quantity,
          quality: item.quality,
        })),
      });
      await mail.save();
      rewards.items = [];
    } else {
      // Bag has space — add pills/materials to character (single instance, no write conflict)
      for (const item of rewards.items) {
        if (item.type === 'material') {
          if (item.name === '仙界令牌') {
            character.heavenTokens += item.quantity;
          } else if (HERB_NAMES.has(item.name) || ENCHANT_MATERIAL_MAP[item.name]) {
            const current = character.materialInventory?.get(item.name) || 0;
            character.materialInventory!.set(item.name, current + item.quantity);
            character.markModified('materialInventory');
          } else {
            const current = character.pillInventory?.get(item.name) || 0;
            character.pillInventory!.set(item.name, current + item.quantity);
          }
        } else if (item.type === 'pill' || item.type === 'challenge_book') {
          const current = character.pillInventory?.get(item.name) || 0;
          character.pillInventory!.set(item.name, current + item.quantity);
          character.markModified('pillInventory');
        }
      }
    }

    // Bonus exp from passive
    const bonusExp = extraExpPct > 0 ? Math.floor(rewards.exp * extraExpPct) : 0;
    const attrsDocFB = await Attribute.findOne({ characterId });
    const expBoost = attrsDocFB?.pillBuff?.expBoost || 0;
    const pillBoostExp = expBoost > 0 ? Math.floor(rewards.exp * expBoost) : 0;

    // 普渡众仙
    let onlineExpBonus = 0;
    try {
      const passives = await attributeService.getPassiveEffects(characterId);
      const puDu = passives.find(p => p.name === '普渡众仙');
      if (puDu) {
        const redis = getRedis();
        const onlineCount = await redis.scard('online:users');
        const perPlayer = puDu.effect.perPlayerPct || 0;
        const maxPct = puDu.effect.maxPct || 0;
        const pct = Math.min(perPlayer * onlineCount, maxPct);
        if (pct > 0) onlineExpBonus = Math.floor(rewards.exp * pct);
      }
    } catch { /* Redis unavailable */ }

    const totalExpGained = rewards.exp + bonusExp + pillBoostExp + onlineExpBonus;
    character.exp += totalExpGained;
    character.spiritStones += rewards.spiritStones;
    // effectiveAttrs already fetched above (line ~163)
    character.maxHp = effectiveAttrs.maxHp;
    character.currentHp = effectiveAttrs.maxHp;
    character.shield = 0;
    character.isInBattle = false;
    await character.save();

    // 成就追踪：击杀数和经验
    try {
      const killCount = mapConfig?.monsterCount || 0;
      if (killCount > 0) {
        await achievementService.updateProgress(characterId.toString(), 'kill_monster', killCount);
      }
      if (totalExpGained > 0) {
        await achievementService.updateProgress(characterId.toString(), 'total_exp', totalExpGained);
      }
    } catch (e) {
      console.error('[Achievement] Failed to update battle progress:', e);
    }

    // 标记地图为已通关
    if (mapConfig) {
      try {
        const mapProg = await MapProgress.findOne({ characterId: character._id, mapId: mapId });
        if (mapProg && !mapProg.isCleared) {
          mapProg.isCleared = true;
          mapProg.clearedAt = new Date();
          await mapProg.save();
        }
      } catch (e) {
        console.error('[Battle] Failed to mark map cleared:', e);
      }
    }

    // 宗门任务#1：斩妖除魔（按地图怪物数追踪击杀）
    if (character.sectId && mapConfig) {
      try {
        await sectService.updateMissionProgress(character._id, 'daily', 1, mapConfig.monsterCount);
      } catch (e) {
        console.error('[Battle] Failed to update sect mission:', e);
      }
    }

    // 每日任务：完成战斗
    questService.reportProgress(character._id.toString(), 'daily_battle', 1).catch(() => {});
    // 每周任务：击败地图首领
    questService.reportProgress(character._id.toString(), 'weekly_boss_kill', 1).catch(() => {});

    return {
      victory: true,
      rewards: {
        ...rewards,
        bonusExp,
        totalExp: totalExpGained,
      },
    };
  }
}

export const battleService = new BattleService();
