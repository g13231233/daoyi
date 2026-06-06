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
   * 安全限制：只允许客户端上报有限的轻量进度类型（挂机类），
   * 战斗/炼丹等核心进度必须由服务端业务逻辑触发。
   */
  async reportProgress(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const { type, count } = req.body;
      if (!type) {
        return res.status(400).json({ code: 1006, message: '缺少 type', data: null });
      }
      // 白名单：只允许客户端上报挂机类进度，战斗/炼丹等由服务端触发
      const ALLOWED_TYPES = ['daily_cultivate'];
      if (!ALLOWED_TYPES.includes(type)) {
        return res.status(400).json({ code: 9705, message: '该任务进度由系统自动追踪，无需手动上报', data: null });
      }
      if (!Number.isInteger(count) || count < 1 || count > 1440) {
        return res.status(400).json({ code: 1005, message: '无效的上报数值', data: null });
      }
      await questService.reportProgress(character._id.toString(), type, count);
      res.json({ code: 0, message: '上报成功', data: null });
    } catch (err) {
      next(err);
    }
  }
}

export const questController = new QuestController();
