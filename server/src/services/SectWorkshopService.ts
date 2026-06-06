import mongoose from 'mongoose';
import {
  Sect, ISect,
  SectMember, ISectMember,
  SectLog,
  Character,
  Equipment,
  Skill,
} from '../models';
import { AppError } from '../middleware';
import { ENCHANT_MATERIALS, ENCHANT_MATERIAL_MAP, SKILL_RARITIES } from '../types/game';
import { sectService } from './SectService';
import { questService } from './QuestService';
import { withLock } from '../utils';

const WORKSHOP_FACILITIES = ['decomposition', 'synthesis', 'enhance', 'enchant'] as const;
type WorkshopFacility = typeof WORKSHOP_FACILITIES[number];

const FACILITY_NAMES: Record<WorkshopFacility, string> = {
  decomposition: '化灵台',
  synthesis: '凝宝坛',
  enhance: '淬灵鼎',
  enchant: '绘符案',
};

/** 装备分解灵铁基数（品质→基础灵铁值） */
const DECOMPOSE_VALUES: Record<string, number> = {
  '白色': 1, '绿色': 3, '蓝色': 8, '紫色': 20,
  '金色': 50, '红色': 120, '彩色': 300,
};

/** 淬灵鼎强化灵铁消耗倍率（品质越高消耗越大） */
const ENHANCE_COST_MULTIPLIERS: Record<string, number> = {
  '白色': 5, '绿色': 10, '蓝色': 20, '紫色': 40,
  '金色': 80, '红色': 150, '彩色': 300,
};

/** 化灵台等级加成：每级+20%分解材料 */
function getDecomposeMultiplier(level: number): number {
  return 1 + (level - 1) * 0.2;
}

/** 凝宝坛：合成成功率基础 + 每级加成 */
function getSynthesisBaseRate(): number {
  return 0.4; // 基础40%
}
function getSynthesisLevelBonus(level: number): number {
  return 0.03; // 每级+3%
}

/** 淬灵鼎：强化成功率（随装备当前强化等级递减）
 *  +0→+1 ~ +4→+5 为 100%
 *  +5→+6 起逐级递减：baseRate = max(1%, 55% - (level-5) × 5%)
 *  淬灵鼎等级每级 +3%，最高叠加到 100%
 */
function getEnhanceSuccessRate(currentEnhanceLevel: number, workshopLevel: number): number {
  if (currentEnhanceLevel < 5) return 1.0;
  const baseRate = Math.max(0.01, 0.55 - (currentEnhanceLevel - 5) * 0.05);
  const workshopBonus = (workshopLevel - 1) * 0.03;
  return Math.min(baseRate + workshopBonus, 1.0);
}

/** 品质名称→索引 */
const QUALITY_INDEX: Record<string, number> = {
  '白色': 0, '绿色': 1, '蓝色': 2, '紫色': 3, '金色': 4, '红色': 5, '彩色': 6,
};
const INDEX_QUALITY = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色'];

class SectWorkshopService {
  // ─── 获取工坊信息 ────────────────────────────────
  async getWorkshopInfo(sectId: mongoose.Types.ObjectId, characterId: mongoose.Types.ObjectId) {
    const { sect, member } = await this.getSectAndMember(sectId, characterId);
    return {
      workshop: sect.workshop,
      sectLevel: sect.level,
      memberRole: member.role,
    };
  }

  // ─── 宗主设置工坊价格 ────────────────────────────
  async setPrice(sectId: mongoose.Types.ObjectId, characterId: mongoose.Types.ObjectId, facility: string, price: number) {
    const { sect } = await this.getSectAndMember(sectId, characterId);
    if (sect.leaderId.toString() !== characterId.toString()) {
      throw new AppError(9006, '仅宗主可设置工坊价格');
    }
    if (!WORKSHOP_FACILITIES.includes(facility as WorkshopFacility)) {
      throw new AppError(1005, '无效的工坊设施');
    }
    if (price < 0 || price > 100000) throw new AppError(1005, '价格需在0-100000之间');

    await Sect.findByIdAndUpdate(sectId, {
      $set: { [`workshop.${facility}.price`]: price },
    });

    return { facility, price };
  }

