import mongoose from 'mongoose';
import { Character, Equipment, Mail, Attribute, Skill } from '../models';
import { attributeService } from './AttributeService';
import { dropService } from './DropService';
import { sectService } from './SectService';
import { buildPlayerState, buildMonsterStates, processTick, useSkill, MonsterState, PlayerBattleState, SkillState } from './BattleShared';
import { MONSTER_CONFIG, MAP_CONFIG, ALL_SKILLS, ACTIVE_SKILLS, PASSIVE_SKILLS } from '../types/game';
import { getRedis } from '../config/redis';

export class BattleService {
  async initBattle(characterId: mongoose.Types.ObjectId, mapId: number) {
    const mapConfig = MAP_CONFIG.find(m => m.id === mapId);
    if (!mapConfig) throw new Error('Map not found');

    const monsters = MONSTER_CONFIG.filter(m => m.mapId === mapId);
    if (monsters.length === 0) throw new Error('No monsters on this map');

    const character = await Character.findById(characterId);
    if (!character) throw new Error('Character not found');

    if (character.stamina < 5) {
      throw new Error('体力不足，需要5点体力');
    }

    if (mapConfig.type === '仙界') {
      if (!character.heavenTokens || character.heavenTokens < 1) {
        throw new Error('仙界令牌不足，挑战仙界地图需要1个仙界令牌');
      }
    }

    character.isInBattle = true;
    await character.save();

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
    const wave1Configs = wave1Ids.length > 0
      ? MONSTER_CONFIG.filter(m => wave1Ids.includes(m.id))
      : monsters; // fallback: all monsters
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
    if (character.stamina >= 5) {
      character.stamina -= 5;
    }

    if (mapConfig?.type === '仙界' && character.heavenTokens > 0) {
      character.heavenTokens -= 1;
    }

    const rewards = await dropService.generateRewards(characterId, mapId);

    // Save material items
    for (const item of rewards.items) {
      if (item.type === 'material') {
        if (item.name === '仙界令牌') {
          character.heavenTokens += item.quantity;
        } else {
          const current = character.pillInventory?.get(item.name) || 0;
          character.pillInventory!.set(item.name, current + item.quantity);
        }
      }
    }

    // Bag capacity check
    const equipmentCount = await Equipment.countDocuments({ characterId });
    const pillTotal = Array.from(character.pillInventory?.entries() || [])
      .reduce((sum: number, [, qty]: [string, number]) => sum + qty, 0);
    const totalItems = equipmentCount + pillTotal;

    if (totalItems >= character.bagCapacity && rewards.items.length > 0) {
      for (const item of rewards.items) {
        if (item.type === 'pill') {
          const current = character.pillInventory?.get(item.name) || 0;
          if (current > 0) {
            const newQty = current - item.quantity;
            if (newQty <= 0) {
              character.pillInventory!.delete(item.name);
            } else {
              character.pillInventory!.set(item.name, newQty);
            }
          }
        } else if (item.type === 'material') {
          if (item.name === '仙界令牌') {
            character.heavenTokens = Math.max(0, character.heavenTokens - item.quantity);
          } else {
            const current = character.pillInventory?.get(item.name) || 0;
            if (current > 0) {
              const newQty = current - item.quantity;
              if (newQty <= 0) {
                character.pillInventory!.delete(item.name);
              } else {
                character.pillInventory!.set(item.name, newQty);
              }
            }
          }
        }
      }

      const equipIds: mongoose.Types.ObjectId[] = [];
      for (const item of rewards.items) {
        if (item.type === 'equipment' && item.id) {
          equipIds.push(new mongoose.Types.ObjectId(item.id));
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

    character.exp += rewards.exp + bonusExp + pillBoostExp + onlineExpBonus;
    character.spiritStones += rewards.spiritStones;
    const effectiveAttrs = await attributeService.getEffectiveAttributes(characterId);
    character.maxHp = effectiveAttrs.maxHp;
    character.currentHp = effectiveAttrs.maxHp;
    character.shield = 0;
    character.isInBattle = false;
    await character.save();

    // 宗门任务#1：斩妖除魔（按地图怪物数追踪击杀）
    if (character.sectId && mapConfig) {
      try {
        await sectService.updateMissionProgress(character._id, 'daily', 1, mapConfig.monsterCount);
      } catch (e) {
        console.error('[Battle] Failed to update sect mission:', e);
      }
    }

    return {
      victory: true,
      rewards: {
        ...rewards,
        bonusExp,
        totalExp: rewards.exp + bonusExp,
      },
    };
  }
}

export const battleService = new BattleService();
