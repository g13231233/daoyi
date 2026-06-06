import mongoose from 'mongoose';
import { DaoYiArena, Character, Skill, Attribute, IChallengeLogEntry } from '../models';
import { AppError } from '../middleware';
import { attributeService } from './AttributeService';
import { mailService } from './MailService';
import { buildPlayerState, PlayerBattleState, MonsterState, SkillState } from './BattleShared';
import { ACTIVE_SKILLS, PASSIVE_SKILLS, ALL_SKILLS } from '../types/game';
import { getIO } from '../socket';
import { withLock } from '../utils';

const SHOP_ITEMS = [
  { name: '功法残卷', price: 10 },
  { name: '天机密令', price: 10 },
  { name: '挑战书', price: 5 },
  { name: '仙界令牌', price: 100 },
  { name: '灵泉', price: 5 },
  { name: '异火', price: 5 },
];

const HOLD_REWARDS: Array<{ name: string; quantity: number; isPoints?: boolean }> = [
  { name: '仙界令牌', quantity: 1 },
  { name: '天机密令', quantity: 10 },
  { name: '功法残卷', quantity: 10 },
  { name: '挑战书', quantity: 10 },
  { name: '灵泉', quantity: 10 },
  { name: '异火', quantity: 10 },
  { name: '擂台积分', quantity: 100, isPoints: true },
];

const HOLD_DURATION_MS = 30 * 60 * 1000; // 30 min
const COOLDOWN_DURATION_MS = 60 * 60 * 1000; // 1 hour
const BATTLE_TIMEOUT_MS = 5 * 60 * 1000; // 5 min, battle stale timeout

export class DaoYiService {
  private async initArena() {
    let arena = await DaoYiArena.findOne();
    if (!arena) {
      arena = await DaoYiArena.create({});
    }
    return arena;
  }

  /**
   * Check if current holder has held for 30 min — called by cron & getStatus
   */
  async checkHoldReward(): Promise<void> {
    const arena = await this.initArena();
    if (arena.currentHolder && arena.holdStartTime) {
      const elapsed = Date.now() - arena.holdStartTime.getTime();
      if (elapsed >= HOLD_DURATION_MS) {
        await this.distributeHoldReward(arena.currentHolder);
        arena.currentHolder = null;
        arena.holdStartTime = null;
        arena.cooldownUntil = new Date(Date.now() + COOLDOWN_DURATION_MS);
        arena.cooldownNotified = false;
        arena.challengeCounts = new Map();
        await arena.save();
      }
    }
  }

  async getStatus(characterId: mongoose.Types.ObjectId) {
    const arena = await this.initArena();
    await this.checkHoldReward();

    // Build response
    let holderInfo = null;
    if (arena.currentHolder) {
      const holderChar = await Character.findById(arena.currentHolder).select('name realm realmLevel avatar');
      if (holderChar) {
        const holdElapsed = arena.holdStartTime ? Date.now() - arena.holdStartTime.getTime() : 0;
        holderInfo = {
          id: holderChar._id.toString(),
          name: holderChar.name,
          realm: holderChar.realm,
          realmLevel: holderChar.realmLevel,
          avatar: (holderChar as any).avatar || null,
          holdElapsed,
          holdRemaining: Math.max(0, HOLD_DURATION_MS - holdElapsed),
        };
      }
    }

    // Get player's arena points
    const char = await Character.findById(characterId).select('arenaPoints');
    const myPoints = char?.arenaPoints || 0;
    const isHolder = arena.currentHolder?.toString() === characterId.toString();

    // Cooldown status
    let cooldownRemaining = 0;
    if (arena.cooldownUntil) {
      cooldownRemaining = Math.max(0, arena.cooldownUntil.getTime() - Date.now());
      if (cooldownRemaining <= 0) {
        arena.cooldownUntil = null;
        // 冷却结束，通知全服玩家可占领
        if (!arena.cooldownNotified) {
          arena.cooldownNotified = true;
          try {
            const io = getIO();
            io.emit('chat:message', {
              channel: 'world',
              from: '系统',
              content: '道奕擂台已平息，各位道友速去占领！',
              time: new Date().toISOString(),
              segments: [
                { text: '道奕擂台已平息，各位道友速去占领！', color: '#d4a574' },
              ],
            });
          } catch { /* ignore */ }
        }
        await arena.save();
      }
    }

    // Return challenge log (last 20, newest first)
    const challengeLog = (arena.challengeLog || [])
      .slice(-20)
      .reverse()
      .map(entry => ({
        challengerName: entry.challengerName,
        holderName: entry.holderName,
        result: entry.result,
        timestamp: entry.timestamp,
      }));

    return {
      isOccupied: !!arena.currentHolder,
      isCooldown: cooldownRemaining > 0,
      cooldownRemaining,
      holder: holderInfo,
      isHolder,
      myPoints,
      shop: SHOP_ITEMS,
      challengeLog,
      battleInProgress: arena.battleInProgress,
    };
  }

