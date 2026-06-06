import mongoose from 'mongoose';
import { Character, Equipment } from '../models';
import { attributeService } from './AttributeService';
import { questService } from './QuestService';
import { AppError } from '../middleware';
import { withLock } from '../utils';
import { EQUIPMENT_SETS } from '../types/game';

const SLOT_NAMES = ['武器', '头部', '胸部', '手部', '腿部', '脚部', '法器', '披风'];

export class EquipmentService {
  /**
   * List all equipment for a character
   */
  async listEquipment(characterId: mongoose.Types.ObjectId) {
    const items = await Equipment.find({ characterId }).sort({ isEquipped: -1, createdAt: -1 });
    return items;
  }

  /**
   * Equip an item
   */
  async equipItem(characterId: mongoose.Types.ObjectId, equipmentId: string) {
    const equipment = await Equipment.findOne({ _id: new mongoose.Types.ObjectId(equipmentId), characterId });
    if (!equipment) throw new AppError(4001, '装备不存在');

    return withLock(`equip:${equipmentId}`, async () => {
    // Unequip any current item in the same slot
    await Equipment.updateMany(
      { characterId, equipSlot: equipment.equipSlot, _id: { $ne: equipment._id } },
      { isEquipped: false },
    );

    equipment.isEquipped = true;
    await equipment.save();

    // Recalculate attributes
    await attributeService.recalcEquipmentBonuses(characterId);

    return { equipped: true, slot: SLOT_NAMES[equipment.equipSlot] };
    });
  }

  /**
   * Unequip an item
   */
  async unequipItem(characterId: mongoose.Types.ObjectId, equipmentId: string) {
    return withLock(`equip:${equipmentId}`, async () => {
    const equipment = await Equipment.findOne({ _id: new mongoose.Types.ObjectId(equipmentId), characterId });
    if (!equipment) throw new AppError(4001, '装备不存在');

    equipment.isEquipped = false;
    await equipment.save();

    await attributeService.recalcEquipmentBonuses(characterId);

    return { unequipped: true, slot: SLOT_NAMES[equipment.equipSlot] };
    });
  }

  /**
   * Decompose equipment into 碳元素 (carbon element)
   */
  async decomposeItems(characterId: mongoose.Types.ObjectId, equipmentIds: string[]) {
    const objectIds = equipmentIds.map(id => new mongoose.Types.ObjectId(id));

    // Lock on the sorted equipment IDs to prevent concurrent decomposition of same items
    const lockKey = objectIds.map(id => id.toString()).sort().join(',');
    return withLock(`decompose:${characterId}:${lockKey}`, async () => {
    const items = await Equipment.find({ _id: { $in: objectIds }, characterId, isEquipped: false });

    if (items.length === 0) throw new AppError(4001, '装备不存在或已装备');

    let totalCarbon = 0;
    const carbonValues: Record<string, number> = {
      '白色': 1, '绿色': 3, '蓝色': 8, '紫色': 20,
      '金色': 50, '红色': 120, '彩色': 300,
    };

    for (const item of items) {
      totalCarbon += carbonValues[item.quality] || 0;
    }

    await Equipment.deleteMany({ _id: { $in: objectIds }, characterId });

    // 在锁内安全增加碳元素，确保 9999 上限
    const char = await Character.findById(characterId);
    if (char) {
      char.carbon = Math.min((char.carbon || 0) + totalCarbon, 9999);
      await char.save();
    }

    // 每日任务：装备分解
    questService.reportProgress(characterId.toString(), 'daily_decompose', items.length).catch(() => {});

    return {
      decomposed: items.length,
      obtainedCarbon: totalCarbon,
    };
    });
  }

  /**
   * Decompose all items of a given quality into 碳元素
   */
  async decomposeAllByQuality(characterId: mongoose.Types.ObjectId, quality: string) {
    return withLock(`decompose-all:${characterId}:${quality}`, async () => {
    const items = await Equipment.find({ characterId, quality, isEquipped: false });

    const carbonValues: Record<string, number> = {
      '白色': 1, '绿色': 3, '蓝色': 8, '紫色': 20,
      '金色': 50, '红色': 120, '彩色': 300,
    };

    let totalCarbon = items.reduce((sum, item) => sum + (carbonValues[item.quality] || 0), 0);

    await Equipment.deleteMany({ _id: { $in: items.map(i => i._id) }, characterId });

    // 在锁内安全增加碳元素，确保 9999 上限
    const char = await Character.findById(characterId);
    if (char) {
      char.carbon = Math.min((char.carbon || 0) + totalCarbon, 9999);
      await char.save();
    }

    return {
      decomposed: items.length,
      obtainedCarbon: totalCarbon,
    };
    });
  }
}

export const equipmentService = new EquipmentService();
