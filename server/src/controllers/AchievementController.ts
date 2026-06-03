import { Request, Response, NextFunction } from 'express';
import { achievementService } from '../services/AchievementService';
import { requireCharacter } from '../utils/character';

class AchievementController {
  /**
   * 获取成就列表及进度
   */
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const result = await achievementService.getAchievements(character._id.toString());
      res.json({ code: 0, message: '成功', data: result });
    } catch (err) {
      next(err);
    }
  }

  /**
   * 领取成就奖励
   */
  async claim(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const { achievementId } = req.body;
      if (!achievementId) {
        return res.status(400).json({ code: 1006, message: '缺少 achievementId', data: null });
      }
      const result = await achievementService.claimReward(character._id.toString(), achievementId);
      res.json({ code: 0, message: '领取成功', data: result });
    } catch (err: any) {
      if (err.message === '成就不存在' || err.message === '成就未完成' || err.message === '已领取过奖励') {
        return res.status(400).json({ code: 1006, message: err.message, data: null });
      }
      if (err.message === '成就配置不存在' || err.message === '角色不存在') {
        return res.status(404).json({ code: 2004, message: err.message, data: null });
      }
      next(err);
    }
  }
}

export const achievementController = new AchievementController();
