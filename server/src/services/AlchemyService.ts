import mongoose from 'mongoose';
import { Alchemy, IAlchemy } from '../models/Alchemy';
import { Character } from '../models/Character';
import { AppError } from '../middleware/errorHandler';
import { withLock } from '../utils';
import { bagService } from './BagService';
import { achievementService } from './AchievementService';
import { questService } from './QuestService';
import { skillTreeService } from './SkillTreeService';
import {
  PILL_RECIPES,
  PILL_CONFIG,
  PILL_QUALITIES,
  FARM_HERBS,
  ALCHEMY_QUALITY_NAMES,
  ALCHEMY_REFINE_TIMES,
  ALCHEMY_LEVEL_UNLOCKS,
  ALCHEMY_EXP_BASE,
  ALCHEMY_EXP_INCREMENT,
  ALCHEMY_INITIAL_FURNACES,
  ALCHEMY_MAX_FURNACES,
  ALCHEMY_FURNACE_BASE_COST,
  ALCHEMY_FURNACE_COST_INCREMENT,
  ALCHEMY_FURNACE_MAX_COST,
  ALCHEMY_FURNACE_CARBON_BASE_COST,
  ALCHEMY_FURNACE_CARBON_COST_INCREMENT,
  ALCHEMY_FURNACE_CARBON_MAX_COST,
  ALCHEMY_FURNACE_JADE_THRESHOLD,
  ALCHEMY_FURNACE_JADE_COST,
  ALCHEMY_EXP_REWARDS,
} from '../types/game';

export class AlchemyService {
  /**
   * 获取炼丹信息，不存在则自动创建
   */
  async getAlchemyInfo(characterId: mongoose.Types.ObjectId) {
    let alchemy = await Alchemy.findOne({ characterId });
    if (!alchemy) {
      alchemy = await Alchemy.create({
        characterId,
        level: 1,
        exp: 0,
        furnaceCount: ALCHEMY_INITIAL_FURNACES,
        furnaces: Array.from({ length: ALCHEMY_INITIAL_FURNACES }, (_, i) => ({
          index: i,
          pillName: null,
          herbName: null,
          startedAt: null,
        })),
      });
    }

    const availableRecipes = this.getAvailableRecipes(alchemy.level);
    const expandCount = alchemy.furnaceCount - ALCHEMY_INITIAL_FURNACES;
    const canExpand = alchemy.furnaceCount < ALCHEMY_MAX_FURNACES;
    const useJade = alchemy.furnaceCount >= ALCHEMY_FURNACE_JADE_THRESHOLD;
    const expandCost = useJade ? 0 : this.getFurnaceCost(expandCount);
    const expandCarbonCost = useJade ? 0 : this.getFurnaceCarbonCost(expandCount);
    const expandJadeCost = useJade ? ALCHEMY_FURNACE_JADE_COST : 0;

    return {
      level: alchemy.level,
      exp: alchemy.exp,
      nextLevelExp: this.getLevelUpExp(alchemy.level),
      furnaceCount: alchemy.furnaceCount,
      furnaces: alchemy.furnaces,
      availableRecipes,
      canExpand,
      expandCost,
      expandCarbonCost,
      expandJadeCost,
    };
  }

  /**
   * 获取可炼制的丹药列表（根据炼丹等级）
   */
  getAvailableRecipes(alchemyLevel: number) {
    let maxRarity = 0;
    for (const unlock of ALCHEMY_LEVEL_UNLOCKS) {
      if (alchemyLevel >= unlock.level) {
        maxRarity = unlock.rarity;
      } else {
        break;
      }
    }
    return PILL_RECIPES.filter(r => {
      const herb = FARM_HERBS.find(h => h.name === r.herbName);
      return herb && herb.rarity <= maxRarity;
    });
  }

  /**
   * 根据草药名称获取品质等级
   */
  private getHerbQuality(herbName: string): number {
    const herb = FARM_HERBS.find(h => h.name === herbName);
    return herb ? herb.rarity : 0;
  }

