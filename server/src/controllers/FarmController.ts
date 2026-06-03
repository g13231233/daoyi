import { Request, Response, NextFunction } from 'express';
import { farmService } from '../services/FarmService';
import { requireCharacter } from '../utils';
import { AppError } from '../middleware';

export class FarmController {
  async info(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await farmService.getFarmInfo(characterId);
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async plant(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      // Accept both { plotIndex, herbId } and { plantings: [...] }
      let { plantings, plotIndex, herbId } = req.body;
      if (!plantings && typeof plotIndex === 'number' && herbId) {
        plantings = [{ plotIndex, herbId }];
      }
      if (!plantings || !Array.isArray(plantings) || plantings.length === 0) {
        throw new AppError(1006, '参数错误：请指定种植位置和草药');
      }
      const result = await farmService.plantHerbs(characterId, plantings);
      res.json({ code: 0, message: '种植成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async harvest(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { plotIndices } = req.body;
      const indices: number[] = Array.isArray(plotIndices) ? plotIndices : [];
      const result = await farmService.harvestHerbs(characterId, indices);
      res.json({ code: 0, message: '收获成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async expand(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await farmService.expandLand(characterId);
      res.json({ code: 0, message: '扩地成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async irrigate(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await farmService.irrigate(characterId);
      res.json({ code: 0, message: '浇灌成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async herbs(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const farm = await farmService.getFarmInfo(characterId);
      res.json({ code: 0, message: '成功', data: { herbs: farm.availableHerbs } });
    } catch (error) {
      next(error);
    }
  }
}

export const farmController = new FarmController();