  // ─── 宗主升级工坊设施 ────────────────────────────
  async upgradeFacility(sectId: mongoose.Types.ObjectId, characterId: mongoose.Types.ObjectId, facility: string, operatorName: string) {
    const { sect } = await this.getSectAndMember(sectId, characterId);
    if (sect.leaderId.toString() !== characterId.toString()) {
      throw new AppError(9006, '仅宗主可升级工坊设施');
    }
    if (!WORKSHOP_FACILITIES.includes(facility as WorkshopFacility)) {
      throw new AppError(1005, '无效的工坊设施');
    }

    const currentLevel = (sect.workshop as any)[facility].level;
    if (currentLevel >= 10) throw new AppError(9003, '设施已达最大等级');
    if (currentLevel >= sect.level) throw new AppError(9005, '宗门等级不足，无法继续升级设施');

    const cost = currentLevel * 5000 + 5000;
    if (sect.spiritStones < cost) throw new AppError(9005, `需要 ${cost} 灵石`);

    await Sect.findByIdAndUpdate(sectId, {
      $inc: { [`workshop.${facility}.level`]: 1, spiritStones: -cost },
    });

    await this.addLog(sectId, 'workshopUpgrade', operatorName, '',
      `${operatorName} 将${FACILITY_NAMES[facility as WorkshopFacility] || facility}升级到 ${currentLevel + 1} 级`);

    return { facility, level: currentLevel + 1, cost };
  }

  // ═══════════════════════════════════════════════════
  // 化灵台 - 分解装备
  // ═══════════════════════════════════════════════════
  async decompose(sectId: mongoose.Types.ObjectId, characterId: mongoose.Types.ObjectId, equipmentIds: string[]) {
    return withLock(`workshop-decompose:${characterId}`, async () => {
    const { sect, member } = await this.getSectAndMember(sectId, characterId);
    const deconLevel = sect.workshop.decomposition.level;
    const price = sect.workshop.decomposition.price;

    if (equipmentIds.length === 0) throw new AppError(1005, '请选择要分解的装备');

    // 先检查装备存在性，再扣费（避免扣费后装备不存在导致灵石损失）
    const objectIds = equipmentIds.map(id => new mongoose.Types.ObjectId(id));
    const items = await Equipment.find({ _id: { $in: objectIds }, characterId, isEquipped: false, locked: { $ne: true } });
    if (items.length === 0) throw new AppError(4001, '装备不存在或已装备');

    // 扣使用费（原子操作，检查余额）
    if (price > 0) {
      const deducted = await Character.findOneAndUpdate(
        { _id: characterId, spiritStones: { $gte: price } },
        { $inc: { spiritStones: -price } },
        { new: true },
      );
      if (!deducted) throw new AppError(9016, `灵石不足，使用化灵台需要 ${price} 灵石`);
      await Sect.findByIdAndUpdate(sectId, { $inc: { spiritStones: price } });
    }

    const multiplier = getDecomposeMultiplier(deconLevel);
    let totalIron = 0;
    const decomposed: { name: string; iron: number }[] = [];

    for (const item of items) {
      const baseIron = DECOMPOSE_VALUES[item.quality] || 1;
      const iron = Math.floor(baseIron * multiplier);
      totalIron += iron;
      decomposed.push({ name: item.slotName, iron });
    }

    await Equipment.deleteMany({ _id: { $in: items.map(i => i._id) } });

    // 原子加灵铁到角色
    await Character.findByIdAndUpdate(characterId, { $inc: { carbon: totalIron } });

    await this.addLog(sectId, 'decompose', member.characterId.toString(), '',
      `在化灵台分解了 ${items.length} 件装备，获得 ${totalIron} 灵铁`);

    return {
      decomposed: items.length,
      obtainedIron: totalIron,
      cost: price,
      details: decomposed,
    };
    });
  }

