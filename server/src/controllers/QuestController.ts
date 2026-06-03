import { Request, Response, NextFunction } from 'express';
import { questService } from '../services/QuestService';
import { requireCharacter } from '../utils/character';

class QuestController {
  /**
   * 获取任务列表（含主线、每日、每周）及进度
   */
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const result = await questService.getQuests(character._id.toString());
      res.json({ code: 0, message: '成功', data: result });
    } catch (err) {
      next(err);
    }
  }

  /**
   * 领取任务奖励
   */
  async claim(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const { questId } = req.body;
      if (!questId) {
        return res.status(400).json({ code: 1006, message: '缺少 questId', data: null });
      }
      const result = await questService.claimReward(character._id.toString(), questId);
      res.json({ code: 0, message: '领取成功', data: result });
    } catch (err: any) {
      const msg = err.message || '';
      if (msg.includes('不存在') || msg.includes('未解锁')) {
        return res.status(400).json({ code: 9701, message: msg, data: null });
      }
      if (msg.includes('已领取')) {
        return res.status(400).json({ code: 9704, message: msg, data: null });
      }
      if (msg.includes('未满足')) {
        return res.status(400).json({ code: 9705, message: msg, data: null });
      }
      if (msg.includes('角色不存在')) {
        return res.status(404).json({ code: 2004, message: msg, data: null });
      }
      next(err);
    }
  }

  /**
   * 上报任务进度（前端调用，如战斗结束、炼丹完成等）
   */
  async reportProgress(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const { type, count } = req.body;
      if (!type) {
        return res.status(400).json({ code: 1006, message: '缺少 type', data: null });
      }
      await questService.reportProgress(character._id.toString(), type, count || 1);
      res.json({ code: 0, message: '上报成功', data: null });
    } catch (err) {
      next(err);
    }
  }
}

export const questController = new QuestController();
