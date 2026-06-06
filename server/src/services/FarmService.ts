import mongoose from 'mongoose';
import { Farm, IFarm } from '../models/Farm';
import { Character } from '../models/Character';
import { AppError } from '../middleware/errorHandler';
import { withLock } from '../utils';
import { bagService } from './BagService';
import { achievementService } from './AchievementService';
import { questService } from './QuestService';
import { skillTreeService } from './SkillTreeService';
import {
  FARM_HERBS,
  FARM_LEVEL_UNLOCKS,
  FARM_EXP_BASE,
  FARM_EXP_INCREMENT,
  FARM_INITIAL_PLOTS,
  FARM_MAX_PLOTS,
  FARM_EXPAND_BASE_COST,
  FARM_EXPAND_COST_INCREMENT,
  FARM_EXPAND_MAX_COST,
  FARM_EXPAND_CARBON_BASE_COST,
  FARM_EXPAND_CARBON_COST_INCREMENT,
  FARM_EXPAND_CARBON_MAX_COST,
  FARM_EXPAND_JADE_THRESHOLD,
  FARM_EXPAND_JADE_COST,
  FarmHerbConfig,
} from '../types/game';

export class FarmService {
  /**
   * 获取灵田信息，如果不存在则自动创建
   */
  async getFarmInfo(characterId: mongoose.Types.ObjectId) {
    let farm = await Farm.findOne({ characterId });
    if (!farm) {
      farm = await Farm.create({
        characterId,
        level: 1,
        exp: 0,
        plotCount: FARM_INITIAL_PLOTS,
        plots: Array.from({ length: FARM_INITIAL_PLOTS }, (_, i) => ({
          index: i,
          herbId: null,
          plantedAt: null,
        })),
      });
    }

    const availableHerbs = this.getAvailableHerbs(farm.level);
    const expandCount = farm.plotCount - FARM_INITIAL_PLOTS;
    const canExpand = farm.plotCount < FARM_MAX_PLOTS;
    const useJade = farm.plotCount >= FARM_EXPAND_JADE_THRESHOLD;
    const expandCost = useJade ? 0 : this.getExpandCost(expandCount);
    const expandCarbonCost = useJade ? 0 : this.getExpandCarbonCost(expandCount);
    const expandJadeCost = useJade ? FARM_EXPAND_JADE_COST : 0;

    return {
      level: farm.level,
      exp: farm.exp,
      nextLevelExp: this.getLevelUpExp(farm.level),
      plotCount: farm.plotCount,
      plots: farm.plots,
      availableHerbs,
      canExpand,
      expandCost,
      expandCarbonCost,
      expandJadeCost,
    };
  }

  /**
   * 种植草药（支持批量）
   */
  async plantHerbs(characterId: mongoose.Types.ObjectId, plantings: { plotIndex: number; herbId: string }[]) {
    return withLock(`farm:${characterId}`, async () => {
    const farm = await Farm.findOne({ characterId });
    if (!farm) throw new AppError(2004, '角色不存在');

    const availableHerbs = this.getAvailableHerbs(farm.level);

    for (const p of plantings) {
      // 校验地块索引
      if (p.plotIndex < 0 || p.plotIndex >= farm.plotCount) {
        throw new AppError(9001, `地块 #${p.plotIndex} 不存在`);
      }

      const plot = farm.plots.find(pl => pl.index === p.plotIndex);
      if (!plot) throw new AppError(9001, `地块 #${p.plotIndex} 不存在`);

      // 校验地块为空
      if (plot.herbId !== null && plot.plantedAt !== null) {
        throw new AppError(9001, `地块 #${p.plotIndex} 已种植`);
      }

      // 校验草药存在且已解锁
      const herb = availableHerbs.find(h => h.id === p.herbId);
      if (!herb) {
        throw new AppError(9001, `草药 ${p.herbId} 未解锁或不存在`);
      }

      plot.herbId = p.herbId;
      plot.plantedAt = new Date();
    }

    farm.markModified('plots');
    await farm.save();

    return { plots: farm.plots };
    });
  }