  /**
   * 单个炼制：指定炉位炼制指定丹药
   */
  async startSingleRefining(characterId: mongoose.Types.ObjectId, slotIndex: number, pillName: string) {
    return withLock(`alchemy:${characterId}`, async () => {
    const alchemy = await Alchemy.findOne({ characterId });
    if (!alchemy) throw new AppError(2004, '炼丹数据不存在，请先通过炼丹界面初始化');

    // 查找指定炉位
    const slot = alchemy.furnaces.find(f => f.index === slotIndex);
    if (!slot) throw new AppError(1006, '炉位不存在');
    if (slot.pillName !== null || slot.startedAt !== null) {
      throw new AppError(9501, '该炉位非空闲状态');
    }

    // 查找配方
    const allRecipes = this.getAvailableRecipes(alchemy.level);
    const recipe = allRecipes.find(r => r.pillName === pillName);
    if (!recipe) throw new AppError(9502, '该丹药未解锁或不存在');
    if (!PILL_CONFIG[pillName]) throw new AppError(9502, '丹药配置不存在');

    // 原子扣减材料 — 先检查后扣
    const materialKey = `materialInventory.${recipe.herbName}`;
    const deductResult = await Character.findOneAndUpdate(
      { _id: characterId, [materialKey]: { $gte: recipe.quantity } },
      { $inc: { [materialKey]: -recipe.quantity } },
      { new: true },
    );
    if (!deductResult) {
      // 检查是材料不存在还是数量不足
      const char = await Character.findById(characterId);
      const herbQty = char?.materialInventory?.get(recipe.herbName) || 0;
      throw new AppError(9503, `材料不足，需要 ${recipe.herbName}×${recipe.quantity}`);
    }

    // 清理零值 — Map 字段 $inc 为零后需删除 key
    if (deductResult.materialInventory?.get(recipe.herbName) === 0) {
      deductResult.materialInventory.delete(recipe.herbName);
      deductResult.markModified('materialInventory');
      await deductResult.save();
    }

    // 占用炉位
    slot.pillName = pillName;
    slot.herbName = recipe.herbName;
    slot.startedAt = new Date();

    alchemy.markModified('furnaces');
    await alchemy.save();

    return { furnaces: alchemy.furnaces };
    });
  }

  /**
   * 一键炼制：填充所有空闲炉位，有多少材料炼多少炉
   */
  async startRefining(characterId: mongoose.Types.ObjectId, pillName: string) {
    return withLock(`alchemy:${characterId}`, async () => {
    const alchemy = await Alchemy.findOne({ characterId });
    if (!alchemy) throw new AppError(2004, '炼丹数据不存在，请先通过炼丹界面初始化');

    // 查找所有空闲炉位
    const emptySlots = alchemy.furnaces.filter(f => f.pillName === null && f.startedAt === null);
    if (emptySlots.length === 0) {
      throw new AppError(9501, '没有空闲的炼丹炉');
    }

    // 查找配方
    const allRecipes = this.getAvailableRecipes(alchemy.level);
    const recipe = allRecipes.find(r => r.pillName === pillName);
    if (!recipe) {
      throw new AppError(9502, '该丹药未解锁或不存在');
    }

    // 验证丹药存在
    if (!PILL_CONFIG[pillName]) {
      throw new AppError(9502, '丹药配置不存在');
    }

    // 检查材料数量，确定可炼制炉数
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    const herbQty = character.materialInventory?.get(recipe.herbName) || 0;
    if (herbQty < recipe.quantity) {
      throw new AppError(9503, `材料不足，需要 ${recipe.herbName}×${recipe.quantity}`);
    }

    // 计算可炼制炉数：材料够多少份 + 空闲炉位数，取较小值
    const maxBatches = Math.floor(herbQty / recipe.quantity);
    const batchCount = Math.min(maxBatches, emptySlots.length);
    const totalMaterialNeeded = recipe.quantity * batchCount;

    // 原子扣减材料
    const materialKey = `materialInventory.${recipe.herbName}`;
    const deductResult = await Character.findOneAndUpdate(
      { _id: characterId, [materialKey]: { $gte: totalMaterialNeeded } },
      { $inc: { [materialKey]: -totalMaterialNeeded } },
      { new: true },
    );
    if (!deductResult) {
      throw new AppError(9503, `材料不足，需要 ${recipe.herbName}×${totalMaterialNeeded}`);
    }

    // 清理零值
    if (deductResult.materialInventory?.get(recipe.herbName) === 0) {
      deductResult.materialInventory.delete(recipe.herbName);
      deductResult.markModified('materialInventory');
      await deductResult.save();
    }

    // 批量占用炉位
    const now = new Date();
    for (let i = 0; i < batchCount; i++) {
      emptySlots[i].pillName = pillName;
      emptySlots[i].herbName = recipe.herbName;
      emptySlots[i].startedAt = now;
    }

    alchemy.markModified('furnaces');
    await alchemy.save();

    return { furnaces: alchemy.furnaces, startedCount: batchCount };
    });
  }

