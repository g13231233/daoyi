import { withLock } from '../utils';
import { Achievement, IAchievement } from '../models/Achievement';
import { Character } from '../models/Character';
import { TowerProgress } from '../models/TowerProgress';
import { ArenaRanking } from '../models/ArenaRanking';
import { MapProgress } from '../models/MapProgress';
import { Equipment } from '../models/Equipment';
import { Skill } from '../models/Skill';
import {
  ACHIEVEMENTS, ACHIEVEMENT_MAP, TOTAL_ACHIEVEMENTS,
} from '../data/achievements';

class AchievementService {
  /**
   * 初始化角色成就记录（首次访问时创建）
   */
  private async ensureRecord(characterId: string): Promise<IAchievement> {
    let record = await Achievement.findOne({ characterId });
    if (!record) {
      record = await Achievement.create({
        characterId,
        entries: ACHIEVEMENTS.map(a => ({
          achievementId: a.id,
          progress: 0,
          completed: false,
          claimed: false,
          completedAt: null,
          claimedAt: null,
        })),
        totalCompleted: 0,
      });
    }
    return record;
  }

  /**
   * 获取角色成就总览（含已计算进度）
   */
  async getAchievements(characterId: string) {
    const record = await this.ensureRecord(characterId);
    const char = await Character.findById(characterId).select('realm realmLevel exp totalPower');

    // 并发获取各系统进度，用于计算当前值
    const [tower, arena, mapProgress, equipCount, skillCount, allEquips] = await Promise.all([
      TowerProgress.findOne({ characterId }),
      ArenaRanking.findOne({ characterId }),
      MapProgress.find({ characterId }),
      Equipment.countDocuments({ characterId }),
      Skill.countDocuments({ characterId }),
      Equipment.find({ characterId }).select('enhanceLevel setName').lean(),
    ]);

    const unlockedMaps = new Set<number>(mapProgress.map((mp: any) => mp.mapId));

    // 计算可推导的进度值
    const maxEnhance = allEquips.reduce((max: number, e: any) => Math.max(max, e.enhanceLevel || 0), 0);
    const activeSetNames = new Set(allEquips.filter((e: any) => e.setName).map((e: any) => e.setName));
    const currentValues = this.computeCurrentValues(char, tower, arena, unlockedMaps, equipCount, skillCount, maxEnhance, activeSetNames.size);

    // 构建带当前数值的成就列表，同步 DB 完成状态
    let dbChanged = false;
    const achievements = ACHIEVEMENTS.map(def => {
      let entry = record.entries.find(e => e.achievementId === def.id);

      // 处理新增成就：老玩家记录中可能没有该成就条目
      if (!entry) {
        entry = {
          achievementId: def.id,
          progress: 0,
          completed: false,
          claimed: false,
          completedAt: null,
          claimedAt: null,
        };
        record.entries.push(entry as any);
        dbChanged = true;
      }

      let progress = entry.progress || 0;

      if (currentValues[def.condition.type] !== undefined) {
        const actual = currentValues[def.condition.type] || 0;
        progress = Math.max(progress, actual);
      }

      // 完成判断：arena_rank 是越小越好，其他是越大越好
      let computedCompleted: boolean;
      if (def.condition.type === 'arena_rank') {
        computedCompleted = progress <= def.condition.target;
      } else {
        computedCompleted = progress >= def.condition.target;
      }
      // 如果 DB 中已标记完成，以 DB 为准（处理已领取等场景）
      const completed = entry?.completed || computedCompleted;

      // 同步 DB：计算为完成但 DB 未标记时，更新 DB 以便 claimReward 能识别
      if (entry && computedCompleted && !entry.completed) {
        entry.completed = true;
        entry.completedAt = new Date();
        entry.progress = Math.min(progress, def.condition.target);
        dbChanged = true;
      }

      return {
        id: def.id,
        name: def.name,
        description: def.description,
        category: def.category,
        tier: def.tier,
        condition: def.condition,
        rewards: def.rewards,
        hidden: def.hidden,
        progress: Math.min(progress, def.condition.target),
        target: def.condition.target,
        completed,
        claimed: entry?.claimed || false,
        completedAt: entry?.completedAt || null,
      };
    });

    if (dbChanged) {
      record.totalCompleted = record.entries.filter(e => e.completed).length;
      await record.save();
      await this.checkCollectionAchievements(characterId, record);
    }

    const totalAchievements = ACHIEVEMENTS.length;

    return {
      achievements,
      totalCompleted: record.totalCompleted,
      totalAchievements,
      totalPoints: record.totalCompleted,
    };
  }

