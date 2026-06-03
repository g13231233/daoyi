import { Request, Response, NextFunction } from 'express';
import { daoYiService } from '../services';
import { requireCharacter } from '../utils';
import { AppError } from '../middleware';
import { processTick } from '../services/BattleShared';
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
      res.json({ code: 0, message: '挑战开始', data: result });
    } catch (error) {
      next(error);
    }
  }

  async tick(req: Request, res: Response, next: NextFunction) {
    try {
      const { player, monsters, skills, skillIndex } = req.body;
      if (!player || !monsters) {
        return res.status(400).json({ code: 1005, message: '缺少战斗状态', data: null });
      }
      const result = processTick(player, monsters, skills || [], skillIndex);
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async finishBattle(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { victory } = req.body;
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
