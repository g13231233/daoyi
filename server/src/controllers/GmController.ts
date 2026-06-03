import { Request, Response, NextFunction } from 'express';
import { gmService } from '../services/GmService';
import { requireCharacter } from '../utils/character';

export class GmController {
  // ════════════════════════════════════════
  // 玩家管理
  // ════════════════════════════════════════
  async searchPlayer(req: Request, res: Response, next: NextFunction) {
    try {
      const { q } = req.query;
      if (!q || typeof q !== 'string') {
        res.status(400).json({ code: 1005, message: '请输入搜索关键词', data: null });
        return;
      }
      const result = await gmService.searchPlayer(q.trim());
      res.json({ code: 0, data: result });
    } catch (error) { next(error); }
  }

  async getPlayerDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await gmService.getPlayerDetail(req.params.characterId);
      res.json({ code: 0, data: result });
    } catch (error) { next(error); }
  }

  async banPlayer(req: Request, res: Response, next: NextFunction) {
    try {
      const { characterId, reason } = req.body;
      if (!characterId) {
        res.status(400).json({ code: 1005, message: '请指定角色', data: null });
        return;
      }
      const result = await gmService.banPlayer(req.user!.userId, characterId, reason || '');
      res.json({ code: 0, message: '封禁成功', data: result });
    } catch (error) { next(error); }
  }

  async resetPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const { characterId, newPassword } = req.body;
      if (!characterId) {
        res.status(400).json({ code: 1005, message: '请指定角色', data: null });
        return;
      }
      if (!newPassword || newPassword.length < 6 || newPassword.length > 20) {
        res.status(400).json({ code: 1005, message: '新密码需要6-20位', data: null });
        return;
      }
      const result = await gmService.resetPassword(req.user!.userId, characterId, newPassword);
      res.json({ code: 0, message: '密码重置成功', data: result });
    } catch (error) { next(error); }
  }

  async unbanPlayer(req: Request, res: Response, next: NextFunction) {
    try {
      const { characterId } = req.body;
      if (!characterId) {
        res.status(400).json({ code: 1005, message: '请指定角色', data: null });
        return;
      }
      const result = await gmService.unbanPlayer(req.user!.userId, characterId);
      res.json({ code: 0, message: '解封成功', data: result });
    } catch (error) { next(error); }
  }

  // ════════════════════════════════════════
  // 物品发送
  // ════════════════════════════════════════
  async sendItems(req: Request, res: Response, next: NextFunction) {
    try {
      const { characterId, items, note } = req.body;
      if (!characterId) {
        res.status(400).json({ code: 1005, message: '请指定角色', data: null });
        return;
      }
      if (!items || !Array.isArray(items) || items.length === 0) {
        res.status(400).json({ code: 1005, message: '请添加至少一个物品', data: null });
        return;
      }
      const result = await gmService.sendItems(
        req.user!.userId,
        req.user!.username,
        characterId,
        items,
        note,
      );
      res.json({ code: 0, message: '发放成功', data: result });
    } catch (error) { next(error); }
  }

  // ════════════════════════════════════════
  // 可发放物品列表
  // ════════════════════════════════════════
  async getDeliverableItems(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await gmService.getDeliverableItems();
      res.json({ code: 0, data: result });
    } catch (error) { next(error); }
  }

  // ════════════════════════════════════════
  // 物品定价
  // ════════════════════════════════════════
  async getAllPrices(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await gmService.getAllPrices();
      res.json({ code: 0, data: result });
    } catch (error) { next(error); }
  }

  async setItemPrice(req: Request, res: Response, next: NextFunction) {
    try {
      const { itemType, itemName, price, quality, currency } = req.body;
      if (!itemType || !itemName || price === undefined) {
        res.status(400).json({ code: 1005, message: '参数不完整', data: null });
        return;
      }
      const result = await gmService.setItemPrice(
        req.user!.userId,
        itemType,
        itemName,
        price,
        quality,
        currency || 'cny',
      );
      res.json({ code: 0, message: '价格设置成功', data: result });
    } catch (error) { next(error); }
  }

  // ════════════════════════════════════════
  // 订单与统计
  // ════════════════════════════════════════
  async listOrders(req: Request, res: Response, next: NextFunction) {
    try {
      const page = Math.max(1, parseInt(req.query.page as string) || 1);
      const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize as string) || 50));
      const filter = {
        characterName: req.query.characterName as string,
        dateFrom: req.query.dateFrom as string,
        dateTo: req.query.dateTo as string,
      };
      const result = await gmService.listOrders(page, pageSize, filter);
      res.json({ code: 0, data: result });
    } catch (error) { next(error); }
  }

  async getSalesStats(req: Request, res: Response, next: NextFunction) {
    try {
      const { dateFrom, dateTo } = req.query;
      const result = await gmService.getSalesStats(dateFrom as string, dateTo as string);
      res.json({ code: 0, data: result });
    } catch (error) { next(error); }
  }
}

export const gmController = new GmController();