  private async distributeHoldReward(holderId: mongoose.Types.ObjectId) {
    // Successfully holding 30 minutes counts as an arena win
    const holderChar = await Character.findByIdAndUpdate(holderId, { $inc: { daoYiOccupyCount: 1 } }, { new: true }).select('name');
    const holderName = holderChar?.name || '未知修士';

    const idx = Math.floor(Math.random() * HOLD_REWARDS.length);
    const reward = HOLD_REWARDS[idx];

    // World broadcast
    try {
      const io = getIO();
      io.emit('chat:message', {
        channel: 'world',
        from: '系统',
        content: `恭喜 ${holderName} 在道奕擂台坚守30分钟，获得${reward.name}×${reward.quantity}！`,
        time: new Date().toISOString(),
        segments: [
          { text: '恭喜 ' },
          { text: holderName, color: '金色' },
          { text: ` 在道奕擂台坚守30分钟，获得${reward.name}×${reward.quantity}！` },
        ],
      });
    } catch { /* ignore */ }

    if (reward.isPoints) {
      // Arena points — add directly to character
      await Character.findByIdAndUpdate(holderId, { $inc: { arenaPoints: reward.quantity } });
      await mailService.sendMail(
        holderId,
        '道奕擂台——坚守奖励',
        `道友在道奕擂台坚守30分钟，天道感其毅力，赐予${reward.name}×${reward.quantity}！`,
        [],
      );
    } else {
      // Item reward — send via mail
      await mailService.sendMail(
        holderId,
        '道奕擂台——坚守奖励',
        `道友在道奕擂台坚守30分钟，天道感其毅力，赐予${reward.name}×${reward.quantity}！`,
        [{ type: 'item', name: reward.name, quantity: reward.quantity }],
      );
    }
  }

  async occupy(characterId: mongoose.Types.ObjectId) {
    const arena = await this.initArena();

    // Check cooldown
    if (arena.cooldownUntil && arena.cooldownUntil.getTime() > Date.now()) {
      throw new AppError(6108, '擂台休战中，请等待休战期结束');
    }

    // Check if already occupied
    if (arena.currentHolder) {
      throw new AppError(6101, '擂台已被占领');
    }

    // Check realm: 练气期即可
    const char = await Character.findById(characterId).select('realm');
    if (!char) throw new AppError(2004, '角色不存在');

    // No realm restriction since 练气期 is minimum, but just in case
    const REALMS = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '仙尊', '圣尊', '道尊'];
    if (REALMS.indexOf(char.realm) < 0) {
      throw new AppError(6105, '境界不足');
    }

    // Atomic occupy — only if currentHolder is null
    const result = await DaoYiArena.findOneAndUpdate(
      { currentHolder: null },
      {
        $set: {
          currentHolder: characterId,
          holdStartTime: new Date(),
          cooldownUntil: null,
        },
      },
      { new: true },
    );