  /**
   * 收获草药（批量）
   */
  async harvestHerbs(characterId: mongoose.Types.ObjectId, plotIndices: number[]) {
    const farm = await Farm.findOne({ characterId });
    if (!farm) throw new AppError(2004, '角色不存在');

    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    return withLock(`farm:${characterId}`, async () => {
    let totalExp = 0;
    const herbCount: Record<string, number> = {};
    const now = Date.now();

    const indicesToHarvest = plotIndices.length > 0
      ? plotIndices
      : farm.plots.filter(p => p.herbId !== null && p.plantedAt !== null).map(p => p.index);

    // 预检查：指定地块是否有成熟作物
    let anyReady = false;
    for (const idx of indicesToHarvest) {
      const plot = farm.plots.find(p => p.index === idx);
      if (!plot || !plot.herbId || !plot.plantedAt) continue;
      const herb = FARM_HERBS.find(h => h.id === plot.herbId);
      if (!herb) continue;
      if ((now - plot.plantedAt.getTime()) / 1000 >= herb.growthTime) {
        anyReady = true;
        break;
      }
    }
    if (!anyReady && indicesToHarvest.length > 0) {
      throw new AppError(9001, '作物尚未成熟');
    }

    // Pre-check bag capacity: count new unique herb types that will be added
    const readyNewTypes = new Set<string>();
    for (const idx of indicesToHarvest) {
      const plot = farm.plots.find(p => p.index === idx);
      if (!plot || !plot.herbId || !plot.plantedAt) continue;
      const herb = FARM_HERBS.find(h => h.id === plot.herbId);
      if (!herb) continue;
      if ((now - plot.plantedAt.getTime()) / 1000 < herb.growthTime) continue;
      if (!character.materialInventory?.has(herb.name)) {
        readyNewTypes.add(herb.name);
      }
    }
    if (readyNewTypes.size > 0) {
      await bagService.ensureBagSpace(characterId, readyNewTypes.size);
    }

    // Load skill tree for farm yield bonus
    const skillAlloc = await skillTreeService.loadAllocations(characterId);
    const farmYieldMult = skillTreeService.getFarmYieldBonus(skillAlloc);
    const extraChance = farmYieldMult - 1; // extra yield probability

    for (const idx of indicesToHarvest) {
      const plot = farm.plots.find(p => p.index === idx);
      if (!plot || !plot.herbId || !plot.plantedAt) continue;

      const herb = FARM_HERBS.find(h => h.id === plot.herbId);
      if (!herb) continue;

      const elapsed = (now - plot.plantedAt.getTime()) / 1000;
      if (elapsed < herb.growthTime) continue;

      // 收获
      totalExp += herb.expReward;
      const qty = Math.random() < extraChance ? 2 : 1;
      herbCount[herb.name] = (herbCount[herb.name] || 0) + qty;

      // 存入材料背包
      const currentQty = character.materialInventory?.get(herb.name) || 0;
      character.materialInventory.set(herb.name, currentQty + qty);

      // 清空地
      plot.herbId = null;
      plot.plantedAt = null;
    }

    character.markModified('materialInventory');
    await character.save();

    // 增加农场经验并检查升级
    farm.exp += totalExp;
    let leveledUp = false;
    while (farm.level < 30) {
      const needed = this.getLevelUpExp(farm.level);
      if (farm.exp >= needed) {
        farm.exp -= needed;
        farm.level++;
        leveledUp = true;
      } else {
        break;
      }
    }

    farm.markModified('plots');
    await farm.save();

    // 成就追踪：收获次数和稀有草药
    try {
      const harvestCount = indicesToHarvest.length;
      if (harvestCount > 0) {
        await achievementService.updateProgress(characterId.toString(), 'farm_harvest', harvestCount);
      }
      // 检查是否有彩色品质草药
      for (const herbName of Object.keys(herbCount)) {
        const herb = FARM_HERBS.find(h => h.name === herbName);
        if (herb && herb.rarity >= 6) {
          await achievementService.updateProgress(characterId.toString(), 'farm_rare_herb', 0, {
            herbRarity: herb.rarity,
          });
          break;
        }
      }
    } catch (e) {
      console.error('[Achievement] Failed to update farm progress:', e);
    }

    // 如果升级了，重新计算可种植草药
    const availableHerbs = leveledUp ? this.getAvailableHerbs(farm.level) : undefined;

    // 每日任务：灵田收获
    questService.reportProgress(characterId.toString(), 'daily_harvest', indicesToHarvest.length).catch(() => {});

    return {
      plots: farm.plots,
      expGained: totalExp,
      leveledUp,
      newLevel: farm.level,
      farmExp: farm.exp,
      nextLevelExp: this.getLevelUpExp(farm.level),
      harvests: Object.entries(herbCount).map(([herbName, count]) => ({ herbName, count })),
      availableHerbs,
    };
    });
  }

