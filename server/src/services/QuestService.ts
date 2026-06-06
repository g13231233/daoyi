import { QuestProgress, IQuestProgress } from '../models/QuestProgress';
import { Achievement } from '../models/Achievement';
import { Character } from '../models/Character';
import { Equipment } from '../models/Equipment';
import { MapProgress } from '../models/MapProgress';
import { Farm } from '../models/Farm';
import { Alchemy } from '../models/Alchemy';
import { TowerProgress } from '../models/TowerProgress';
import { ArenaRanking } from '../models/ArenaRanking';
import { AppError } from '../middleware/errorHandler';
import { withLock } from '../utils';
import {
  MAIN_QUESTS, DAILY_QUESTS, WEEKLY_QUESTS, QUEST_MAP,
  QuestDef, QuestReward,
} from '../data/quests';
import { FARM_HERBS, ENCHANT_MATERIAL_MAP } from '../types/game';

const REALMS = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '仙尊', '圣尊', '道尊'];

const CHINA_TZ_OFFSET = 8 * 60 * 60 * 1000;

/**
 * 获取 UTC+8 时区的日期字符串 YYYY-MM-DD
 */
function getChinaDateStr(date?: Date): string {
  const ms = (date || new Date()).getTime() + CHINA_TZ_OFFSET;
  const china = new Date(ms);
  const y = china.getUTCFullYear();
  const m = String(china.getUTCMonth() + 1).padStart(2, '0');
  const d = String(china.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * 获取 UTC+8 时区的 ISO 周数
 */
function getChinaWeekInfo(date?: Date): { year: number; week: number } {
  const ms = (date || new Date()).getTime() + CHINA_TZ_OFFSET;
  const china = new Date(ms);
  const temp = new Date(china.valueOf());
  const dayNum = (china.getUTCDay() + 6) % 7;
  temp.setUTCDate(temp.getUTCDate() - dayNum + 3);
  const firstThursday = temp.valueOf();
  temp.setUTCMonth(0, 1);
  if (temp.getUTCDay() !== 4) {
    temp.setUTCMonth(0, 1 + ((4 - temp.getUTCDay()) + 7) % 7);
  }
  const weekNum = 1 + Math.ceil((firstThursday - temp.valueOf()) / 604800000);
  return { year: china.getUTCFullYear(), week: weekNum };
}

class QuestService {
  /**
   * 获取或初始化玩家任务进度记录
   */
  private async ensureRecord(characterId: string): Promise<IQuestProgress> {
    let record = await QuestProgress.findOne({ characterId });
    if (!record) {
      record = await QuestProgress.create({
        characterId,
        mainQuestIndex: 0,
        claimedMainQuests: [],
        dailyDate: '',
        dailyProgress: {},
        dailyClaimed: [],
        weeklyYear: 0,
        weeklyWeek: 0,
        weeklyProgress: {},
        weeklyClaimed: [],
      });
    }
    return record;
  }

  /**
   * 获取日期字符串 YYYY-MM-DD（UTC+8）
   */
  private getDateStr(d?: Date): string {
    return getChinaDateStr(d);
  }

  /**
   * 获取 ISO 周数（UTC+8）
   */
  private getWeekInfo(d?: Date): { year: number; week: number } {
    return getChinaWeekInfo(d);
  }

  /**
   * 检查日常是否需要重置，返回更新后的记录
   */
  private async checkDailyReset(record: IQuestProgress): Promise<IQuestProgress> {
    const today = this.getDateStr();
    if (record.dailyDate !== today) {
      record.dailyDate = today;
      record.dailyProgress = {};
      record.dailyClaimed = [];
      record.markModified('dailyProgress');
      await record.save();
    }
    return record;
  }

  /**
   * 检查周常是否需要重置
   */
  private async checkWeeklyReset(record: IQuestProgress): Promise<IQuestProgress> {
    const { year, week } = this.getWeekInfo();
    if (record.weeklyYear !== year || record.weeklyWeek !== week) {
      record.weeklyYear = year;
      record.weeklyWeek = week;
      record.weeklyProgress = {};
      record.weeklyClaimed = [];
      record.markModified('weeklyProgress');
      await record.save();
    }
    return record;
  }

  /**
   * 获取任务完整列表（含进度和状态）
   */
  async getQuests(characterId: string) {
    let record = await this.ensureRecord(characterId);
    record = await this.checkDailyReset(record);
    record = await this.checkWeeklyReset(record);

    const char = await Character.findById(characterId).lean();
    if (!char) throw new AppError(2003, '角色不存在');

    // 并发查询各系统进度
    const [equips, mapProgress, farm, alchemy, tower, arena, achievement] = await Promise.all([
      Equipment.find({ characterId }).lean(),
      MapProgress.find({ characterId }).lean(),
      Farm.findOne({ characterId }).lean(),
      Alchemy.findOne({ characterId }).lean(),
      TowerProgress.findOne({ characterId }).lean(),
      ArenaRanking.findOne({ characterId }).lean(),
      Achievement.findOne({ characterId }).lean(),
    ]);

    const equippedSlots = equips.filter(e => (e as any).isEquipped);
    const completedMaps = new Set(mapProgress.filter((m: any) => m.isCleared).map((m: any) => m.mapId));

    // 获取仙界首领参与次数（检查 boss_1 和 boss_10 两个成就）
    const bossEntries = (achievement as any)?.entries?.filter((e: any) => e.achievementId === 'boss_1' || e.achievementId === 'boss_10') || [];
    const bossKillCount = bossEntries.reduce((sum: number, e: any) => sum + (e.progress || 0), 0);

    // 自动推进主线任务索引：如果当前 mainQuestIndex 之后的任务条件已满足，自动解锁
    // 避免玩家满足条件后因未手动领取前置奖励而被锁定
    let needSave = false;
    for (let i = record.mainQuestIndex; i < MAIN_QUESTS.length; i++) {
      const q = MAIN_QUESTS[i];
      if (record.claimedMainQuests.includes(q.id)) {
        if (record.mainQuestIndex <= i) {
          record.mainQuestIndex = i + 1;
          needSave = true;
        }
        continue;
      }
      const isMet = this.checkMainCondition(q, char, equippedSlots, completedMaps, farm, alchemy, tower, arena, bossKillCount);
      if (isMet) {
        record.mainQuestIndex = i + 1;
        needSave = true;
      } else {
        break; // 遇到第一个未满足条件的任务，停止推进
      }
    }
    if (needSave) {
      await record.save();
    }

    // 生成主线任务列表
    const mainQuests = this.buildMainQuestList(record, char, equippedSlots, completedMaps, farm, alchemy, tower, arena, bossKillCount);

    // 生成每日任务列表
    const dailyQuests = this.buildDailyQuestList(record);

    // 生成每周任务列表
    const weeklyQuests = this.buildWeeklyQuestList(record);

    const totalCompleted = record.claimedMainQuests.length;
    const totalMainQuests = MAIN_QUESTS.length;

    // 计算每日/每周活跃度
    const dailyProgressTotal = DAILY_QUESTS.reduce((sum, q) =>
      sum + (record.dailyClaimed.includes(q.id) ? 1 : 0), 0);
    const weeklyProgressTotal = WEEKLY_QUESTS.reduce((sum, q) =>
      sum + (record.weeklyClaimed.includes(q.id) ? 1 : 0), 0);

    return {
      mainQuests,
      dailyQuests,
      weeklyQuests,
      totalCompleted,
      totalMainQuests,
      dailyProgress: dailyProgressTotal,
      dailyTotal: DAILY_QUESTS.length,
      weeklyProgress: weeklyProgressTotal,
      weeklyTotal: WEEKLY_QUESTS.length,
      mainQuestIndex: record.mainQuestIndex,
    };
  }

  /**
   * 构建主线任务列表
   */
  private buildMainQuestList(
    record: IQuestProgress,
    char: any,
    equippedSlots: any[],
    completedMaps: Set<number>,
    farm: any,
    alchemy: any,
    tower: any,
    arena: any,
    bossKillCount: number = 0,
  ) {
    return MAIN_QUESTS.map((q, idx) => {
      const isClaimed = record.claimedMainQuests.includes(q.id);
      const isCurrentOrPast = idx <= record.mainQuestIndex;

      let isCompleted = false;
      if (isClaimed) {
        isCompleted = true;
      } else if (isCurrentOrPast) {
        isCompleted = this.checkMainCondition(q, char, equippedSlots, completedMaps, farm, alchemy, tower, arena, bossKillCount);
      }

      return {
        id: q.id,
        title: q.title,
        description: q.description,
        rewards: q.rewards,
        condition: q.condition,
        status: isClaimed ? 'claimed' : (isCompleted ? 'completed' : (isCurrentOrPast ? 'active' : 'locked')),
      };
    });
  }

  /**
   * 检查主线任务条件
   */
  private checkMainCondition(
    quest: QuestDef,
    char: any,
    equippedSlots: any[],
    completedMaps: Set<number>,
    farm: any,
    alchemy: any,
    tower: any,
    arena: any,
    bossKillCount: number = 0,
  ): boolean {
    const { type, target, targetId } = quest.condition;

    switch (type) {
      case 'realm': {
        const idx = REALMS.indexOf(char.realm);
        return idx + 1 >= target;
      }
      case 'realm_level': {
        if (target <= 1) return true; // 创建角色即满足
        if (char.realmLevel >= target) return true;
        const realmIdx = REALMS.indexOf(char.realm);
        return realmIdx > 0; // 已经突破到下一个境界
      }
      case 'cultivate_time': {
        // 累计修炼时间达标（单位：分钟）
        if ((char.totalCultivationMinutes || 0) >= target) return true;
        // 兼容旧数据：离线修炼过算满足
        if (char.offlineExp > 0) return true;
        // 当前修炼会话够长
        if (char.isCultivating && char.cultivationStartedAt) {
          const elapsedMinutes = (Date.now() - new Date(char.cultivationStartedAt).getTime()) / 60000;
          if (elapsedMinutes >= target) return true;
        }
        return false;
      }
      case 'equip_all_slots': {
        return equippedSlots.length >= target;
      }
      case 'clear_map': {
        return completedMaps.has(target as number);
      }
      case 'equip_skill': {
        return (char.equippedSkills?.length || 0) >= target;
      }
      case 'farm_plot': {
        return !!(farm && (farm as any).plots?.length > 0);
      }
      case 'refine_count': {
        return (alchemy as any)?.totalRefined >= target;
      }
      case 'set_bonus': {
        // 检查是否有任一套装凑齐 target 件
        const setCounts: Record<string, number> = {};
        for (const e of equippedSlots) {
          const name = (e as any).setName;
          if (name) setCounts[name] = (setCounts[name] || 0) + 1;
        }
        return Object.values(setCounts).some(c => c >= target);
      }
      case 'enhance_max': {
        const maxEnhance = equippedSlots.reduce((max: number, e: any) => Math.max(max, e.enhanceLevel || 0), 0);
        return maxEnhance >= target;
      }
      case 'arena_occupy': {
        return !!(arena && (arena as any).rank && (arena as any).rank < 9999);
      }
      case 'join_sect': {
        return !!char.sectId;
      }
      case 'tower_floor': {
        return (tower as any)?.highestFloor >= target;
      }
      case 'farm_level': {
        return (farm as any)?.level >= target;
      }
      case 'heaven_boss': {
        // 参与过仙界首领（通过成就系统记录）
        return bossKillCount > 0;
      }
      case 'has_item': {
        const itemName = targetId as string;
        if (!itemName) return false;
        return (char.materialInventory?.get(itemName) || 0) > 0
            || (char.pillInventory?.get(itemName) || 0) > 0;
      }
      default:
        return false;
    }
  }

  /**
   * 构建每日任务列表
   */
  private buildDailyQuestList(record: IQuestProgress) {
    return DAILY_QUESTS.map(q => {
      const progress = record.dailyProgress[q.id] || 0;
      const claimed = record.dailyClaimed.includes(q.id);
      return {
        id: q.id,
        title: q.title,
        description: q.description,
        rewards: q.rewards,
        condition: q.condition,
        progress: Math.min(progress, q.condition.target),
        target: q.condition.target,
        status: claimed ? 'claimed' : (progress >= q.condition.target ? 'completed' : 'active'),
      };
    });
  }

  /**
   * 构建每周任务列表
   */
  private buildWeeklyQuestList(record: IQuestProgress) {
    return WEEKLY_QUESTS.map(q => {
      const progress = record.weeklyProgress[q.id] || 0;
      const claimed = record.weeklyClaimed.includes(q.id);
      return {
        id: q.id,
        title: q.title,
        description: q.description,
        rewards: q.rewards,
        condition: q.condition,
        progress: Math.min(progress, q.condition.target),
        target: q.condition.target,
        status: claimed ? 'claimed' : (progress >= q.condition.target ? 'completed' : 'active'),
      };
    });
  }

  /**
   * 报告任务进度（用于外部系统调用：战斗、炼丹等完成时）
   */
  async reportProgress(characterId: string, type: string, count: number = 1) {
    let record = await this.ensureRecord(characterId);
    record = await this.checkDailyReset(record);
    record = await this.checkWeeklyReset(record);

    let changed = false;

    // 更新每日任务进度
    for (const q of DAILY_QUESTS) {
      if (q.condition.type === type && !record.dailyClaimed.includes(q.id)) {
        record.dailyProgress[q.id] = (record.dailyProgress[q.id] || 0) + count;
        changed = true;
      }
    }

    // 更新每周任务进度
    for (const q of WEEKLY_QUESTS) {
      if (q.condition.type === type && !record.weeklyClaimed.includes(q.id)) {
        record.weeklyProgress[q.id] = (record.weeklyProgress[q.id] || 0) + count;
        changed = true;
      }
    }

    if (changed) {
      record.markModified('dailyProgress');
      record.markModified('weeklyProgress');
      await record.save();
    }

    return record;
  }

  /**
   * 领取任务奖励
   */
  async claimReward(characterId: string, questId: string) {
    const quest = QUEST_MAP.get(questId);
    if (!quest) throw new AppError(9701, '任务不存在');

    return withLock(`quest:${characterId}`, async () => {
    let record = await this.ensureRecord(characterId);
    record = await this.checkDailyReset(record);
    record = await this.checkWeeklyReset(record);

    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2003, '角色不存在');

    // 根据任务类型处理
    switch (quest.type) {
      case 'main':
        return this.claimMainQuest(record, quest, character);
      case 'daily':
        return this.claimDailyQuest(record, quest, character);
      case 'weekly':
        return this.claimWeeklyQuest(record, quest, character);
      default:
        throw new AppError(9702, '未知任务类型');
    }
    });
  }

  /**
   * 领取主线任务奖励
   */
  private async claimMainQuest(record: IQuestProgress, quest: QuestDef, character: any) {
    const questIndex = MAIN_QUESTS.findIndex(q => q.id === quest.id);
    if (questIndex < 0) throw new AppError(9701, '任务不存在');
    if (questIndex > record.mainQuestIndex) throw new AppError(9703, '任务未解锁');
    if (record.claimedMainQuests.includes(quest.id)) throw new AppError(9704, '已领取过奖励');

    // 重新校验条件
    const equips = await Equipment.find({ characterId: character._id.toString() }).lean();
    const equippedSlots = equips.filter(e => (e as any).isEquipped);
    const mapProgress = await MapProgress.find({ characterId: character._id.toString() }).lean();
    const completedMaps = new Set(mapProgress.filter((m: any) => m.isCleared).map((m: any) => m.mapId));
    const farm = await Farm.findOne({ characterId: character._id.toString() }).lean();
    const alchemy = await Alchemy.findOne({ characterId: character._id.toString() }).lean();
    const tower = await TowerProgress.findOne({ characterId: character._id.toString() }).lean();
    const arena = await ArenaRanking.findOne({ characterId: character._id.toString() }).lean();
    const achievement = await Achievement.findOne({ characterId: character._id.toString() }).lean();
    const bossEntries = (achievement as any)?.entries?.filter((e: any) => e.achievementId === 'boss_1' || e.achievementId === 'boss_10') || [];
    const bossKillCount = bossEntries.reduce((sum: number, e: any) => sum + (e.progress || 0), 0);

    const isCompleted = this.checkMainCondition(quest, character, equippedSlots, completedMaps, farm, alchemy, tower, arena, bossKillCount);
    if (!isCompleted) throw new AppError(9705, '任务条件未满足');

    // 发放奖励
    this.applyRewards(character, quest.rewards);
    record.claimedMainQuests.push(quest.id);

    // 推进到下一个主线任务
    if (record.mainQuestIndex < MAIN_QUESTS.length - 1) {
      record.mainQuestIndex++;
    }

    await record.save();
    await character.save();

    return {
      rewards: quest.rewards,
      newMainQuestIndex: record.mainQuestIndex,
    };
  }

  /**
   * 领取每日任务奖励
   */
  private async claimDailyQuest(record: IQuestProgress, quest: QuestDef, character: any) {
    if (record.dailyClaimed.includes(quest.id)) throw new AppError(9704, '已领取过奖励');

    const progress = record.dailyProgress[quest.id] || 0;
    if (progress < quest.condition.target) throw new AppError(9705, '任务条件未满足');

    this.applyRewards(character, quest.rewards);
    record.dailyClaimed.push(quest.id);

    await record.save();
    await character.save();

    return { rewards: quest.rewards };
  }

  /**
   * 领取每周任务奖励
   */
  private async claimWeeklyQuest(record: IQuestProgress, quest: QuestDef, character: any) {
    if (record.weeklyClaimed.includes(quest.id)) throw new AppError(9704, '已领取过奖励');

    const progress = record.weeklyProgress[quest.id] || 0;
    if (progress < quest.condition.target) throw new AppError(9705, '任务条件未满足');

    this.applyRewards(character, quest.rewards);
    record.weeklyClaimed.push(quest.id);

    await record.save();
    await character.save();

    return { rewards: quest.rewards };
  }

  // 材料类物品清单（放入 materialInventory），从游戏常量动态生成以保持同步
  private readonly MATERIAL_NAMES: ReadonlySet<string> = new Set([
    '灵铁', '灵泉', '异火',
    ...FARM_HERBS.map(h => h.name),
    ...Object.keys(ENCHANT_MATERIAL_MAP),
  ]);

  /**
   * 发放奖励
   */
  private applyRewards(character: any, rewards: QuestReward[]) {
    let pillChanged = false;
    let materialChanged = false;

    for (const reward of rewards) {
      switch (reward.type) {
        case 'spiritStones':
          character.spiritStones += reward.quantity || 0;
          break;
        case 'exp':
          character.exp += reward.quantity || 0;
          break;
        case 'item':
          if (reward.name) {
            if (reward.name === '仙界令牌' || reward.name === '天界令牌') {
              character.heavenTokens += reward.quantity || 1;
            } else if (this.MATERIAL_NAMES.has(reward.name)) {
              const count = character.materialInventory.get(reward.name) || 0;
              character.materialInventory.set(reward.name, count + (reward.quantity || 1));
              materialChanged = true;
            } else {
              const count = character.pillInventory.get(reward.name) || 0;
              character.pillInventory.set(reward.name, count + (reward.quantity || 1));
              pillChanged = true;
            }
          }
          break;
      }
    }

    if (pillChanged) character.markModified('pillInventory');
    if (materialChanged) character.markModified('materialInventory');
  }
}

export const questService = new QuestService();