  /**
   * 收丹（批量收取）—— 使用原子操作防止竞态条件
   */
  async collectPills(characterId: mongoose.Types.ObjectId, slotIndices: number[]) {
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    // 仅读取：确定要收集的炉位列表
    const alchemyCheck = await Alchemy.findOne({ characterId });
    if (!alchemyCheck) throw new AppError(2004, '角色不存在');

    const now = Date.now();
    const indicesToCollect = slotIndices.length > 0
      ? slotIndices
      : alchemyCheck.furnaces.filter(f => f.pillName !== null && f.startedAt !== null).map(f => f.index);

    // 预检背包容量
    const readyNewTypes = new Set<string>();
    for (const idx of indicesToCollect) {
      const slot = alchemyCheck.furnaces.find(f => f.index === idx);
      if (!slot || !slot.pillName || !slot.startedAt) continue;
      const herb = FARM_HERBS.find(h => h.name === slot.herbName);
      if (!herb) continue;
      const refineTime = ALCHEMY_REFINE_TIMES[herb.rarity] || 600;
      if ((now - slot.startedAt.getTime()) / 1000 < refineTime) continue;
      if (!character.pillInventory?.has(slot.pillName)) {
        readyNewTypes.add(slot.pillName);
      }
    }
    if (readyNewTypes.size > 0) {
      await bagService.ensureBagSpace(characterId, readyNewTypes.size);
    }

    // 技能树丹道加成
    const skillAlloc = await skillTreeService.loadAllocations(characterId);
    const extraChance = skillTreeService.getAlchemyYieldBonus(skillAlloc) - 1;

    const collected: { pillName: string; quality: string }[] = [];
    const pillIncMap: Record<string, number> = {};
    let totalExpGained = 0;
    let totalRefined = 0;

    // 原子收集：逐个炉位用 findOneAndUpdate 加锁，防止并发重复领取
    for (const idx of indicesToCollect) {
      const claimed = await Alchemy.findOneAndUpdate(
        {
          characterId,
          [`furnaces.${idx}.pillName`]: { $ne: null },
          [`furnaces.${idx}.startedAt`]: { $ne: null },
        },
        {
          $set: {
            [`furnaces.${idx}.pillName`]: null,
            [`furnaces.${idx}.herbName`]: null,
            [`furnaces.${idx}.startedAt`]: null,
          },
        },
        { new: false }
      );

      // 返回 null 说明其他请求已先收集此炉位
      if (!claimed) continue;

      const slot = claimed.furnaces.find(f => f.index === idx);
      if (!slot || !slot.pillName || !slot.startedAt) continue;

      const herb = FARM_HERBS.find(h => h.name === slot.herbName);
      if (!herb) continue;
      const refineTime = ALCHEMY_REFINE_TIMES[herb.rarity] || 600;
      if ((now - slot.startedAt.getTime()) / 1000 < refineTime) continue;

      const qualityIndex = PILL_QUALITIES[slot.pillName];
      if (qualityIndex === undefined) continue;
      const outputQuality = ALCHEMY_QUALITY_NAMES[qualityIndex];

      const qty = Math.random() < extraChance ? 2 : 1;
      pillIncMap[slot.pillName] = (pillIncMap[slot.pillName] || 0) + qty;

      for (let i = 0; i < qty; i++) {
        collected.push({ pillName: slot.pillName, quality: outputQuality });
      }

      totalExpGained += ALCHEMY_EXP_REWARDS[herb.rarity] || 15;
      totalRefined += qty;
    }

    // 没有任何炉位被成功收集
    if (collected.length === 0) {
      return {
        furnaces: alchemyCheck.furnaces,
        collected: [],
        leveledUp: false,
        newLevel: alchemyCheck.level,
        alchemyExp: alchemyCheck.exp,
        nextLevelExp: this.getLevelUpExp(alchemyCheck.level),
      };
    }

    // 原子更新角色丹药背包
    const pillIncKeys = Object.keys(pillIncMap);
    if (pillIncKeys.length > 0) {
      const incObj: Record<string, number> = {};
      for (const key of pillIncKeys) {
        incObj[`pillInventory.${key}`] = pillIncMap[key];
      }
      await Character.findByIdAndUpdate(characterId, { $inc: incObj });
    }

    // 原子更新炼丹经验
    await Alchemy.findOneAndUpdate({ characterId }, { $inc: { exp: totalExpGained, totalRefined } });

    // 升级检查
    const updatedAlchemy = await Alchemy.findOne({ characterId });
    let leveledUp = false;
    if (updatedAlchemy) {
      while (updatedAlchemy.level < 30) {
        const needed = this.getLevelUpExp(updatedAlchemy.level);
        if (updatedAlchemy.exp >= needed) {
          updatedAlchemy.exp -= needed;
          updatedAlchemy.level++;
          leveledUp = true;
        } else {
          break;
        }
      }
      if (leveledUp) {
        await updatedAlchemy.save();
      }
    }

    // 最终状态（用于返回值）
    const finalAlchemy = updatedAlchemy || alchemyCheck;

    // 成就追踪
    try {
      await achievementService.updateProgress(characterId.toString(), 'pill_refine', collected.length);
      let maxQualityIndex = -1;
      for (const c of collected) {
        const qi = PILL_QUALITIES[c.pillName];
        if (qi !== undefined && qi > maxQualityIndex) maxQualityIndex = qi;
      }
      if (maxQualityIndex >= 0) {
        await achievementService.updateProgress(characterId.toString(), 'pill_quality', 0, { qualityIndex: maxQualityIndex });
      }
    } catch (e) {
      console.error('[Achievement] Failed to update alchemy progress:', e);
    }

    // 任务进度
    questService.reportProgress(characterId.toString(), 'daily_refine', collected.length).catch(() => {});
    questService.reportProgress(characterId.toString(), 'weekly_refine', collected.length).catch(() => {});

    return {
      furnaces: finalAlchemy.furnaces,
      collected,
      leveledUp,
      newLevel: finalAlchemy.level,
      alchemyExp: finalAlchemy.exp,
      nextLevelExp: this.getLevelUpExp(finalAlchemy.level),
    };
  }

