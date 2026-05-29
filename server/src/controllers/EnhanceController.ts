import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { enhanceService } from '../services';
import { requireCharacter } from '../utils';

export class EnhanceController {
  async enhance(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { equipmentId } = req.body;
      const result = await enhanceService.enhance(characterId, equipmentId);
      res.json({ code: 0, message: `强化成功，当前等级 +${result.enhanceLevel}`, data: result });
    } catch (error) {
      next(error);
    }
  }
}

export const enhanceController = new EnhanceController();
