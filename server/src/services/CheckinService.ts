import mongoose from 'mongoose';
import { CheckinRecord, Character, Equipment, Skill } from '../models';
import { withLock } from '../utils';
import { AppError } from '../middleware';
import { questService } from './QuestService';
import {
  DAILY_CHECKIN_REWARDS,
  CHECKIN_TOTAL_DAYS,
  MAX_MAKEUP_PER_MONTH,
  getRewardByDay,
  calculateMakeupCost,
  CheckinReward,
} from '../data/dailyCheckin';
import { ALL_SKILLS, SKILL_ID_MAP, EQUIPMENT_SETS, EQUIPMENT_PIECE_NAMES, stripSetQuality } from '../types/game';
import { randomInt, randomAffixValue } from '../utils';

const ALL_SKILL_NAMES = Object.keys(ALL_SKILLS);
// China timezone offset (UTC+8) in milliseconds
const CHINA_TZ_OFFSET = 8 * 60 * 60 * 1000;

function getChinaDate(): { dateStr: string; day: number; month: string } {
  const now = new Date();
  const china = new Date(now.getTime() + CHINA_TZ_OFFSET);
  const y = china.getUTCFullYear();
  const m = String(china.getUTCMonth() + 1).padStart(2, '0');
  const d = String(china.getUTCDate()).padStart(2, '0');
  return {
    dateStr: `${y}-${m}-${d}`,
    day: china.getUTCDate(),
    month: `${y}-${m}`,
  };
}

export class CheckinService {
  /**
   * Get current month's check-in status
   */
  async getStatus(characterId: mongoose.Types.ObjectId) {
    const month = this.getCurrentMonth();
    const isFirstEver = !(await CheckinRecord.exists({ characterId }));
    let record = await CheckinRecord.findOne({ characterId, month });

    if (!record) {
      // Return empty status for new month
      const days = Array.from({ length: CHECKIN_TOTAL_DAYS }, (_, i) => ({
        day: i + 1,
        rewarded: false,
        makeup: false,
      }));
      return {
        month,
        records: days,
        currentStreak: 0,
        totalDays: 0,
        makeupCount: 0,
        canSignIn: true,
        signedToday: false,
        isFirstEver,
      };
    }

    const { dateStr: today } = getChinaDate();
    const signedToday = record.lastSignInDate === today;

    return {
      month: record.month,
      records: record.records,
      currentStreak: record.currentStreak,
      totalDays: record.totalDays,
      makeupCount: record.makeupCount,
      canSignIn: !signedToday,
      signedToday,
      isFirstEver,
    };
  }

  /**
   * Daily sign-in — always signs in for TODAY's calendar day
   */
  async sign(characterId: mongoose.Types.ObjectId) {
    return withLock(`checkin-sign:${characterId}`, async () => {
    const month = this.getCurrentMonth();
    const { dateStr: today, day: todayDay } = getChinaDate();
    const yesterdayTs = Date.now() + CHINA_TZ_OFFSET - 86400000;
    const yesterdayDate = new Date(yesterdayTs);
    const yesterday = `${yesterdayDate.getUTCFullYear()}-${String(yesterdayDate.getUTCMonth() + 1).padStart(2, '0')}-${String(yesterdayDate.getUTCDate()).padStart(2, '0')}`;

    if (todayDay > CHECKIN_TOTAL_DAYS) {
      throw new AppError(9601, '本月签到已结束，下月再来');
    }

    let record = await CheckinRecord.findOne({ characterId, month });

    // Initialize new month record
    if (!record) {
      const days = Array.from({ length: CHECKIN_TOTAL_DAYS }, (_, i) => ({
        day: i + 1,
        rewarded: false,
        makeup: false,
      }));
      record = new CheckinRecord({
        characterId,
        month,
        records: days,
        currentStreak: 0,
        totalDays: 0,
        lastSignInDate: '',
        makeupCount: 0,
      });
    }

    // Check if already signed in today
    if (record.lastSignInDate === today) {
      throw new AppError(9601, '今日已签到');
    }

    const dayRecord = record.records.find(d => d.day === todayDay);
    if (!dayRecord) {
      throw new AppError(9601, '签到天数无效');
    }
    if (dayRecord.rewarded) {
      throw new AppError(9601, '今日已签到');
    }

    const reward = getRewardByDay(todayDay);
    if (!reward) {
      throw new AppError(9601, '签到奖励配置缺失');
    }

    // Deliver the reward
    await this.deliverReward(characterId, reward);

    // Mark day as rewarded
    dayRecord.rewarded = true;
    dayRecord.makeup = false;

    // Update streak
    if (record.lastSignInDate === yesterday) {
      record.currentStreak += 1;
    } else if (record.lastSignInDate !== today) {
      record.currentStreak = 1;
    }

    record.totalDays += 1;
    record.lastSignInDate = today;
    await record.save();

    // 每日任务：每日签到
    questService.reportProgress(characterId.toString(), 'daily_checkin', 1).catch(() => {});

    return {
      month,
      day: todayDay,
      reward,
      currentStreak: record.currentStreak,
      totalDays: record.totalDays,
    };
    });
  }

