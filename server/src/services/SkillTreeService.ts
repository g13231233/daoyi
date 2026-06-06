import mongoose from 'mongoose';
import { Character } from '../models/Character';
import { AppError } from '../middleware/errorHandler';
import { withLock } from '../utils';
import {
  SKILL_TREE_BRANCHES,
  SKILL_TREE_MAX_LEVEL,
  SKILL_TREE_EFFECTS,
  SKILL_TREE_RESET_PILL,
  SkillTreeBranch,
} from '../types/game';

export class SkillTreeService {
  /**
   * Get skill tree info for a character
   */
  async getInfo(characterId: mongoose.Types.ObjectId) {
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    const skillTree: Record<string, number> = {};
    for (const branch of SKILL_TREE_BRANCHES) {
      skillTree[branch] = character.skillTree?.get(branch) || 0;
    }

    return {
      skillPoints: character.skillPoints || 0,
      skillTree,
    };
  }

  /**
   * Allocate a skill point to a branch
   */
  async allocate(characterId: mongoose.Types.ObjectId, branch: SkillTreeBranch) {
    if (!SKILL_TREE_BRANCHES.includes(branch)) {
      throw new AppError(1005, '无效的技能树分支');
    }

    // 预加载（消除后续 await 竞态窗口）
    let attributeService: any = null;
    if (branch === 'combat') {
      const mod = await import('./AttributeService');
      attributeService = mod.attributeService;
    }

    // 原子扣减技能点，杜绝双花
    const result = await Character.findOneAndUpdate(
      { _id: characterId, skillPoints: { $gt: 0 } },
      { $inc: { skillPoints: -1 } },
      { new: true }
    );
    if (!result) throw new AppError(9001, '技能点不足');

    const currentLevel = result.skillTree?.get(branch) || 0;
    if (currentLevel >= SKILL_TREE_MAX_LEVEL) {
      // 分支已满级，回滚技能点
      await Character.findByIdAndUpdate(characterId, { $inc: { skillPoints: 1 } });
      throw new AppError(9001, '该分支已满级');
    }

    result.skillTree!.set(branch, currentLevel + 1);
    result.markModified('skillTree');
    await result.save();

    // Recalculate combat attributes if combat branch changed
    if (branch === 'combat' && attributeService) {
      await attributeService.recalcSkillBonuses(characterId);
    }

    return this.getInfo(characterId);
  }

  /**
   * Reset skill tree — consumes 忘尘丹
   */
  async reset(characterId: mongoose.Types.ObjectId) {
    return withLock(`skill-tree:${characterId}`, async () => {
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    // Check if any points are allocated
    let totalAllocated = 0;
    for (const branch of SKILL_TREE_BRANCHES) {
      totalAllocated += character.skillTree?.get(branch) || 0;
    }
    if (totalAllocated === 0) {
      throw new AppError(9001, '技能树无已分配点数，无需重置');
    }

    // 原子扣减忘尘丹
    const pillKey = `pillInventory.${SKILL_TREE_RESET_PILL}`;
    const result = await Character.findOneAndUpdate(
      { _id: characterId, [pillKey]: { $gte: 1 } },
      { $inc: { [pillKey]: -1 } },
      { new: true },
    );
    if (!result) throw new AppError(9002, `需要 ${SKILL_TREE_RESET_PILL} 才能重置技能树`);

    // 清理零值
    if (result.pillInventory?.get(SKILL_TREE_RESET_PILL) === 0) {
      result.pillInventory.delete(SKILL_TREE_RESET_PILL);
      result.markModified('pillInventory');
      await result.save();
    }

    // Refund all skill points
    const skillPointsUpdate = (result.skillPoints || 0) + totalAllocated;

    // Reset all branches + update skillPoints atomically
    await Character.findByIdAndUpdate(characterId, {
      $set: {
        skillPoints: skillPointsUpdate,
        'skillTree.combat': 0,
        'skillTree.farm': 0,
        'skillTree.alchemy': 0,
        'skillTree.cultivation': 0,
      },
    });

    // Recalc combat attributes
    const { attributeService } = await import('./AttributeService');
    await attributeService.recalcSkillBonuses(characterId);

    return this.getInfo(characterId);
    });
  }

  /**
   * Calculate total combat bonuses from skill tree (progressive per-level)
   */
  getCombatBonuses(allocations: Record<string, number>): Record<string, number> {
    const level = Math.min(allocations.combat || 0, SKILL_TREE_MAX_LEVEL);
    const nodes = SKILL_TREE_EFFECTS.combat;
    const bonuses: Record<string, number> = {};
    for (let i = 0; i < level; i++) {
      const node = nodes[i];
      if (!node) break;
      for (const [key, val] of Object.entries(node)) {
        bonuses[key] = (bonuses[key] || 0) + val;
      }
    }
    return bonuses;
  }

  /**
   * Get farm yield total bonus (progressive per-level)
   */
  getFarmYieldBonus(allocations: Record<string, number>): number {
    const level = Math.min(allocations.farm || 0, SKILL_TREE_MAX_LEVEL);
    const nodes = SKILL_TREE_EFFECTS.farm;
    let total = 0;
    for (let i = 0; i < level; i++) {
      total += nodes[i]?.farmYield || 0;
    }
    return 1 + total;
  }

  /**
   * Get alchemy yield total bonus (progressive per-level)
   */
  getAlchemyYieldBonus(allocations: Record<string, number>): number {
    const level = Math.min(allocations.alchemy || 0, SKILL_TREE_MAX_LEVEL);
    const nodes = SKILL_TREE_EFFECTS.alchemy;
    let total = 0;
    for (let i = 0; i < level; i++) {
      total += nodes[i]?.alchemyYield || 0;
    }
    return 1 + total;
  }

  /**
   * Get cultivation speed total bonus (progressive per-level)
   */
  getCultivationSpeedBonus(allocations: Record<string, number>): number {
    const level = Math.min(allocations.cultivation || 0, SKILL_TREE_MAX_LEVEL);
    const nodes = SKILL_TREE_EFFECTS.cultivation;
    let total = 0;
    for (let i = 0; i < level; i++) {
      total += nodes[i]?.cultivationSpeed || 0;
    }
    return 1 + total;
  }

  /**
   * Load allocations for a character
   */
  async loadAllocations(characterId: mongoose.Types.ObjectId): Promise<Record<string, number>> {
    const character = await Character.findById(characterId).select('skillTree');
    if (!character) return { combat: 0, farm: 0, alchemy: 0, cultivation: 0 };

    const allocations: Record<string, number> = {};
    for (const branch of SKILL_TREE_BRANCHES) {
      allocations[branch] = character.skillTree?.get(branch) || 0;
    }
    return allocations;
  }
}

export const skillTreeService = new SkillTreeService();
