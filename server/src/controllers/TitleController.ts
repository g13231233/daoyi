import { Request, Response, NextFunction } from 'express';
import { titleService } from '../services/TitleService';
import { Character } from '../models';

export class TitleController {
  /**
   * GET /api/title/list — 全部称号配置（含已拥有/未拥有状态）
   */
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await Character.findOne({ userId: req.user!.userId });
      if (!character) {
        res.json({ code: 2004, message: '角色不存在', data: null });
        return;
      }
      const data = await titleService.getAllTitleStatus(character._id);
      res.json({ code: 0, message: 'ok', data });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/title/owned — 玩家已拥有称号列表
   */
  async owned(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await Character.findOne({ userId: req.user!.userId });
      if (!character) {
        res.json({ code: 2004, message: '角色不存在', data: null });
        return;
      }
      const data = await titleService.getOwnedTitles(character._id);
      res.json({ code: 0, message: 'ok', data });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/title/activate — 激活称号
   */
  async activate(req: Request, res: Response, next: NextFunction) {
    try {
      const { titleId } = req.body;
      if (!titleId) {
        res.json({ code: 4001, message: '缺少称号ID', data: null });
        return;
      }

      const character = await Character.findOne({ userId: req.user!.userId });
      if (!character) {
        res.json({ code: 2004, message: '角色不存在', data: null });
        return;
      }

      const data = await titleService.activateTitle(character._id, titleId);
      res.json({ code: 0, message: '称号已激活', data });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/title/deactivate — 解除激活称号
   */
  async deactivate(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await Character.findOne({ userId: req.user!.userId });
      if (!character) {
        res.json({ code: 2004, message: '角色不存在', data: null });
        return;
      }

      await titleService.deactivateTitle(character._id);
      res.json({ code: 0, message: '称号已解除', data: null });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/title/unviewed-count — 未查看称号数量
   */
  async getUnviewedCount(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await Character.findOne({ userId: req.user!.userId });
      if (!character) {
        res.json({ code: 2004, message: '角色不存在', data: null });
        return;
      }
      const count = await titleService.getUnviewedCount(character._id);
      res.json({ code: 0, message: 'ok', data: { count } });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/title/mark-viewed — 将所有未查看称号标记为已查看
   */
  async markViewed(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await Character.findOne({ userId: req.user!.userId });
      if (!character) {
        res.json({ code: 2004, message: '角色不存在', data: null });
        return;
      }
      await titleService.markAllViewed(character._id);
      res.json({ code: 0, message: '已全部标记为已查看', data: null });
    } catch (error) {
      next(error);
    }
  }
}

export const titleController = new TitleController();
