import { Request, Response, NextFunction } from 'express';
import { skillTreeService } from '../services/SkillTreeService';
import { SkillTreeBranch } from '../types/game';
import { requireCharacter } from '../utils/character';

export class SkillTreeController {
  async getInfo(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const data = await skillTreeService.getInfo(character._id);
      res.json({ code: 0, message: '成功', data });
    } catch (err) {
      next(err);
    }
  }

  async allocate(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const { branch } = req.body as { branch: SkillTreeBranch };
      const data = await skillTreeService.allocate(character._id, branch);
      res.json({ code: 0, message: '加点成功', data });
    } catch (err) {
      next(err);
    }
  }

  async reset(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const data = await skillTreeService.reset(character._id);
      res.json({ code: 0, message: '重置成功', data });
    } catch (err) {
      next(err);
    }
  }
}

export const skillTreeController = new SkillTreeController();
