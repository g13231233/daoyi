import { Request, Response, NextFunction } from 'express';
import { towerService } from '../services/TowerService';
import { processTick, useSkill } from '../services/BattleShared';
import { requireCharacter } from '../utils';

export class TowerController {
  async progress(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const progress = await towerService.getProgress(characterId);
      res.json({ code: 0, message: '成功', data: progress });
    } catch (error) {
      next(error);
    }
  }

  async floorInfo(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const floor = parseInt(req.params.floor);
      const info = await towerService.getFloorInfo(characterId, floor);
      res.json({ code: 0, message: '成功', data: info });
    } catch (error) {
      next(error);
    }
  }

  async start(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { floor } = req.body;
      const data = await towerService.startFloor(characterId, floor);
      res.json({ code: 0, message: '挑战开始', data });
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

  async useSkill(req: Request, res: Response, next: NextFunction) {
    try {
      const { skillIndex, player, monsters, skills } = req.body;
      const result = useSkill(skillIndex, player, monsters, skills);
      if (!result) {
        return res.json({ code: 4005, message: '技能冷却中或无效', data: null });
      }
      res.json({ code: 0, message: '技能释放', data: result });
    } catch (error) {
      next(error);
    }
  }

  async finish(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { floor, victory } = req.body;
      const result = await towerService.finishFloor(characterId, floor, victory);
      res.json({ code: 0, message: victory ? '挑战成功' : '挑战失败', data: result });
    } catch (error) {
      next(error);
    }
  }
}

export const towerController = new TowerController();
