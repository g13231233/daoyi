import { Request, Response, NextFunction } from 'express';
import { daoYiService } from '../services';
import { requireCharacter } from '../utils';
import { AppError } from '../middleware';
import { battleSessionManager } from '../services/BattleSessionManager';
import { getIO } from '../socket';

export class DaoYiController {
  async status(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await daoYiService.getStatus(characterId);
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async occupy(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await daoYiService.occupy(characterId);
      getIO().emit('daoyi:update', {});
      res.json({ code: 0, message: '占领成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async startBattle(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await daoYiService.startBattle(characterId);
      // 存储服务端战斗会话
      battleSessionManager.set(characterId.toString(), {
        player: result.player,
        monsters: result.monsters,
        skills: result.skills,
        startedAt: Date.now(),
      });
      res.json({ code: 0, message: '挑战开始', data: result });
    } catch (error) {
      next(error);
    }
  }

  async tick(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id.toString();
      const { skillIndex } = req.body;
      const result = battleSessionManager.processTick(characterId, skillIndex);
      if (!result) {
        return res.status(400).json({ code: 1005, message: '战斗状态已过期，请重新挑战', data: null });
      }
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async finishBattle(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const cid = characterId.toString();
      const session = battleSessionManager.get(cid);
      if (!session) {
        throw new AppError(1005, '战斗状态已过期，请重新挑战');
      }
      const allMonstersDead = session.monsters.every(m => m.hp <= 0);
      const victory = allMonstersDead;
      battleSessionManager.delete(cid);

      const result = await daoYiService.finishBattle(characterId, victory);
      getIO().emit('daoyi:update', {});
      res.json({ code: 0, message: victory ? '挑战成功' : '挑战失败', data: result });
    } catch (error) {
      next(error);
    }
  }

  async exchange(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { itemName } = req.body;
      if (!itemName) {
        throw new AppError(1005, '参数错误：请指定要兑换的商品');
      }
      const result = await daoYiService.exchange(characterId, itemName);
      res.json({ code: 0, message: '兑换成功', data: result });
    } catch (error) {
      next(error);
    }
  }
}

export const daoYiController = new DaoYiController();
