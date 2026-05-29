import { Request, Response } from 'express';
import { Character, Skill } from '../models';
import { ACTIVE_SKILLS } from '../types/game';
import * as heavenBossService from '../services/HeavenBossService';
import { attributeService } from '../services';
import { requireCharacter } from '../utils';

export class HeavenBossController {
  /**
   * GET /game/heaven-boss/ranking
   */
  async ranking(req: Request, res: Response) {
    try {
      const data = heavenBossService.getRankings();
      return res.json({ code: 0, message: '成功', data });
    } catch (e: any) {
      return res.json({ code: 2, message: e.message || '服务器错误', data: null });
    }
  }

  /**
   * GET /game/heaven-boss/battle-record
   */
  async battleRecord(req: Request, res: Response) {
    try {
      const data = heavenBossService.getLastBattleRecord();
      return res.json({ code: 0, message: '成功', data });
    } catch (e: any) {
      return res.json({ code: 2, message: e.message || '服务器错误', data: null });
    }
  }

  /**
   * GET /game/heaven-boss/current
   */
  async current(req: Request, res: Response) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const boss = heavenBossService.getOrCreateBoss(character.realm);

      return res.json({
        code: 0,
        data: {
          id: boss.id,
          name: boss.name,
          tier: boss.tier,
          minRealm: boss.minRealm,
          hp: boss.hp,
          maxHp: boss.maxHp,
          attack: boss.attack,
          skill: boss.skill,
          defense: boss.defense,
          speed: boss.speed,
          critRate: boss.critRate,
          critDmg: boss.critDmg,
          dodge: boss.dodge,
          passives: boss.passives,
          activeSkills: boss.activeSkills,
          expReward: boss.expReward,
          stoneReward: boss.stoneReward,
          spawnTime: boss.spawnTime,
          defeated: boss.defeated,
          defeatedAt: boss.defeatedAt,
          killedByName: boss.killedByName,
          participantCount: heavenBossService.getParticipantCount(),
          progress: heavenBossService.getBossProgress(),
        },
      });
    } catch (e: any) {
      return res.json({ code: 2, message: e.message || '服务器错误', data: null });
    }
  }

  /**
   * POST /game/heaven-boss/battle/start
   */
  async startBattle(req: Request, res: Response) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const characterIdStr = character._id.toString();

      const boss = heavenBossService.getCurrentBoss();
      if (!boss) {
        return res.json({ code: 1, message: '首领尚未降临', data: null });
      }
      if (boss.defeated) {
        return res.json({ code: 1, message: '首领已被讨伐，等待刷新', data: null });
      }

      const attrs = await attributeService.getEffectiveAttributes(character._id);
      const passiveEffects = await attributeService.getPassiveEffects(character._id);

      const activeSkills: Array<{ name: string; rarity: string }> = [];
      if (character.equippedSkills?.length) {
        const skills = await Skill.find({ _id: { $in: character.equippedSkills } });
        for (const sk of skills) {
          if (ACTIVE_SKILLS[sk.skillName as keyof typeof ACTIVE_SKILLS]) {
            activeSkills.push({ name: sk.skillName, rarity: sk.rarity });
          }
        }
      }

      const result = heavenBossService.startBattle(
        characterIdStr, character, attrs, passiveEffects, activeSkills, boss,
      );

      return res.json({ code: 0, data: result });
    } catch (e: any) {
      return res.json({ code: 2, message: e.message || '服务器错误', data: null });
    }
  }

  /**
   * POST /game/heaven-boss/battle/tick
   */
  async tick(req: Request, res: Response) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const characterIdStr = character._id.toString();
      const { skillIndex } = req.body;

      const result = heavenBossService.processBattleTick(characterIdStr, character.name, skillIndex);
      if (!result) {
        return res.json({ code: 1, message: '战斗状态已失效，请重新开始', data: null });
      }

      return res.json({ code: 0, data: result });
    } catch (e: any) {
      return res.json({ code: 2, message: e.message || '服务器错误', data: null });
    }
  }

  /**
   * POST /game/heaven-boss/battle/finish
   */
  async finishBattle(req: Request, res: Response) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const characterIdStr = character._id.toString();
      const { victory } = req.body;

      const boss = heavenBossService.getCurrentBoss();

      // Try to claim pending rewards (based on damage ranking)
      const claimed = heavenBossService.claimPendingRewards(characterIdStr, character);
      if (claimed) {
        await character.save();
        heavenBossService.clearBattleSession(characterIdStr);

        // If this is the killer, also mark last hit
        const isKiller = boss?.killedBy === characterIdStr;
        return res.json({
          code: 0,
          data: {
            victory: true,
            lastHit: isKiller,
            rewards: {
              exp: claimed.exp,
              spiritStones: claimed.spiritStones,
              items: claimed.items,
              rank: claimed.rank,
            },
          },
        });
      }

      // No pending rewards — check if boss was killed by someone else
      heavenBossService.clearBattleSession(characterIdStr);
      const stolen = boss?.defeated && boss.killedBy !== characterIdStr;
      return res.json({
        code: 0,
        data: { victory: false, killStolen: !!stolen, rewards: null },
      });
    } catch (e: any) {
      return res.json({ code: 2, message: e.message || '服务器错误', data: null });
    }
  }

  private async generateBossDrops(character: any): Promise<any[]> {
    const items: any[] = [];

    // Reload character to get materialInventory
    const freshChar = await Character.findById(character._id);
    if (!freshChar) return items;
    if (!freshChar.materialInventory) freshChar.materialInventory = new Map();

    // Drop pool: guaranteed to drop 2-4 random materials
    const dropPool = ['功法残卷', '天机密令', '仙界令牌', '挑战书'];
    const dropCount = 2 + Math.floor(Math.random() * 3); // 2-4

    for (let i = 0; i < dropCount; i++) {
      const name = dropPool[Math.floor(Math.random() * dropPool.length)];
      const qty = 1 + Math.floor(Math.random() * 3); // 1-3 each
      const current = freshChar.materialInventory.get(name) || 0;
      freshChar.materialInventory.set(name, current + qty);
      items.push({ type: 'material', name, quantity: qty });
    }

    await freshChar.save();
    return items;
  }
}

export const heavenBossController = new HeavenBossController();