  /**
   * 释放异火 - 消耗1个异火，所有炼制中的丹药缩短5分钟
   */
  async releaseStrangeFire(characterId: mongoose.Types.ObjectId) {
    return withLock(`alchemy-fire:${characterId}`, async () => {
    const alchemy = await Alchemy.findOne({ characterId });
    if (!alchemy) throw new AppError(2004, '角色不存在');

    // 检查是否有炼制中的丹药
    const refiningSlots = alchemy.furnaces.filter(f => f.pillName !== null && f.startedAt !== null);
    if (refiningSlots.length === 0) {
      throw new AppError(9501, '没有炼制中的丹药');
    }

    // 原子扣减异火 — 先检查后扣
    const result = await Character.findOneAndUpdate(
      { _id: characterId, 'pillInventory.异火': { $gte: 1 } },
      { $inc: { 'pillInventory.异火': -1 } },
      { new: true },
    );
    if (!result) throw new AppError(9501, '异火不足');

    // 清理零值
    if (result.pillInventory?.get('异火') === 0) {
      result.pillInventory.delete('异火');
      result.markModified('pillInventory');
      await result.save();
    }

    // 每个炼制中的炉位缩减5分钟（300000毫秒）
    const REDUCE_MS = 5 * 60 * 1000;
    for (const slot of refiningSlots) {
      if (slot.startedAt) {
        slot.startedAt = new Date(slot.startedAt.getTime() - REDUCE_MS);
      }
    }

    alchemy.markModified('furnaces');
    await alchemy.save();

    return { furnaces: alchemy.furnaces };
    });
  }

