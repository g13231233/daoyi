import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { shopService } from '../services';
import { requireCharacter } from '../utils';

export class ShopController {
  async status(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await shopService.getStatus(characterId);
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async drawSkill(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const paid = req.body.paid === true;
      const result = await shopService.drawSkill(characterId, paid);
      res.json({ code: 0, message: '抽取成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async drawPill(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const paid = req.body.paid === true;
      const result = await shopService.drawPill(characterId, paid);
      res.json({ code: 0, message: '抽取成功', data: result });
    } catch (error) {
      next(error);
    }
  }
}

export const shopController = new ShopController();