  // ═══════════════════════════════════════════════════
  // 凝宝坛 - 合成功法
  // ═══════════════════════════════════════════════════
  async synthesize(sectId: mongoose.Types.ObjectId, characterId: mongoose.Types.ObjectId, skillIds: string[]) {
    return withLock(`workshop-synthesize:${characterId}`, async () => {
    const { sect, member } = await this.getSectAndMember(sectId, characterId);
    const synthLevel = sect.workshop.synthesis.level;
    const price = sect.workshop.synthesis.price;

    if (skillIds.length !== 5) throw new AppError(1005, '需要5个同稀有度的功法进行合成');

    // 验证5个功法（过滤已锁定的）
    const skillObjIds = skillIds.map(id => new mongoose.Types.ObjectId(id));
    const skills = await Skill.find({ _id: { $in: skillObjIds }, characterId, locked: { $ne: true } });

    if (skills.length !== 5) throw new AppError(4001, '部分功法不存在或已被锁定');

    // 检查是否有已装备的功法
    const char = await Character.findById(characterId);
    if (char?.equippedSkills?.length) {
      const equippedSet = new Set(char.equippedSkills.map((id: any) => id.toString()));
      for (const s of skills) {
        if (equippedSet.has(s._id.toString())) {
          throw new AppError(4001, `「${s.skillName}」已装备，请先卸下`);
        }
      }
    }

    // 检查稀有度是否相同
    const firstRarity = skills[0].rarity;
    for (const s of skills) {
      if (s.rarity !== firstRarity) throw new AppError(4001, '所有功法必须为同一稀有度');
    }

    const currentQualityIndex = QUALITY_INDEX[firstRarity];
    if (currentQualityIndex === undefined) throw new AppError(4001, '无效的功法稀有度');
    if (currentQualityIndex >= 5) throw new AppError(4001, '红色及以上稀有度无法继续合成');

    const targetQuality = INDEX_QUALITY[currentQualityIndex + 1];

    // 原子扣使用费（先验证余额再扣费，避免扣费失败后功法已删）
    if (price > 0) {
      const deducted = await Character.findOneAndUpdate(
        { _id: characterId, spiritStones: { $gte: price } },
        { $inc: { spiritStones: -price } },
        { new: true },
      );
      if (!deducted) throw new AppError(9016, `灵石不足，使用凝宝坛需要 ${price} 灵石`);
      await Sect.findByIdAndUpdate(sectId, { $inc: { spiritStones: price } });
    }

    // 先计算成功与否，再消耗功法（确保无论成功/失败功法都正确处理）
    const successRate = getSynthesisBaseRate() + getSynthesisLevelBonus(synthLevel);
    const roll = Math.random();
    const success = roll < successRate;

    // 消耗5个功法（无论成功失败都消耗）
    await Skill.deleteMany({ _id: { $in: skills.map(s => s._id) } });

    if (success) {
      // 从5个中随机选一个作为目标功法
      const targetSkill = skills[Math.floor(Math.random() * skills.length)];
      // 给1本高稀有度的功法（upsert 防重复键冲突）
      await Skill.findOneAndUpdate(
        { characterId, skillId: targetSkill.skillId, rarity: targetQuality },
        {
          $inc: { quantity: 1 },
          $setOnInsert: { skillName: targetSkill.skillName },
        },
        { upsert: true },
      );

      await this.addLog(sectId, 'synthesize', member.characterId.toString(), '',
        `在凝宝坛合成成功，获得${targetQuality}功法「${targetSkill.skillName}」`);

      return {
        success: true,
        skillName: targetSkill.skillName,
        skillRarity: targetQuality,
        cost: price,
      };
    } else {
      // 失败 - 所有功法消失
      await this.addLog(sectId, 'synthesize', member.characterId.toString(), '',
        '在凝宝坛合成失败');

      return {
        success: false,
        skillName: null,
        skillRarity: null,
        cost: price,
      };
    }
    });
  }