  /**
   * 浇灌灵泉 - 消耗1个灵泉，所有种植中的草药缩短10分钟
   */
  async irrigate(characterId: mongoose.Types.ObjectId) {
    return withLock(`farm-irrigate:${characterId}`, async () => {
    const farm = await Farm.findOne({ characterId });
    if (!farm) throw new AppError(2004, '角色不存在');

    // 检查是否有种植中的草药
    const growingPlots = farm.plots.filter(p => p.herbId !== null && p.plantedAt !== null);
    if (growingPlots.length === 0) {
      throw new AppError(9001, '没有种植中的草药');
    }

    // 原子扣减灵泉 — 先检查后扣
    const result = await Character.findOneAndUpdate(
      { _id: characterId, 'pillInventory.灵泉': { $gte: 1 } },
      { $inc: { 'pillInventory.灵泉': -1 } },
      { new: true },
    );
    if (!result) throw new AppError(9001, '灵泉不足');

    // 清理零值
    if (result.pillInventory?.get('灵泉') === 0) {
      result.pillInventory.delete('灵泉');
      result.markModified('pillInventory');
      await result.save();
    }

    // 每个种植中的地块缩减10分钟（600000毫秒）
    const REDUCE_MS = 10 * 60 * 1000;
    for (const plot of growingPlots) {
      if (plot.plantedAt) {
        plot.plantedAt = new Date(plot.plantedAt.getTime() - REDUCE_MS);
      }
    }

    farm.markModified('plots');
    await farm.save();

    return { plots: farm.plots };
    });
  }

  /**
   * 扩地
   */
  async expandLand(characterId: mongoose.Types.ObjectId) {
    return withLock(`farm-expand:${characterId}`, async () => {
    const farm = await Farm.findOne({ characterId });
    if (!farm) throw new AppError(2004, '角色不存在');
    if (farm.plotCount >= FARM_MAX_PLOTS) {
      throw new AppError(9001, '地块已达上限');
    }

    const expandCount = farm.plotCount - FARM_INITIAL_PLOTS;
    const useJade = farm.plotCount >= FARM_EXPAND_JADE_THRESHOLD;

    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    if (useJade) {
      const jadeCost = FARM_EXPAND_JADE_COST;
      if ((character.jade || 0) < jadeCost) {
        throw new AppError(9001, `仙玉不足，需要 ${jadeCost} 仙玉`);
      }
      character.jade = (character.jade || 0) - jadeCost;

      await character.save();

      // 新增地块
      const newIndex = farm.plotCount;
      farm.plots.push({ index: newIndex, herbId: null, plantedAt: null } as any);
      farm.plotCount = newIndex + 1;

      farm.markModified('plots');
      await farm.save();

      return {
        plotCount: farm.plotCount,
        jade: character.jade,
        jadeCost,
        expandType: 'jade' as const,
      };
    }

    const cost = this.getExpandCost(expandCount);
    const carbonCost = this.getExpandCarbonCost(expandCount);

    if (character.spiritStones < cost) {
      throw new AppError(9001, `灵石不足，需要 ${cost} 灵石`);
    }
    if ((character.carbon || 0) < carbonCost) {
      throw new AppError(9001, `灵铁不足，需要 ${carbonCost} 灵铁，当前拥有 ${character.carbon || 0}`);
    }

    character.spiritStones -= cost;
    character.carbon = (character.carbon || 0) - carbonCost;
    await character.save();

    // 新增地块
    const newIndex = farm.plotCount;
    farm.plots.push({ index: newIndex, herbId: null, plantedAt: null } as any);
    farm.plotCount = newIndex + 1;

    farm.markModified('plots');
    await farm.save();

    return {
      plotCount: farm.plotCount,
      spiritStones: character.spiritStones,
      carbon: character.carbon,
      cost,
      carbonCost,
      expandType: 'normal' as const,
    };
    });
  }

  /**
   * 获取可种植的草药列表（根据农场等级）
   */
  getAvailableHerbs(farmLevel: number): FarmHerbConfig[] {
    let maxRarity = 0;
    for (const unlock of FARM_LEVEL_UNLOCKS) {
      if (farmLevel >= unlock.level) {
        maxRarity = unlock.rarity;
      } else {
        break;
      }
    }
    return FARM_HERBS.filter(h => h.rarity <= maxRarity);
  }

  /**
   * 获取升级所需经验
   */
  private getLevelUpExp(level: number): number {
    return FARM_EXP_BASE + level * FARM_EXP_INCREMENT;
  }

  /**
   * 获取扩地费用
   */
  private getExpandCost(expandCount: number): number {
    const cost = FARM_EXPAND_BASE_COST + expandCount * FARM_EXPAND_COST_INCREMENT;
    return Math.min(cost, FARM_EXPAND_MAX_COST);
  }
  /**
   * 获取扩地灵铁消耗
   */
  private getExpandCarbonCost(expandCount: number): number {
    const cost = FARM_EXPAND_CARBON_BASE_COST + expandCount * FARM_EXPAND_CARBON_COST_INCREMENT;
    return Math.min(cost, FARM_EXPAND_CARBON_MAX_COST);
  }
}

export const farmService = new FarmService();