  /**
   * 计算各条件类型的当前实际进度
   */
  private computeCurrentValues(
    char: any,
    tower: any,
    arena: any,
    unlockedMaps: Set<number>,
    equipCount: number,
    skillCount: number,
    maxEnhance: number = 0,
    setCount: number = 0,
    totalSkillTypes: number = 0,
  ): Record<string, number> {
    const realmIndex = char?.realm ? this.getRealmIndex(char.realm) : 0;
    return {
      realm_index: realmIndex,
      total_exp: 0,
      total_power: char?.totalPower || 0,
      tower_floor: tower?.highestFloor || 0,
      arena_rank: arena?.rank || 9999,
      map_unlock: unlockedMaps.size,
      equip_obtain: equipCount,
      enhance_level: maxEnhance,
      set_count: setCount,
      skill_obtain: skillCount,
      kill_monster: 0,
      boss_kill: 0,
      team_win: 0,
      pill_refine: 0,
      pill_quality: -1,
      farm_harvest: 0,
      farm_rare_herb: 0,
      sect_join: 0,
      sect_contribute: 0,
      sect_study: 0,
      total_achievements: 0,
    };
  }

  /**
   * 获取境界索引
   */
  private getRealmIndex(realm: string): number {
    const REALMS = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '仙尊', '圣尊', '道尊'];
    const idx = REALMS.indexOf(realm);
    return idx >= 0 ? idx + 1 : 0;
  }

  /**
   * 获取成就静态列表
   */
  getAchievementList() {
    return ACHIEVEMENTS.map(a => ({
      id: a.id,
      name: a.name,
      description: a.description,
      category: a.category,
      tier: a.tier,
      condition: a.condition,
      rewards: a.rewards,
      hidden: a.hidden,
    }));
  }

  /**
   * 更新指定条件类型的成就进度
   * @param characterId 角色ID
   * @param conditionType 条件类型（如 kill_monster）
   * @param increment 增量
   * @param params 额外参数（可选）
   */
  async updateProgress(
    characterId: string,
    conditionType: string,
    increment: number = 1,
    params?: Record<string, any>,
  ) {
    const record = await this.ensureRecord(characterId);
    let changed = false;

    for (const entry of record.entries) {
      const def = ACHIEVEMENT_MAP.get(entry.achievementId);
      if (!def || entry.completed) continue;
      if (def.condition.type !== conditionType) continue;

      // 检查额外参数匹配
      if (params) {
        if (def.condition.type === 'pill_quality' && params.qualityIndex !== undefined) {
          if (params.qualityIndex < def.condition.target) continue;
        }
        if (def.condition.type === 'farm_rare_herb' && params.herbRarity !== undefined) {
          if (params.herbRarity < def.condition.target) continue;
        }
        if (def.condition.type === 'enhance_level' && params.level !== undefined) {
          if (params.level < def.condition.target) continue;
        }
        if (def.condition.type === 'set_count' && params.count !== undefined) {
          if (params.count < def.condition.target) continue;
        }
        if (def.condition.type === 'arena_rank' && params.rank !== undefined) {
          if (params.rank > def.condition.target) continue; // rank 越小越好
        }
        if (def.condition.type === 'total_power' && params.power !== undefined) {
          if (params.power < def.condition.target) continue;
        }
        if (def.condition.type === 'realm_index' && params.realmIndex !== undefined) {
          if (params.realmIndex < def.condition.target) continue;
        }
        if (def.condition.type === 'tower_floor' && params.floor !== undefined) {
          if (params.floor < def.condition.target) continue;
        }
        if (def.condition.type === 'map_unlock' && params.count !== undefined) {
          if (params.count < def.condition.target) continue;
        }
      }

      // 有额外参数匹配的，直接完成
      if (params) {
        entry.progress = def.condition.target;
        entry.completed = true;
        entry.completedAt = new Date();
        changed = true;
        continue;
      }

      // 普通累加
      entry.progress += increment;
      if (entry.progress >= def.condition.target) {
        entry.progress = def.condition.target;
        entry.completed = true;
        entry.completedAt = new Date();
      }
      changed = true;
    }

    if (changed) {
      // 重新计算 totalCompleted
      let completed = 0;
      for (const e of record.entries) {
        if (e.completed) completed++;
      }
      record.totalCompleted = completed;
      await record.save();

      // 检查"收集"类成就（已完成数量变化触发）
      await this.checkCollectionAchievements(characterId, record);
    }

    return record;
  }

  /**
   * 检查收集类成就（total_achievements 类型）
   */
  private async checkCollectionAchievements(characterId: string, record: IAchievement) {
    for (const entry of record.entries) {
      const def = ACHIEVEMENT_MAP.get(entry.achievementId);
      if (!def || entry.completed) continue;
      if (def.condition.type !== 'total_achievements') continue;

      // "全成就"特殊处理
      if (def.id === 'achieve_all') {
        if (record.totalCompleted >= TOTAL_ACHIEVEMENTS - 1) { // 减去本身
          entry.progress = TOTAL_ACHIEVEMENTS - 1;
          entry.completed = true;
          entry.completedAt = new Date();
        } else {
          entry.progress = record.totalCompleted;
        }
      } else {
        if (record.totalCompleted >= def.condition.target) {
          entry.progress = def.condition.target;
          entry.completed = true;
          entry.completedAt = new Date();
        } else {
          entry.progress = record.totalCompleted;
        }
      }
    }
    record.totalCompleted = record.entries.filter(e => e.completed).length;
    await record.save();
  }

  /**
   * 领取成就奖励
   */
  async claimReward(characterId: string, achievementId: string) {
    return withLock(`achievement:${characterId}:${achievementId}`, async () => {
    const record = await this.ensureRecord(characterId);
    const entry = record.entries.find(e => e.achievementId === achievementId);
    if (!entry) throw new Error('成就不存在');
    if (!entry.completed) throw new Error('成就未完成');
    if (entry.claimed) throw new Error('已领取过奖励');

    const def = ACHIEVEMENT_MAP.get(achievementId);
    if (!def) throw new Error('成就配置不存在');

    const character = await Character.findById(characterId);
    if (!character) throw new Error('角色不存在');

    // 发放奖励
    let pillChanged = false;
    let materialChanged = false;
    let carbonReward = 0;
    for (const reward of def.rewards) {
      switch (reward.type) {
        case 'spiritStones':
          character.spiritStones += reward.amount || 0;
          break;
        case 'exp':
          character.exp += reward.amount || 0;
          break;
        case 'title':
          break;
        case 'carbon':
          carbonReward += reward.amount || 0;
          break;
        case 'item':
          if (reward.itemType === 'pill' && reward.itemId) {
            const count = character.pillInventory.get(reward.itemId) || 0;
            character.pillInventory.set(reward.itemId, count + (reward.quantity || 1));
            pillChanged = true;
          } else if (reward.itemType === 'material' && reward.itemId) {
            const count = character.materialInventory.get(reward.itemId) || 0;
            character.materialInventory.set(reward.itemId, count + (reward.quantity || 1));
            materialChanged = true;
          }
          break;
      }
    }
    if (carbonReward > 0) {
      character.carbon = (character.carbon || 0) + carbonReward;
    }
    if (pillChanged) character.markModified('pillInventory');
    if (materialChanged) character.markModified('materialInventory');

    entry.claimed = true;
    entry.claimedAt = new Date();
    await record.save();
    await character.save();

    return {
      rewards: def.rewards,
      newTotalCompleted: record.totalCompleted,
    };
    });
  }
}

export const achievementService = new AchievementService();
