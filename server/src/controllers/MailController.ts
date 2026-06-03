import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { mailService } from '../services';
import { requireCharacter } from '../utils';

export class MailController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await mailService.listMails(characterId);
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async claim(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { id } = req.params;
      const result = await mailService.claimMail(characterId, id);
      res.json({ code: 0, message: '领取成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async claimAll(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await mailService.claimAllMail(characterId);
      res.json({ code: 0, message: '一键领取成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { id } = req.params;
      const result = await mailService.deleteMail(characterId, id);
      res.json({ code: 0, message: '删除成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async deleteRead(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await mailService.deleteReadMails(characterId);
      res.json({ code: 0, message: '删除成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async markRead(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { id } = req.params;
      const result = await mailService.markMailRead(characterId, id);
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async markAllRead(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await mailService.markAllMailRead(characterId);
      res.json({ code: 0, message: '全部标记已读', data: result });
    } catch (error) {
      next(error);
    }
  }
}

export const mailController = new MailController();
