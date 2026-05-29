import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { bagService } from '../services';
import { Character } from '../models';
import { requireCharacter } from '../utils';

export class BagController {
  async getBag(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const characterId = character._id;
      const result = await bagService.getBag(characterId, character);

      // Get pill inventory
      const pillInventory: Record<string, number> = {};
      if (character?.pillInventory) {
        for (const [key, val] of character.pillInventory) {
          if (val > 0) pillInventory[key] = val;
        }
      }

      res.json({
        code: 0, message: '成功', data: {
          ...result,
          pillInventory,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async expand(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await bagService.expandBag(characterId);
      res.json({ code: 0, message: '扩容成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async useItem(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const characterId = character._id;
      const { itemType, itemId, quantity } = req.body;

      const result = await bagService.useItem(characterId, itemType, itemId, quantity);

      res.json({ code: 0, message: '使用成功', data: result });
    } catch (error: any) {
      res.json({ code: error.code || 9999, message: error.message || '使用失败', data: null });
    }
  }

  async getBuffs(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const buffs = await bagService.getActiveBuffs(characterId);
      res.json({ code: 0, message: '成功', data: buffs });
    } catch (error) {
      next(error);
    }
  }

  async decomposePill(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { pillName } = req.body;
      const result = await bagService.decomposePill(characterId, pillName);
      res.json({
        code: 0,
        message: result.success ? `分解成功，获得 ${result.obtainedTokens} 枚天机密令` : '分解失败',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const bagController = new BagController();
