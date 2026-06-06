import mongoose from 'mongoose';
import { Equipment, Character } from '../models';
import { attributeService } from './AttributeService';
import { sectService } from './SectService';
import { questService } from './QuestService';
import { AppError } from '../middleware';
import { withLock } from '../utils';

export class EnhanceService {
  /**
   * Enhance an equipment item
   */
  async enhance(characterId: mongoose.Types.ObjectId, equipmentId: string) {
    const equipment = await Equipment.findOne({
      _id: new mongoose.Types.ObjectId(equipmentId),
      characterId,
    });

    if (!equipment) throw new AppError(4001, '装备不存在');

    return withLock(`enhance:${equipment._id}`, async () => {
    // Check max level
    if (equipment.enhanceLevel >= 20) {
      throw new AppError(4005, '装备已达最大强化等级 (20级)');
    }

    // Calculate carbon cost: level * 5 + 5
    const cost = equipment.enhanceLevel * 5 + 5;
    // Spirit stone cost: proportional to level
    const stoneCost = cost * 100;

    // Atomic deduction of carbon and spiritStones — prevents race condition
    const updatedChar = await Character.findOneAndUpdate(
      { _id: characterId, carbon: { $gte: cost }, spiritStones: { $gte: stoneCost } },
      { $inc: { carbon: -cost, spiritStones: -stoneCost } },
      { new: true, select: 'carbon spiritStones sectId' },
    );
    if (!updatedChar) {
      // Re-check which one was insufficient
      const character = await Character.findById(characterId);
      if (!character) throw new AppError(2004, '角色不存在');
      if ((character.carbon || 0) < cost) {
        throw new AppError(4006, `灵铁不足，需要 ${cost} 灵铁，当前拥有 ${character.carbon || 0}`);
      }
      if (character.spiritStones < stoneCost) {
        throw new AppError(4006, `灵石不足，需要 ${stoneCost} 灵石，当前拥有 ${character.spiritStones}`);
      }
      throw new AppError(4006, '资源不足');
    }

    // Increase enhance level (deduction succeeded)
    equipment.enhanceLevel += 1;
    await equipment.save();

    // Recalculate equipment bonuses
    await attributeService.recalcEquipmentBonuses(characterId);

    // 宗门每日任务：装备淬炼
    if (updatedChar.sectId) {
      sectService.updateMissionProgress(characterId, 'daily', 5, 1).catch(() => {});
    }

    // 每周任务：强化达人
    questService.reportProgress(characterId.toString(), 'weekly_enhance', 1).catch(() => {});

    return {
      enhanced: true,
      equipmentId: equipment._id.toString(),
      enhanceLevel: equipment.enhanceLevel,
      cost,
      stoneCost,
      remainingCarbon: updatedChar.carbon,
      remainingStones: updatedChar.spiritStones,
    };
    });
  }

  /**
   * Inherit enhance level from one equipment to another
   * Source equipment's enhance level is reset to 0, target gains the level.
   * Cost: spirit stones = transferredLevels * 500
   */
  async inherit(characterId: mongoose.Types.ObjectId, fromEquipmentId: string, toEquipmentId: string) {
    const [fromEquip, toEquip] = await Promise.all([
      Equipment.findOne({ _id: new mongoose.Types.ObjectId(fromEquipmentId), characterId }),
      Equipment.findOne({ _id: new mongoose.Types.ObjectId(toEquipmentId), characterId }),
    ]);

    if (!fromEquip) throw new AppError(4001, '源装备不存在');
    if (!toEquip) throw new AppError(4001, '目标装备不存在');

    if (fromEquip.enhanceLevel <= 0) {
      throw new AppError(4005, '源装备未强化，无法继承');
    }

    if (toEquip.enhanceLevel >= 20) {
      throw new AppError(4005, '目标装备已达最大强化等级 (20级)');
    }

    const transferLevels = fromEquip.enhanceLevel;
    const newToLevel = Math.min(20, toEquip.enhanceLevel + transferLevels);
    const actualTransfer = newToLevel - toEquip.enhanceLevel;
    const stoneCost = actualTransfer * 500;

    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');
    if (character.spiritStones < stoneCost) {
      throw new AppError(4006, `灵石不足，需要 ${stoneCost} 灵石，当前拥有 ${character.spiritStones}`);
    }

    // Deduct cost and transfer levels
    character.spiritStones -= stoneCost;
    fromEquip.enhanceLevel = 0;
    toEquip.enhanceLevel = newToLevel;

    await Promise.all([character.save(), fromEquip.save(), toEquip.save()]);

    // Recalculate equipment bonuses
    await attributeService.recalcEquipmentBonuses(characterId);

    return {
      inherited: true,
      fromEquipmentId: fromEquip._id.toString(),
      toEquipmentId: toEquip._id.toString(),
      transferredLevels: actualTransfer,
      newEnhanceLevel: newToLevel,
      stoneCost,
      remainingStones: character.spiritStones,
    };
  }
}

export const enhanceService = new EnhanceService();
