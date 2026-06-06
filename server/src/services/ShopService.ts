import mongoose from 'mongoose';
import { DailyRecord, Skill, Character, Equipment } from '../models';
import { AppError } from '../middleware';
import { ALL_SKILLS, SKILL_ID_MAP, PILL_CONFIG, PILL_QUALITIES } from '../types/game';
import { sectService } from './SectService';
import { randomInt, withLock } from '../utils';

const CHINA_TZ_OFFSET = 8 * 60 * 60 * 1000;

function getChinaDateStr(): string {
  const now = Date.now() + CHINA_TZ_OFFSET;
  const china = new Date(now);
  const y = china.getUTCFullYear();
  const m = String(china.getUTCMonth() + 1).padStart(2, '0');
  const d = String(china.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export class ShopService {
  /**
   * Get free draw status
   */
  async getStatus(characterId: mongoose.Types.ObjectId) {
    const today = getChinaDateStr();
    const dailyRecord = await DailyRecord.findOne({ characterId, date: today });

    return {
      skillFreeAvailable: !dailyRecord?.freeDrawSkill,
      pillFreeAvailable: !dailyRecord?.freeDrawPill,
    };
  }

  /**
   * Draw a skill (free or paid using 功法残卷)
   */
  async drawSkill(characterId: mongoose.Types.ObjectId, paid: boolean = false) {
    if (paid) {
      // Paid draw: 原子扣减，条件不满足就不扣，无需回滚
      const result = await Character.findOneAndUpdate(
        { _id: characterId, 'pillInventory.功法残卷': { $gte: 1 } },
        { $inc: { 'pillInventory.功法残卷': -1 } },
        { new: true }
      );
      if (!result) throw new AppError(8002, '功法残卷不足');
      // 清理零值
      if (result.pillInventory?.get('功法残卷') === 0) {
        result.pillInventory.delete('功法残卷');
        result.markModified('pillInventory');
        await result.save();
      }

      // Paid draw with better quality odds
      return this.generateSkillDraw(characterId, false, true);
    }

    // Free draw — 加锁防止并发多次免费抽取
    return withLock(`shop-draw-skill:${characterId}`, async () => {
      const today = getChinaDateStr();
      // 原子标记已使用免费抽 — 防止并发重复抽取
      const updated = await DailyRecord.findOneAndUpdate(
        { characterId, date: today, freeDrawSkill: { $ne: true } },
        { $set: { freeDrawSkill: true } },
      );
      // 如果没有匹配记录，可能是当日记录不存在或已使用免费抽
      if (!updated) {
        let dailyRecord = await DailyRecord.findOne({ characterId, date: today });
        if (dailyRecord?.freeDrawSkill) {
          throw new AppError(8001, '免费抽取已用完，下次重置时间凌晨0点');
        }
        // 当日记录不存在，创建并标记
        await DailyRecord.findOneAndUpdate(
          { characterId, date: today },
          { $set: { freeDrawSkill: true } },
          { upsert: true },
        );
      }

      return this.generateSkillDraw(characterId, true, false);
    });
  }

  /**
   * Draw a pill (free or paid using 天机密令)
   */
  async drawPill(characterId: mongoose.Types.ObjectId, paid: boolean = false) {
    if (paid) {
      // Paid draw: 原子扣减，条件不满足就不扣，无需回滚
      const result = await Character.findOneAndUpdate(
        { _id: characterId, 'pillInventory.天机密令': { $gte: 1 } },
        { $inc: { 'pillInventory.天机密令': -1 } },
        { new: true }
      );
      if (!result) throw new AppError(8002, '天机密令不足');
      // 清理零值
      if (result.pillInventory?.get('天机密令') === 0) {
        result.pillInventory.delete('天机密令');
        result.markModified('pillInventory');
        await result.save();
      }

      return this.generatePillDraw(characterId, false);
    }

    // Free draw — 加锁防止并发多次免费抽取
    return withLock(`shop-draw-pill:${characterId}`, async () => {
      const today = getChinaDateStr();
      // 原子标记已使用免费抽 — 防止并发重复抽取
      const updated = await DailyRecord.findOneAndUpdate(
        { characterId, date: today, freeDrawPill: { $ne: true } },
        { $set: { freeDrawPill: true } },
      );
      if (!updated) {
        let dailyRecord = await DailyRecord.findOne({ characterId, date: today });
        if (dailyRecord?.freeDrawPill) {
          throw new AppError(8001, '免费抽取已用完，下次重置时间凌晨0点');
        }
        // 当日记录不存在，创建并标记
        await DailyRecord.findOneAndUpdate(
          { characterId, date: today },
          { $set: { freeDrawPill: true } },
          { upsert: true },
        );
      }

      return this.generatePillDraw(characterId, true);
    });
  }

  private async generateSkillDraw(characterId: mongoose.Types.ObjectId, isFree: boolean, isPaid: boolean = false) {
    const skillNames = Object.keys(ALL_SKILLS);
    const skillName = skillNames[randomInt(0, skillNames.length - 1)];

    let quality: string;
    const rand = Math.random();

    if (isPaid) {
      // 残卷抽取概率
      if (rand < 0.03) quality = '白色';
      else if (rand < 0.35) quality = '绿色';
      else if (rand < 0.64) quality = '蓝色';
      else if (rand < 0.84) quality = '紫色';
      else if (rand < 0.96) quality = '金色';
      else if (rand < 0.99) quality = '红色';
      else quality = '彩色';
    } else {
      // 免费抽取概率
      if (rand < 0.50) quality = '白色';
      else if (rand < 0.80) quality = '绿色';
      else if (rand < 0.94) quality = '蓝色';
      else quality = '紫色';
    }

    // Assign skill ID
    const skillId = SKILL_ID_MAP[skillName];
    if (!skillId) return null;

    // Atomically upsert skill quantity to prevent race conditions
    await Skill.findOneAndUpdate(
      { characterId, skillId, rarity: quality },
      { $inc: { quantity: 1 }, $setOnInsert: { skillName } },
      { upsert: true, new: true }
    );

    // 宗门每日任务：宝库抽取
    const char = await Character.findById(characterId).select('sectId');
    if (char?.sectId) {
      sectService.updateMissionProgress(characterId, 'daily', 8, 1).catch(() => {});
    }

    return {
      name: skillName,
      quality,
      quantity: 1,
      isFree,
      isPaid,
    };
  }

  private async generatePillDraw(characterId: mongoose.Types.ObjectId, isFree: boolean) {
    // 先按概率抽取品质
    let targetQuality: number;
    const rand = Math.random();
    if (isFree) {
      // 免费抽取概率
      if (rand < 0.40) targetQuality = 0;      // 白色
      else if (rand < 0.70) targetQuality = 1; // 绿色
      else if (rand < 0.88) targetQuality = 2; // 蓝色
      else targetQuality = 3;                   // 紫色
    } else {
      // 密令抽取概率
      if (rand < 0.03) targetQuality = 0;      // 白色
      else if (rand < 0.35) targetQuality = 1; // 绿色
      else if (rand < 0.64) targetQuality = 2; // 蓝色
      else if (rand < 0.84) targetQuality = 3; // 紫色
      else if (rand < 0.96) targetQuality = 4; // 金色
      else if (rand < 0.99) targetQuality = 5; // 红色
      else targetQuality = 6;                   // 彩色
    }

    // 从该品质的丹药池中随机选取一种
    const pillNames = Object.keys(PILL_CONFIG).filter(
      name => PILL_QUALITIES[name] === targetQuality
    );
    const pillName = pillNames[randomInt(0, pillNames.length - 1)];

    // Add pill to character's pillInventory — 原子 $inc 防止并发丢失写入
    // 先检查背包容量（仅新类型时需要）
    const character = await Character.findById(characterId);
    if (character) {
      if (!character.pillInventory?.has(pillName)) {
        const equipCount = await Equipment.countDocuments({ characterId, isEquipped: false });
        const skillCount = await Skill.countDocuments({ characterId });
        const usedSlots = equipCount + skillCount + (character.pillInventory?.size || 0) + (character.materialInventory?.size || 0);
        if (usedSlots >= character.bagCapacity) {
          throw new AppError(9001, '背包空间不足');
        }
      }
    }

    // 原子增加丹药数量
    const incKey = `pillInventory.${pillName}`;
    await Character.findByIdAndUpdate(characterId, { $inc: { [incKey]: 1 } });

    // 宗门每日任务：宝库抽取
    if (character?.sectId) {
      sectService.updateMissionProgress(characterId, 'daily', 8, 1).catch(() => {});
    }

    const QUALITY_NAMES = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色'];
    return {
      name: pillName,
      quality: QUALITY_NAMES[targetQuality],
      quantity: 1,
      isFree,
    };
  }
}

export const shopService = new ShopService();