  /** 一键合成：对勾选的功法按稀有度分组批量合成 */
  async batchSynthesize(sectId: mongoose.Types.ObjectId, characterId: mongoose.Types.ObjectId, skillIds: string[]) {
    return withLock(`workshop-synthesize:${characterId}`, async () => {
    const { sect, member } = await this.getSectAndMember(sectId, characterId);
    const synthLevel = sect.workshop.synthesis.level;
    const price = sect.workshop.synthesis.price;

    if (skillIds.length === 0) throw new AppError(1005, '请选择要合成的功法');

    // 获取选中的功法（过滤已锁定的）
    const objIds = skillIds.map(id => new mongoose.Types.ObjectId(id));
    const selectedSkills = await Skill.find({ _id: { $in: objIds }, characterId, locked: { $ne: true } });
    if (selectedSkills.length === 0) throw new AppError(4001, '功法不存在或已被锁定');

    // 检查是否有已装备的功法
    const batchChar = await Character.findById(characterId);
    if (batchChar?.equippedSkills?.length) {
      const equippedSet = new Set(batchChar.equippedSkills.map((id: any) => id.toString()));
      for (const s of selectedSkills) {
        if (equippedSet.has(s._id.toString())) {
          throw new AppError(4001, `「${s.skillName}」已装备，请先卸下`);
        }
      }
    }

    // 按稀有度分组
    const byRarity: Record<string, typeof selectedSkills> = {};
    for (const s of selectedSkills) {
      if (!byRarity[s.rarity]) byRarity[s.rarity] = [];
      byRarity[s.rarity].push(s);
    }

    const results: { rarity: string; targetRarity: string; batches: number; success: number; fail: number; skillNames: string[] }[] = [];
    let totalCost = 0;
    let totalSuccess = 0;
    let totalFail = 0;

    for (const rarity of Object.keys(byRarity)) {
      const pool = byRarity[rarity];
      const qi = QUALITY_INDEX[rarity];
      if (qi === undefined || qi >= 5) continue;
      const groups = Math.floor(pool.length / 5);
      if (groups === 0) continue;

      const targetRarity = INDEX_QUALITY[qi + 1];
      let successCount = 0;
      let failCount = 0;
      const skillNames: string[] = [];

      // 原子预扣总费用（避免循环中逐次扣费产生竞态）
      if (price > 0) {
        const totalPrice = price * groups;
        const deducted = await Character.findOneAndUpdate(
          { _id: characterId, spiritStones: { $gte: totalPrice } },
          { $inc: { spiritStones: -totalPrice } },
          { new: true },
        );
        if (!deducted) throw new AppError(9016, `灵石不足，一键合成需要 ${totalPrice} 灵石`);
        await Sect.findByIdAndUpdate(sectId, { $inc: { spiritStones: totalPrice } });
        totalCost += totalPrice;
      }

      for (let g = 0; g < groups; g++) {
        const batch = pool.slice(g * 5, (g + 1) * 5);

        // 消耗
        await Skill.deleteMany({ _id: { $in: batch.map(s => s._id) } });

        const successRate = getSynthesisBaseRate() + getSynthesisLevelBonus(synthLevel);
        if (Math.random() < successRate) {
          const targetSkill = batch[Math.floor(Math.random() * batch.length)];
          await Skill.findOneAndUpdate(
            { characterId, skillId: targetSkill.skillId, rarity: targetRarity },
            { $inc: { quantity: 1 }, $setOnInsert: { skillName: targetSkill.skillName } },
            { upsert: true },
          );
          successCount++;
          skillNames.push(targetSkill.skillName);
        } else {
          failCount++;
        }
      }

      results.push({ rarity, targetRarity, batches: groups, success: successCount, fail: failCount, skillNames });
      totalSuccess += successCount;
      totalFail += failCount;
    }

    if (totalSuccess === 0 && totalFail === 0) {
      throw new AppError(4001, '选中的功法不足5本同稀有度，无法合成');
    }

    await this.addLog(sectId, 'batchSynthesize', member.characterId.toString(), '',
      `在凝宝坛一键合成 ${totalSuccess + totalFail} 次，成功 ${totalSuccess} 次`);

    return { results, totalSuccess, totalFail, totalCost };
    });
  }

