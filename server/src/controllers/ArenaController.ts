import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { arenaService } from '../services';
import { requireCharacter } from '../utils';
import { AppError } from '../middleware';
import { processTick } from '../services/BattleShared';

export class ArenaController {
  async ranking(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await arenaService.getRanking();
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async positionInfo(req: Request, res: Response, next: NextFunction) {
    try {
      res.json({ code: 0, message: '成功', data: null });
    } catch (error) {
      next(error);
    }
  }

  async occupy(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { rank } = req.body;
      if (typeof rank !== 'number') {
        throw new AppError(1005, '参数错误：请指定要占领的排名位置');
      }
      const result = await arenaService.occupyPosition(characterId, rank);
      res.json({ code: 0, message: '占领成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Start an arena challenge battle (returns initial battle state)
   */
  async startBattle(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { targetRank } = req.body;
      if (typeof targetRank !== 'number') {
        throw new AppError(1005, '参数错误：请指定挑战目标排名');
      }
      const result = await arenaService.startBattle(characterId, targetRank);
      res.json({ code: 0, message: '挑战开始', data: result });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Process a single battle tick
   */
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

  /**
   * Finish arena battle — apply results (victory/defeat)
   */
  async finishBattle(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { targetRank, victory } = req.body;
      if (typeof targetRank !== 'number') {
        throw new AppError(1005, '参数错误：请指定目标排名');
      }
      const result = await arenaService.finishBattle(characterId, targetRank, victory);
      res.json({ code: 0, message: victory ? '挑战成功' : '挑战失败', data: result });
    } catch (error) {
      next(error);
    }
  }

  async setDefenseScheme(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { schemeIndex } = req.body;
      const result = await arenaService.setDefenseScheme(characterId, schemeIndex);
      res.json({ code: 0, message: '防守方案已更新', data: result });
    } catch (error) {
      next(error);
    }
  }
}

export const arenaController = new ArenaController();