  /**
   * Make up a missed day (补签) — only for past days
   */
  async makeup(characterId: mongoose.Types.ObjectId, day: number) {
    return withLock(`checkin-makeup:${characterId}`, async () => {
    const month = this.getCurrentMonth();
    const { day: todayDay } = getChinaDate();

    if (day >= todayDay) {
      throw new AppError(9602, '只能补签过去的日期');
    }

    const record = await CheckinRecord.findOne({ characterId, month });
    if (!record) {
      throw new AppError(9601, '本月暂无签到记录');
    }

    const dayRecord = record.records.find(d => d.day === day);
    if (!dayRecord) {
      throw new AppError(9602, '签到天数无效');
    }

    if (dayRecord.rewarded) {
      throw new AppError(9602, '该日已签到');
    }

    if (record.makeupCount >= MAX_MAKEUP_PER_MONTH) {
      throw new AppError(9603, `每月最多补签${MAX_MAKEUP_PER_MONTH}次`);
    }

    const cost = calculateMakeupCost(record.makeupCount);
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    if (character.spiritStones < cost) {
      throw new AppError(9604, `灵石不足，补签需要${cost}灵石`);
    }

    const reward = getRewardByDay(day);
    if (!reward) {
      throw new AppError(9601, '签到奖励配置缺失');
    }

    // Deduct spirit stones
    character.spiritStones -= cost;
    await character.save();

    // Deliver reward
    await this.deliverReward(characterId, reward);

    // Mark as made up
    dayRecord.rewarded = true;
    dayRecord.makeup = true;
    record.makeupCount += 1;
    record.totalDays += 1;
    await record.save();

    return {
      month,
      day,
      cost,
      reward,
      totalDays: record.totalDays,
      makeupCount: record.makeupCount,
    };
    });
  }

  /**
   * Deliver reward to character
   */
  private async deliverReward(characterId: mongoose.Types.ObjectId, reward: CheckinReward) {
    switch (reward.type) {
      case 'spiritStones': {
        await Character.findByIdAndUpdate(characterId, {
          $inc: { spiritStones: reward.quantity },
        });
        break;
      }

      case 'pill':
      case 'item': {
        const character = await Character.findById(characterId);
        if (!character) throw new AppError(2004, '角色不存在');
        // 仙界令牌/天界令牌使用专用 heavenTokens 字段
        if (reward.name === '仙界令牌' || reward.name === '天界令牌') {
          character.heavenTokens = (character.heavenTokens || 0) + reward.quantity;
        } else {
          const current = character.pillInventory?.get(reward.name) || 0;
          character.pillInventory!.set(reward.name, current + reward.quantity);
          character.markModified('pillInventory');
        }
        await character.save();
        break;
      }

      case 'material': {
        const character = await Character.findById(characterId);
        if (!character) throw new AppError(2004, '角色不存在');
        if (reward.name === '灵铁') {
          character.carbon = Math.min((character.carbon || 0) + reward.quantity, 9999);
        } else {
          const current = character.materialInventory?.get(reward.name) || 0;
          character.materialInventory!.set(reward.name, Math.min(current + reward.quantity, 9999));
          character.markModified('materialInventory');
        }
        await character.save();
        break;
      }

      case 'equipment': {
        // Equipment quality is fixed by tier; day 1 = T1 粗布套装 (白色)
        const themeName = '粗布套装';
        const setConfig = EQUIPMENT_SETS[themeName];
        if (!setConfig) {
          throw new AppError(9601, `装备配置缺失: ${themeName}`);
        }
        const quality = setConfig.quality; // tier's fixed quality

        const slotKey = '武器';
        const slotIndex = 0;
        const baseSetName = themeName;

        const baseAttr = { ...setConfig.slots[slotKey] };

        // Generate random affixes
        const affixPool: string[] = ['气血上限', '普攻伤害', '技能伤害', '防御', '暴击率', '暴击伤害', '闪避', '攻击速度', '生命偷取', '免疫控制', '格挡', '反震', '穿透', '治疗加深'];
        const affixes: { type: string; value: number }[] = [];
        const usedTypes = new Set<string>();
        const pctAffixes = new Set(['暴击率', '闪避', '生命偷取', '免疫控制', '格挡', '反震', '穿透', '治疗加深']);

        for (let i = 0; i < setConfig.affixCount; i++) {
          const available = affixPool.filter(t => !usedTypes.has(t));
          if (available.length === 0) break;
          const affixType = available[randomInt(0, available.length - 1)];
          usedTypes.add(affixType);
          let value = randomAffixValue(setConfig.affixRange);
          if (pctAffixes.has(affixType)) {
            value = Math.max(1, Math.round(value / 10));
          }
          affixes.push({ type: affixType, value });
        }

        const equipment = new Equipment({
          characterId,
          equipSlot: slotIndex,
          slotName: slotKey,
          quality,
          setName: setConfig.name,
          baseAttr,
          affixes,
          isEquipped: false,
        });
        await equipment.save();
        break;
      }

      case 'skill': {
        if (reward.quality === '彩色') {
          // Random colored skill
          const skillName = ALL_SKILL_NAMES[randomInt(0, ALL_SKILL_NAMES.length - 1)];
          const skillId = SKILL_ID_MAP[skillName];
          if (!skillId) throw new AppError(9601, '技能配置缺失');

          await Skill.findOneAndUpdate(
            { characterId, skillId, rarity: '彩色' },
            { $inc: { quantity: reward.quantity }, $setOnInsert: { skillName } },
            { upsert: true },
          );
        }
        break;
      }
    }
  }

  private getCurrentMonth(): string {
    const { month } = getChinaDate();
    return month;
  }
}

export const checkinService = new CheckinService();
