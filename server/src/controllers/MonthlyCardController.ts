import { Request, Response, NextFunction } from 'express';
import { monthlyCardService } from '../services/MonthlyCardService';
import { requireCharacter } from '../utils';

export const monthlyCardController = {
  async purchase(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { cardType } = req.body;
      if (!cardType || !['monthly', 'quarterly', 'yearly'].includes(cardType)) {
        return res.status(400).json({ code: 1005, message: '请指定有效的卡牌类型（monthly/quarterly/yearly）', data: null });
      }
      const result = await monthlyCardService.purchase(characterId.toString(), cardType);
      res.json({ code: 0, message: '购买成功', data: result });
    } catch (err) {
      next(err);
    }
  },

  async status(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id.toString();
      // Auto-expire check
      await monthlyCardService.checkAndExpire(characterId);

      const result = await monthlyCardService.getCardStatus(characterId);
      res.json({ code: 0, message: '成功', data: result });
    } catch (err) {
      next(err);
    }
  },
};
