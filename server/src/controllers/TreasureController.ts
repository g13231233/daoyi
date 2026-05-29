import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { treasureService } from '../services';
import { requireCharacter } from '../utils';

export class TreasureController {
  async current(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const item = await treasureService.getCurrentItem(character._id);
      res.json({ code: 0, message: '成功', data: item });
    } catch (error) {
      next(error);
    }
  }

  async pool(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = treasureService.getPool();
      res.json({ code: 0, message: '成功', data });
    } catch (error) {
      next(error);
    }
  }

  async join(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await treasureService.joinTreasure(characterId);
      res.json({ code: 0, message: '参与成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async records(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await treasureService.getRecords();
      res.json({ code: 0, message: '成功', data });
    } catch (error) {
      next(error);
    }
  }
}

export const treasureController = new TreasureController();
