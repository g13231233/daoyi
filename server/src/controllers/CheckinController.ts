import { Request, Response, NextFunction } from 'express';
import { checkinService } from '../services';
import { requireCharacter } from '../utils/character';

export class CheckinController {
  async getStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await checkinService.getStatus(characterId);
      res.json({ code: 0, data: result });
    } catch (error) {
      next(error);
    }
  }

  async sign(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await checkinService.sign(characterId);
      res.json({ code: 0, message: '签到成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async makeup(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { day } = req.body;
      if (!day || typeof day !== 'number' || day < 1 || day > 30) {
        res.status(400).json({ code: 9602, message: '请输入有效的签到天数(1-30)', data: null });
        return;
      }
      const result = await checkinService.makeup(characterId, day);
      res.json({ code: 0, message: `补签成功，消耗${result.cost}灵石`, data: result });
    } catch (error) {
      next(error);
    }
  }
}

export const checkinController = new CheckinController();