    if (!result || result.currentHolder?.toString() !== characterId.toString()) {
      throw new AppError(6101, '擂台已被占领');
    }

    return { success: true };
  }

  async startBattle(characterId: mongoose.Types.ObjectId) {
    return withLock(`daoyi-battle:${characterId}`, async () => {
    const arena = await this.initArena();

    // Check arena is occupied
    if (!arena.currentHolder) {
      throw new AppError(6104, '擂台尚无人占领');
    }
    if (arena.currentHolder.toString() === characterId.toString()) {
      throw new AppError(6101, '不能挑战自己');
    }

    // Session challenge limit (max 5 per arena session)
    const charIdStr = characterId.toString();
    const currentCount = arena.challengeCounts?.get(charIdStr) || 0;
    if (currentCount >= 5) {
      throw new AppError(6109, '本场擂台赛挑战次数已达上限');
    }

    // Check concurrent battle
    if (arena.battleInProgress && arena.battleStartTime) {
      const battleElapsed = Date.now() - arena.battleStartTime.getTime();
      if (battleElapsed < BATTLE_TIMEOUT_MS) {
        throw new AppError(6106, '当前有玩家正在挑战，请稍后');
      }
      // Stale battle: auto-clear
      arena.battleInProgress = false;
      arena.battleStartTime = null;
    }

    // 原子扣减挑战书
    const deductResult = await Character.findOneAndUpdate(
      { _id: characterId, 'pillInventory.挑战书': { $gte: 1 } },
      { $inc: { 'pillInventory.挑战书': -1 } },
      { new: true },
    );
    if (!deductResult) throw new AppError(6103, '需要挑战书才能挑战');

    // 清理零值
    if (deductResult.pillInventory?.get('挑战书') === 0) {
      deductResult.pillInventory.delete('挑战书');
      deductResult.markModified('pillInventory');
      await deductResult.save();
    }

    // Increment session challenge count
    arena.challengeCounts!.set(charIdStr, currentCount + 1);
    arena.battleInProgress = true;
    arena.battleStartTime = new Date();
    arena.markModified('challengeCounts');
    await arena.save();

    // ---- Build challenger state ----
    const challengerChar = await Character.findById(characterId);
    if (!challengerChar) throw new AppError(2004, '角色不存在');
    const challengerAttrs = await attributeService.getEffectiveAttributes(characterId);
    const challengerPassiveEffects = await attributeService.getPassiveEffects(characterId);
    const challengerPlayerState = buildPlayerState(challengerAttrs, challengerChar, challengerPassiveEffects, true);
    challengerPlayerState.hp = challengerPlayerState.maxHp;

    // Pill buffs
    const challengerAttrsDoc = await Attribute.findOne({ characterId });
    if (challengerAttrsDoc?.pillBuff) {
      if (challengerAttrsDoc.pillBuff.hpRegen) {
        challengerPlayerState.regenPct = Math.max(challengerPlayerState.regenPct, challengerAttrsDoc.pillBuff.hpRegen);
      }
      if (challengerAttrsDoc.pillBuff.defenseBoost) {
        challengerPlayerState.dmgReduction = Math.max(challengerPlayerState.dmgReduction, challengerAttrsDoc.pillBuff.defenseBoost);
      }
    }
    if (challengerChar.shield > 0) {
      challengerPlayerState.shield = challengerChar.shield;
    }

    // 涅槃丹 revive
    const now = new Date();
    const activeBuffs = (challengerChar.pillBuffs || []).filter((b: any) => b.expiresAt > now);
    for (const buff of activeBuffs) {
      if (buff.effect?.reviveFullPct) {
        challengerPlayerState.autoRescueFullPct = Math.max(challengerPlayerState.autoRescueFullPct, buff.effect.reviveFullPct);
      }
    }

    // Challenger active skills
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

    // ---- Build defender state (holder) ----
    const defenderChar = await Character.findById(arena.currentHolder);
    if (!defenderChar) throw new AppError(2004, '防守方角色不存在');

    const defenderAttrs = await attributeService.getEffectiveAttributes(arena.currentHolder);

    // Defender skills (from equipped skills)
    const defenderSkillIds = defenderChar.equippedSkills || [];
    const defenderSkillsData = await Skill.find({ _id: { $in: defenderSkillIds } });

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

    // Build defender as player state then convert to monster
    const defenderPlayerState = buildPlayerState(defenderAttrs, defenderChar, defenderPassiveEffects, true);
    defenderPlayerState.hp = defenderPlayerState.maxHp;

    const defenderAttrsDoc = await Attribute.findOne({ characterId: arena.currentHolder });
    if (defenderAttrsDoc?.pillBuff) {
      if (defenderAttrsDoc.pillBuff.hpRegen) {
        defenderPlayerState.regenPct = Math.max(defenderPlayerState.regenPct, defenderAttrsDoc.pillBuff.hpRegen);
      }
      if (defenderAttrsDoc.pillBuff.defenseBoost) {
        defenderPlayerState.dmgReduction = Math.max(defenderPlayerState.dmgReduction, defenderAttrsDoc.pillBuff.defenseBoost);
      }
    }

    const defenderMonster = this.buildDefenderMonsterState(
      defenderPlayerState, defenderActiveSkillStates, defenderPassiveEffects, defenderChar.name,
    );

    return {
      player: challengerPlayerState,
      monsters: [defenderMonster],
      skills: challengerSkills,
      passiveSkills: challengerPassiveSkillNames,
      defenderName: defenderChar.name,
    };
    });
  }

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
        remainingCooldown: idx,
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

  async finishBattle(characterId: mongoose.Types.ObjectId, victory: boolean) {
    const arena = await this.initArena();
    const challengerChar = await Character.findById(characterId);
    if (!challengerChar) throw new AppError(2004, '角色不存在');

    const REALMS = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '仙尊', '圣尊', '道尊'];
    const realmLevel = Math.max(1, REALMS.indexOf(challengerChar.realm) + 1);

    // Calculate rewards
    const winnerExp = realmLevel * 100;
    const loserExp = realmLevel * 50;
    const winnerStones = 100;
    const loserStones = 50;

    // Get holder name for the record (champion being challenged)
    const holderChar = arena.currentHolder ? await Character.findById(arena.currentHolder).select('name') : null;
    const holderName = holderChar?.name || '未知';

    // Record challenge log
    const logEntry: IChallengeLogEntry = {
      challengerName: challengerChar.name,
      challengerId: characterId,
      holderName,
      result: victory ? 'win' : 'lose',
      timestamp: new Date(),
    };
    arena.challengeLog = [...(arena.challengeLog || []), logEntry].slice(-20);
    arena.battleInProgress = false;
    arena.battleStartTime = null;
    await arena.save();

    if (victory) {
      // Winner = challenger, becomes new holder
      const oldHolderId = arena.currentHolder;

      // Restore HP for challenger
      const challengerAttrs = await attributeService.getEffectiveAttributes(characterId);
      challengerChar.currentHp = challengerAttrs.maxHp;
      challengerChar.shield = 0;

      // Award exp + stones + points
      challengerChar.exp += winnerExp;
      challengerChar.spiritStones += winnerStones;
      challengerChar.arenaPoints = (challengerChar.arenaPoints || 0) + 2;
      await challengerChar.save();

      // Old holder loses the arena, gets consolation rewards
      if (oldHolderId && oldHolderId.toString() !== characterId.toString()) {
        const oldHolderChar = await Character.findById(oldHolderId);
        if (oldHolderChar) {
          const oldHolderAttrs = await attributeService.getEffectiveAttributes(oldHolderId);
          oldHolderChar.currentHp = oldHolderAttrs.maxHp;
          oldHolderChar.shield = 0;
          oldHolderChar.exp += loserExp;
          oldHolderChar.spiritStones += loserStones;
          oldHolderChar.arenaPoints = (oldHolderChar.arenaPoints || 0) + 1;
          await oldHolderChar.save();

          // Notify old holder
          mailService.sendMail(
            oldHolderId,
            '道奕擂台——位置被夺',
            `道友 ${challengerChar.name} 击败了你，夺取了道奕擂台的控制权！作为安慰，获得${loserExp}修为、${loserStones}灵石。`,
          ).catch(() => {});
        }
      }

      // Increment successful occupation count for winner
      await Character.findByIdAndUpdate(characterId, { $inc: { daoYiOccupyCount: 1 } });

      // Update arena: new holder takes over, timer resets
      arena.currentHolder = characterId;
      arena.holdStartTime = new Date();
      await arena.save();

      return {
        victory: true,
        expGained: winnerExp,
        stonesGained: winnerStones,
        arenaPoints: 2,
        message: '挑战成功，你已登上道奕擂台！',
      };
    } else {
      // Defeat
      const holderChar = arena.currentHolder
        ? await Character.findById(arena.currentHolder)
        : null;

      // Restore HP for challenger
      const challengerAttrs = await attributeService.getEffectiveAttributes(characterId);
      challengerChar.currentHp = challengerAttrs.maxHp;
      challengerChar.shield = 0;

      // Award consolation exp + stones + points
      challengerChar.exp += loserExp;
      challengerChar.spiritStones += loserStones;
      challengerChar.arenaPoints = (challengerChar.arenaPoints || 0) + 1;
      await challengerChar.save();

      // Notify holder that they defended successfully
      if (holderChar) {
        const holderAttrs = await attributeService.getEffectiveAttributes(arena.currentHolder!);
        holderChar.currentHp = holderAttrs.maxHp;
        holderChar.shield = 0;
        holderChar.exp += winnerExp;
        holderChar.spiritStones += winnerStones;
        holderChar.arenaPoints = (holderChar.arenaPoints || 0) + 2;
        holderChar.daoYiOccupyCount = (holderChar.daoYiOccupyCount || 0) + 1;
        await holderChar.save();

        mailService.sendMail(
          arena.currentHolder!,
          '道奕擂台——防守成功',
          `道友 ${challengerChar.name} 挑战你的道奕擂台失败，你成功守住了擂台！获得${winnerExp}修为、${winnerStones}灵石。`,
        ).catch(() => {});
      }

      return {
        victory: false,
        expGained: loserExp,
        stonesGained: loserStones,
        arenaPoints: 1,
        message: '挑战失败，未能登上擂台！',
      };
    }
  }

  async exchange(characterId: mongoose.Types.ObjectId, itemName: string) {
    const shopItem = SHOP_ITEMS.find(i => i.name === itemName);
    if (!shopItem) throw new AppError(1005, '商品不存在');

    return withLock(`daoyi-shop:${characterId}`, async () => {
    // 原子扣减积分 + 增加物品
    const pillKey = `pillInventory.${itemName}`;
    const result = await Character.findOneAndUpdate(
      { _id: characterId, arenaPoints: { $gte: shopItem.price } },
      { $inc: { arenaPoints: -shopItem.price, [pillKey]: 1 } },
      { new: true },
    );
    if (!result) {
      const char = await Character.findById(characterId).select('arenaPoints');
      if (!char || (char.arenaPoints || 0) < shopItem.price) {
        throw new AppError(6107, `积分不足，需要${shopItem.price}积分`);
      }
      throw new AppError(2004, '角色不存在');
    }

    return { success: true, remainingPoints: result.arenaPoints };
    });
  }
}

export const daoYiService = new DaoYiService();
