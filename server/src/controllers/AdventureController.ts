import { Request, Response, NextFunction } from 'express';
import { adventureService } from '../services/AdventureService';

export class AdventureController {
  async start(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.userId;
      const result = await adventureService.startAdventure(userId);
      res.json({ code: 0, message: '开始历练', data: result });
    } catch (error) {
      next(error);
    }
  }

  async end(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.userId;
      const result = await adventureService.endAdventure(userId);
      res.json({ code: 0, message: '历练结束', data: result });
    } catch (error) {
      next(error);
    }
  }

  async status(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.userId;
      const result = await adventureService.getStatus(userId);
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }
}

export const adventureController = new AdventureController();