  // ═══════════════════════════════════════════════════
  // 淬灵鼎 - 强化装备（不掉级）
  // ═══════════════════════════════════════════════════
  async enhance(sectId: mongoose.Types.ObjectId, characterId: mongoose.Types.ObjectId, equipmentId: string) {
    return withLock(`workshop-enhance:${characterId}:${equipmentId}`, async () => {
    const { sect, member } = await this.getSectAndMember(sectId, characterId);
    const enhanceLevel = sect.workshop.enhance.level;
    const price = sect.workshop.enhance.price;

    const equip = await Equipment.findOne({ _id: equipmentId, characterId });
    if (!equip) throw new AppError(4001, '装备不存在');

    if (equip.enhanceLevel >= 20) throw new AppError(4001, '装备已达最高强化等级');

    // 消耗灵铁（品质越高消耗越大）
    const costMultiplier = ENHANCE_COST_MULTIPLIERS[equip.quality] || 10;
    const ironCost = (equip.enhanceLevel + 1) * costMultiplier;

    // 原子扣使用费 + 灵铁（确保不会先扣费后检查失败导致灵石损失）
    if (price > 0) {
      const deducted = await Character.findOneAndUpdate(
        { _id: characterId, spiritStones: { $gte: price }, carbon: { $gte: ironCost } },
        { $inc: { spiritStones: -price, carbon: -ironCost } },
        { new: true },
      );
      if (!deducted) {
        // 细化错误信息
        const char = await Character.findById(characterId);
        if (!char) throw new AppError(2004, '角色不存在');
        if (char.spiritStones < price) throw new AppError(9016, `灵石不足，使用淬灵鼎需要 ${price} 灵石`);
        if ((char.carbon || 0) < ironCost) throw new AppError(4001, `灵铁不足，需要 ${ironCost} 灵铁`);
        throw new AppError(4001, '资源不足');
      }
      await Sect.findByIdAndUpdate(sectId, { $inc: { spiritStones: price } });
    } else {
      // 仅扣灵铁
      const deducted = await Character.findOneAndUpdate(
        { _id: characterId, carbon: { $gte: ironCost } },
        { $inc: { carbon: -ironCost } },
        { new: true },
      );
      if (!deducted) throw new AppError(4001, `灵铁不足，需要 ${ironCost} 灵铁`);
    }

    // 计算成功率：按装备当前强化等级 + 淬灵鼎等级加成
    const successRate = getEnhanceSuccessRate(equip.enhanceLevel, enhanceLevel);

    const roll = Math.random();
    const success = roll < successRate;

    if (success) {
      await Equipment.findByIdAndUpdate(equipmentId, { $inc: { enhanceLevel: 1 } });
      // 宗门每日任务：装备淬炼
      sectService.updateMissionProgress(characterId, 'daily', 5, 1).catch(() => {});
      // 每周任务：强化达人
      questService.reportProgress(characterId.toString(), 'weekly_enhance', 1).catch(() => {});
    }
    // 失败不掉级，灵铁已扣

    return {
      success,
      enhanceLevel: equip.enhanceLevel + (success ? 1 : 0),
      ironCost,
      cost: price,
      rate: Math.round(successRate * 100),
    };
    });
  }

  // ═══════════════════════════════════════════════════
  // 绘符案 - 附魔装备
  // ═══════════════════════════════════════════════════
  /** 获取附魔材料列表（角色的背包材料） */
  async getEnchantMaterials(characterId: mongoose.Types.ObjectId) {
    const char = await Character.findById(characterId);
    if (!char) throw new AppError(2004, '角色不存在');

    const materials: { name: string; quantity: number; config: typeof ENCHANT_MATERIALS[0] | undefined }[] = [];
    const materialNames = ENCHANT_MATERIALS.map(m => m.materialName);

    for (const matName of materialNames) {
      const qty = char.materialInventory?.get(matName) || 0;
      if (qty > 0) {
        const config = ENCHANT_MATERIAL_MAP[matName];
        materials.push({ name: matName, quantity: qty, config });
      }
    }

    return { materials };
  }

