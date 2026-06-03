import { Request, Response } from 'express';
import { Character, Skill } from '../models';
import { ACTIVE_SKILLS, REALMS } from '../types/game';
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

      // 计算全服平均境界，动态生成对应阶级的首领
      const allChars = await Character.find({}).select('realm');
      const totalPlayers = allChars.length;
      const avgRealmIndex = totalPlayers > 0
        ? Math.round(allChars.reduce((sum, c) => {
            const idx = REALMS.indexOf(c.realm as (typeof REALMS)[number]);
            return sum + (idx >= 0 ? idx : 0);
          }, 0) / totalPlayers)
        : Math.max(0, REALMS.indexOf(character.realm as (typeof REALMS)[number]));

      const boss = heavenBossService.getOrCreateBoss(avgRealmIndex, totalPlayers);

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

      let boss = heavenBossService.getCurrentBoss();
      if (!boss) {
        // 首领不存在（如服务器重启后首次），自动计算境界生成
        const allChars = await Character.find({}).select('realm');
        const totalPlayers = allChars.length;
        const avgRealmIndex = totalPlayers > 0
          ? Math.round(allChars.reduce((sum, c) => {
              const idx = REALMS.indexOf(c.realm as (typeof REALMS)[number]);
              return sum + (idx >= 0 ? idx : 0);
            }, 0) / totalPlayers)
          : Math.max(0, REALMS.indexOf(character.realm as (typeof REALMS)[number]));
        boss = heavenBossService.getOrCreateBoss(avgRealmIndex, totalPlayers);
      }
      if (boss.defeated) {
        return res.json({ code: 1, message: '首领已被讨伐，等待刷新', data: null });
      }

      // 首次免费，死亡后再次讨伐消耗1本挑战书
      if (heavenBossService.hasPlayerAttempted(characterIdStr)) {
        if (!character.pillInventory) {
          character.pillInventory = new Map();
        }
        const pillInv = character.pillInventory;
        const qty = pillInv.get('挑战书') || 0;
        if (qty < 1) {
          return res.json({ code: 1, message: '挑战书数量不足', data: null });
        }
        if (qty <= 1) {
          pillInv.delete('挑战书');
        } else {
          pillInv.set('挑战书', qty - 1);
        }
        character.markModified('pillInventory');
        await character.save();
      }
      heavenBossService.markPlayerAttempted(characterIdStr);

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

      const result = heavenBossService.processBattleTick(characterIdStr, character.name, character.nameEffect || '', skillIndex);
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
      const claimed = await heavenBossService.claimPendingRewards(characterIdStr, character);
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

    // Reload character to get pillInventory
    const freshChar = await Character.findById(character._id);
    if (!freshChar) return items;
    if (!freshChar.pillInventory) freshChar.pillInventory = new Map();

    // Drop pool: guaranteed to drop 2-4 random items
    const dropPool = ['功法残卷', '天机密令', '仙界令牌', '挑战书'];
    const dropCount = 2 + Math.floor(Math.random() * 3); // 2-4

    for (let i = 0; i < dropCount; i++) {
      const name = dropPool[Math.floor(Math.random() * dropPool.length)];
      const qty = 1 + Math.floor(Math.random() * 3); // 1-3 each
      const current = freshChar.pillInventory.get(name) || 0;
      freshChar.pillInventory.set(name, current + qty);
      items.push({ type: 'item', name, quantity: qty });
    }

    await freshChar.save();
    return items;
  }
}

export const heavenBossController = new HeavenBossController();
