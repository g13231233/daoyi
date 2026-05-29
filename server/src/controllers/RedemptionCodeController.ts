import { Request, Response, NextFunction } from 'express';
import { redemptionCodeService } from '../services';
import { requireCharacter } from '../utils/character';

export class RedemptionCodeController {
  async redeem(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { code } = req.body;
      if (!code || typeof code !== 'string') {
        res.status(400).json({ code: 6000, message: '请输入兑换码', data: null });
        return;
      }
      const result = await redemptionCodeService.redeemCode(characterId, code.trim());
      res.json({ code: 0, message: '兑换成功，奖励已发送至邮箱', data: result });
    } catch (error) {
      next(error);
    }
  }

  async generate(req: Request, res: Response, next: NextFunction) {
    try {
      const { code, rewards, maxUses, expiresAt } = req.body;

      if (!rewards || !Array.isArray(rewards) || rewards.length === 0) {
        res.status(400).json({ code: 6010, message: '请添加至少一个奖励', data: null });
        return;
      }
      if (!expiresAt) {
        res.status(400).json({ code: 6011, message: '请设置过期时间', data: null });
        return;
      }

      const finalCode = code && typeof code === 'string' && code.trim()
        ? code.trim()
        : this.generateRandomCode();

      const result = await redemptionCodeService.generateCode(
        req.user!.userId as any,
        { code: finalCode, rewards, maxUses: maxUses || 1, expiresAt: new Date(expiresAt) }
      );
      res.json({ code: 0, message: '兑换码生成成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async getItems(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await redemptionCodeService.getItemOptions();
      res.json({ code: 0, data: result });
    } catch (error) {
      next(error);
    }
  }

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const page = Math.max(1, parseInt(req.query.page as string) || 1);
      const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize as string) || 50));
      const result = await redemptionCodeService.listCodes(page, pageSize);
      res.json({ code: 0, data: result });
    } catch (error) {
      next(error);
    }
  }

  private generateRandomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
  }
}

export const redemptionCodeController = new RedemptionCodeController();
