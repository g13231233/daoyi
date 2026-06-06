import { Request, Response, NextFunction } from 'express';
import { towerService } from '../services/TowerService';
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
      // 楼层参数校验：正整数且≥1
      if (!Number.isInteger(floor) || floor < 1) {
        return res.status(400).json({ code: 1005, message: '无效的楼层参数', data: null });
      }
      const data = await towerService.startFloor(characterId, floor);
      res.json({ code: 0, message: '挑战开始', data });
    } catch (error) {
      next(error);
    }
  }

  async tick(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id.toString();
      const { skillIndex } = req.body;
      const result = towerService.processTickFromSession(characterId, skillIndex);
      if (!result) {
        return res.status(400).json({ code: 1005, message: '战斗状态已过期，请重新挑战', data: null });
      }
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async useSkill(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id.toString();
      const { skillIndex } = req.body;
      const result = towerService.useSkillFromSession(characterId, skillIndex);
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
      const { floor } = req.body;
      if (!Number.isInteger(floor) || floor < 1) {
        return res.status(400).json({ code: 1005, message: '无效的楼层参数', data: null });
      }
      // 不再信任客户端传来的 victory，由服务端根据存储的战斗状态判断
      const result = await towerService.finishFromServer(characterId, floor);
      res.json({ code: 0, message: result.victory ? '挑战成功' : '挑战失败', data: result });
    } catch (error) {
      next(error);
    }
  }
}

export const towerController = new TowerController();