  /**
   * 购买炼丹炉
   */
  async buyFurnace(characterId: mongoose.Types.ObjectId) {
    return withLock(`alchemy-furnace:${characterId}`, async () => {
    const alchemy = await Alchemy.findOne({ characterId });
    if (!alchemy) throw new AppError(2004, '炼丹数据不存在，请先通过炼丹界面初始化');

    if (alchemy.furnaceCount >= ALCHEMY_MAX_FURNACES) {
      throw new AppError(9504, '炼丹炉已达上限');
    }

    const expandCount = alchemy.furnaceCount - ALCHEMY_INITIAL_FURNACES;
    const useJade = alchemy.furnaceCount >= ALCHEMY_FURNACE_JADE_THRESHOLD;

    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    if (useJade) {
      const jadeCost = ALCHEMY_FURNACE_JADE_COST;
      if ((character.jade || 0) < jadeCost) {
        throw new AppError(9505, `仙玉不足，需要 ${jadeCost} 仙玉`);
      }
      character.jade = (character.jade || 0) - jadeCost;
      await character.save();

      const newIndex = alchemy.furnaceCount;
      alchemy.furnaces.push({ index: newIndex, pillName: null, herbName: null, startedAt: null } as any);
      alchemy.furnaceCount = newIndex + 1;

      alchemy.markModified('furnaces');
      await alchemy.save();

      return {
        furnaceCount: alchemy.furnaceCount,
        jade: character.jade,
        jadeCost,
        expandType: 'jade' as const,
      };
    }

    const cost = this.getFurnaceCost(expandCount);
    const carbonCost = this.getFurnaceCarbonCost(expandCount);

    if (character.spiritStones < cost) {
      throw new AppError(9505, `灵石不足，需要 ${cost} 灵石`);
    }
    if ((character.carbon || 0) < carbonCost) {
      throw new AppError(9505, `灵铁不足，需要 ${carbonCost} 灵铁，当前拥有 ${character.carbon || 0}`);
    }

    character.spiritStones -= cost;
    character.carbon = (character.carbon || 0) - carbonCost;
    await character.save();

    const newIndex = alchemy.furnaceCount;
    alchemy.furnaces.push({ index: newIndex, pillName: null, herbName: null, startedAt: null } as any);
    alchemy.furnaceCount = newIndex + 1;

    alchemy.markModified('furnaces');
    await alchemy.save();

    return {
      furnaceCount: alchemy.furnaceCount,
      spiritStones: character.spiritStones,
      carbon: character.carbon,
      cost,
      carbonCost,
      expandType: 'normal' as const,
    };
    });
  }

  /**
   * 获取炼丹炉购买灵铁消耗
   */
  private getFurnaceCarbonCost(expandCount: number): number {
    const cost = ALCHEMY_FURNACE_CARBON_BASE_COST + expandCount * ALCHEMY_FURNACE_CARBON_COST_INCREMENT;
    return Math.min(cost, ALCHEMY_FURNACE_CARBON_MAX_COST);
  }

  /**
   * 获取升级所需经验
   */
  private getLevelUpExp(level: number): number {
    return ALCHEMY_EXP_BASE + level * ALCHEMY_EXP_INCREMENT;
  }

  /**
   * 获取炼丹炉购买费用
   */
  private getFurnaceCost(expandCount: number): number {
    const cost = ALCHEMY_FURNACE_BASE_COST + expandCount * ALCHEMY_FURNACE_COST_INCREMENT;
    return Math.min(cost, ALCHEMY_FURNACE_MAX_COST);
  }
}

export const alchemyService = new AlchemyService();
