import mongoose from 'mongoose';
import { Equipment, Character } from '../models';
import { attributeService } from './AttributeService';
import { AppError } from '../middleware';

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

    // Check max level
    if (equipment.enhanceLevel >= 10) {
      throw new AppError(4005, '装备已达最大强化等级 (10级)');
    }

    // Calculate carbon cost: level * 5 + 5
    const cost = equipment.enhanceLevel * 5 + 5;

    // Check character carbon
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    if ((character.carbon || 0) < cost) {
      throw new AppError(4006, `灵铁不足，需要 ${cost} 灵铁，当前拥有 ${character.carbon || 0}`);
    }

    // Deduct carbon
    character.carbon = (character.carbon || 0) - cost;

    // Increase enhance level
    equipment.enhanceLevel += 1;

    // Update equipment base attributes by +10% of original
    // We compound: each level adds 10% of the then-current value
    // Simpler approach: recalc from stored base * (1 + enhanceLevel * 0.10) in AttributeService
    // So we keep baseAttr as original and handle multiplier in AttributeService

    await Promise.all([character.save(), equipment.save()]);

    // Recalculate equipment bonuses
    await attributeService.recalcEquipmentBonuses(characterId);

    return {
      enhanced: true,
      equipmentId: equipment._id.toString(),
      enhanceLevel: equipment.enhanceLevel,
      cost,
      remainingCarbon: character.carbon,
    };
  }
}

export const enhanceService = new EnhanceService();
