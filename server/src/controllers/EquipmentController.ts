import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { equipmentService } from '../services';
import { Equipment } from '../models';
import { requireCharacter } from '../utils';
import { AppError } from '../middleware';

export class EquipmentController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const items = await equipmentService.listEquipment(characterId);
      res.json({ code: 0, message: '成功', data: items });
    } catch (error) {
      next(error);
    }
  }

  async equip(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { equipmentId } = req.body;
      const result = await equipmentService.equipItem(characterId, equipmentId);
      res.json({ code: 0, message: '穿戴成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async unequip(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { equipmentId } = req.body;
      const result = await equipmentService.unequipItem(characterId, equipmentId);
      res.json({ code: 0, message: '卸下成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async decompose(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { equipmentIds } = req.body;
      const result = await equipmentService.decomposeItems(characterId, equipmentIds);
      res.json({ code: 0, message: '分解成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async decomposeAll(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { quality } = req.body;
      const result = await equipmentService.decomposeAllByQuality(characterId, quality);
      res.json({ code: 0, message: '一键分解成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async toggleLock(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { equipmentId } = req.body;
      if (!equipmentId) throw new AppError(1005, '缺少参数');
      const equip = await Equipment.findOne({ _id: equipmentId, characterId });
      if (!equip) throw new AppError(4001, '装备不存在');
      equip.locked = !equip.locked;
      await equip.save();
      res.json({ code: 0, message: equip.locked ? '已锁定' : '已解锁', data: { locked: equip.locked } });
    } catch (error) { next(error); }
  }
}

export const equipmentController = new EquipmentController();