  /** 附魔操作 */
  async enchant(sectId: mongoose.Types.ObjectId, characterId: mongoose.Types.ObjectId, equipmentId: string, materialName: string) {
    return withLock(`workshop-enchant:${characterId}:${equipmentId}`, async () => {
    const { sect, member } = await this.getSectAndMember(sectId, characterId);
    const price = sect.workshop.enchant.price;

    const materialConfig = ENCHANT_MATERIAL_MAP[materialName];
    if (!materialConfig) throw new AppError(1005, '无效的附魔材料');

    const equip = await Equipment.findOne({ _id: equipmentId, characterId });
    if (!equip) throw new AppError(4001, '装备不存在');

    // 原子扣使用费 + 消耗材料（一个操作完成，防止扣费后材料不足或材料消耗后灵石不足）
    if (price > 0) {
      const deducted = await Character.findOneAndUpdate(
        { _id: characterId, spiritStones: { $gte: price }, [`materialInventory.${materialName}`]: { $gte: 1 } },
        { $inc: { spiritStones: -price, [`materialInventory.${materialName}`]: -1 } },
        { new: true },
      );
      if (!deducted) {
        const char = await Character.findById(characterId);
        if (!char) throw new AppError(2004, '角色不存在');
        if (char.spiritStones < price) throw new AppError(9016, `灵石不足，使用绘符案需要 ${price} 灵石`);
        const qty = char.materialInventory?.get(materialName) || 0;
        if (qty < 1) throw new AppError(4001, `没有 ${materialName}`);
        throw new AppError(4001, '资源不足');
      }
      // 清理零值材料
      if ((deducted.materialInventory?.get(materialName) || 0) <= 0) {
        deducted.materialInventory!.delete(materialName);
        deducted.markModified('materialInventory');
        await deducted.save();
      }
      await Sect.findByIdAndUpdate(sectId, { $inc: { spiritStones: price } });
    } else {
      // 仅扣材料（原子操作）
      const deducted = await Character.findOneAndUpdate(
        { _id: characterId, [`materialInventory.${materialName}`]: { $gte: 1 } },
        { $inc: { [`materialInventory.${materialName}`]: -1 } },
        { new: true },
      );
      if (!deducted) throw new AppError(4001, `没有 ${materialName}`);
      // 清理零值材料
      if ((deducted.materialInventory?.get(materialName) || 0) <= 0) {
        deducted.materialInventory!.delete(materialName);
        deducted.markModified('materialInventory');
        await deducted.save();
      }
    }

    // 构建附魔属性 - 清除旧附魔（兼容旧数据可能在 affixes 中的情况）
    const cleanAffixes = equip.affixes.filter(a => !a.type.startsWith('enchant_'));

    // 存入独立的 enchant 字段，不再混入 affixes
    await Equipment.findByIdAndUpdate(equipmentId, {
      affixes: cleanAffixes,
      enchant: {
        type: materialConfig.effectType,
        value: materialConfig.effectValue,
        label: materialConfig.effectLabel,
      },
    });

    await this.addLog(sectId, 'enchant', member.characterId.toString(), '',
      `在绘符案为装备附魔${materialConfig.effectLabel}`);

    return {
      equipmentName: equip.slotName,
      materialName,
      effectLabel: materialConfig.effectLabel,
    };
    });
  }

  // ─── Helpers ───────────────────────────────────
  private async getSectAndMember(sectId: mongoose.Types.ObjectId, characterId: mongoose.Types.ObjectId) {
    const [sect, member] = await Promise.all([
      Sect.findById(sectId),
      SectMember.findOne({ sectId, characterId }),
    ]);
    if (!sect) throw new AppError(9002, '宗门不存在');
    if (!member) throw new AppError(9009, '未加入宗门');
    // 兼容老数据：workshop 字段缺失时补默认值
    if (!sect.workshop) sect.workshop = {} as any;
    const WS_DEFAULTS: Record<string, { level: number; price: number }> = {
      decomposition: { level: 1, price: 100 },
      synthesis: { level: 1, price: 200 },
      enhance: { level: 1, price: 300 },
      enchant: { level: 1, price: 500 },
    };
    for (const key of ['decomposition', 'synthesis', 'enhance', 'enchant'] as const) {
      if (!sect.workshop[key]) sect.workshop[key] = { ...WS_DEFAULTS[key] };
    }
    return { sect, member };
  }

  private async addLog(sectId: mongoose.Types.ObjectId, type: string, operatorName: string, targetName = '', detail = '') {
    await SectLog.create({ sectId, type, operatorName, targetName, detail });
    const count = await SectLog.countDocuments({ sectId });
    if (count > 100) {
      const oldest = await SectLog.find({ sectId }).sort({ createdAt: 1 }).limit(count - 100);
      if (oldest.length) {
        await SectLog.deleteMany({ _id: { $in: oldest.map(o => o._id) } });
      }
    }
  }
}

export const sectWorkshopService = new SectWorkshopService();
