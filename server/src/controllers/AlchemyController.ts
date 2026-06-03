import { Request, Response, NextFunction } from 'express';
import { alchemyService } from '../services/AlchemyService';
import { requireCharacter } from '../utils';
import { AppError } from '../middleware';

export class AlchemyController {
  async info(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await alchemyService.getAlchemyInfo(characterId);
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async start(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { pillName } = req.body;
      if (!pillName || typeof pillName !== 'string') {
        throw new AppError(1006, '参数错误：请指定丹药名称');
      }
      const result = await alchemyService.startRefining(characterId, pillName);
      res.json({ code: 0, message: '开始炼丹', data: result });
    } catch (error) {
      next(error);
    }
  }

  async startSingle(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { slotIndex, pillName } = req.body;
      if (typeof slotIndex !== 'number' || !pillName || typeof pillName !== 'string') {
        throw new AppError(1006, '参数错误：请指定炉位和丹药名称');
      }
      const result = await alchemyService.startSingleRefining(characterId, slotIndex, pillName);
      res.json({ code: 0, message: '开始炼丹', data: result });
    } catch (error) {
      next(error);
    }
  }

  async collect(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { slotIndices } = req.body;
      const indices: number[] = Array.isArray(slotIndices) ? slotIndices : [];
      const result = await alchemyService.collectPills(characterId, indices);
      res.json({ code: 0, message: '收丹成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async buyFurnace(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await alchemyService.buyFurnace(characterId);
      res.json({ code: 0, message: '购买成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async recipes(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const alchemy = await alchemyService.getAlchemyInfo(characterId);
      res.json({ code: 0, message: '成功', data: { recipes: alchemy.availableRecipes } });
    } catch (error) {
      next(error);
    }
  }

  async releaseFire(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await alchemyService.releaseStrangeFire(characterId);
      res.json({ code: 0, message: '异火释放成功', data: result });
    } catch (error) {
      next(error);
    }
  }
}

export const alchemyController = new AlchemyController();
