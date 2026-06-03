import { Character, TowerProgress, Sect, SectMember } from '../models';
import { TITLE_CONFIG_MAP } from '../data/titles';

export class LeaderboardService {
  /** Get color key (e.g. 'colorful', 'gold') from title config */
  private getTitleColor(titleId: string | null | undefined): string | null {
    if (!titleId) return null;
    return TITLE_CONFIG_MAP[titleId]?.color || null;
  }

  /**
   * Get cultivation ranking: ordered by realm index then realmLevel descending
   */
  async getCultivationRanking(limit = 50) {
    const realmOrder = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '仙尊', '圣尊', '道尊'];
    const all = await Character.find(
      {},
      '_id name realm realmLevel spiritStones exp activeTitle nameEffect',
    ).lean();

    const ranked = all
      .map(c => ({
        _id: c._id,
        name: c.name,
        realm: c.realm,
        realmLevel: c.realmLevel,
        spiritStones: c.spiritStones,
        exp: c.exp,
        activeTitle: c.activeTitle,
        nameEffect: (c as any).nameEffect || '',
        power: realmOrder.indexOf(c.realm) * 9 + c.realmLevel,
      }))
      .sort((a, b) => b.power - a.power || b.exp - a.exp)
      .slice(0, limit);

    return ranked.map((c, i) => ({
      rank: i + 1,
      characterId: c._id.toString(),
      name: c.name,
      realm: c.realm,
      realmLevel: c.realmLevel,
      spiritStones: c.spiritStones,
      activeTitle: c.activeTitle || null,
      activeTitleName: c.activeTitle ? (TITLE_CONFIG_MAP[c.activeTitle]?.name || c.activeTitle) : null,
      activeTitleColor: this.getTitleColor(c.activeTitle),
      nameEffect: c.nameEffect || '',
    }));
  }

  /**
   * Get wealth ranking: ordered by spiritStones descending
   */
  async getWealthRanking(limit = 50) {
    const all = await Character.find(
      {},
      '_id name realm realmLevel spiritStones activeTitle nameEffect',
    ).sort({ spiritStones: -1 }).limit(limit).lean();

    return all.map((c, i) => ({
      rank: i + 1,
      characterId: c._id.toString(),
      name: c.name,
      realm: c.realm,
      realmLevel: c.realmLevel,
      spiritStones: c.spiritStones,
      activeTitle: c.activeTitle || null,
      activeTitleName: c.activeTitle ? (TITLE_CONFIG_MAP[c.activeTitle]?.name || c.activeTitle) : null,
      activeTitleColor: this.getTitleColor(c.activeTitle),
      nameEffect: (c as any).nameEffect || '',
    }));
  }

  /**
   * Get tower ranking: ordered by highestFloor descending
   */
  async getTowerRanking(limit = 50) {
    const all = await TowerProgress.find(
      { highestFloor: { $gt: 0 } },
      'characterId highestFloor',
    ).sort({ highestFloor: -1 }).limit(limit).populate(
      'characterId',
      'name realm realmLevel activeTitle nameEffect',
    ).lean();

    return all.map((c, i) => ({
      rank: i + 1,
      characterId: (c.characterId as any)._id?.toString() || c.characterId.toString(),
      name: (c.characterId as any).name || '未知',
      realm: (c.characterId as any).realm || '练气',
      realmLevel: (c.characterId as any).realmLevel || 1,
      activeTitle: (c.characterId as any).activeTitle || null,
      activeTitleName: (c.characterId as any).activeTitle ? (TITLE_CONFIG_MAP[(c.characterId as any).activeTitle]?.name || (c.characterId as any).activeTitle) : null,
      activeTitleColor: this.getTitleColor((c.characterId as any).activeTitle),
      nameEffect: (c.characterId as any).nameEffect || '',
      highestFloor: c.highestFloor,
    }));
  }

  /**
   * Get power ranking: ordered by totalPower descending
   */
  async getPowerRanking(limit = 50) {
    const all = await Character.find(
      { totalPower: { $gt: 0 } },
      '_id name realm realmLevel totalPower activeTitle nameEffect',
    ).sort({ totalPower: -1 }).limit(limit).lean();

    return all.map((c, i) => ({
      rank: i + 1,
      characterId: c._id.toString(),
      name: c.name,
      realm: c.realm,
      realmLevel: c.realmLevel,
      activeTitle: c.activeTitle || null,
      activeTitleName: c.activeTitle ? (TITLE_CONFIG_MAP[c.activeTitle]?.name || c.activeTitle) : null,
      activeTitleColor: this.getTitleColor(c.activeTitle),
      nameEffect: (c as any).nameEffect || '',
      totalPower: c.totalPower,
    }));
  }

  /**
   * Get sect ranking: ordered by level desc, then exp desc
   */
  async getSectRanking(limit = 50) {
    const sects = await Sect.find({})
      .sort({ level: -1, exp: -1 })
      .limit(limit)
      .lean();

    const leaderIds = sects.map(s => s.leaderId);
    const leaders = await Character.find({ _id: { $in: leaderIds } })
      .select('name realm realmLevel')
      .lean();
    const leaderMap = new Map(leaders.map(l => [l._id.toString(), l]));

    const memberCounts = await SectMember.aggregate([
      { $match: { sectId: { $in: sects.map(s => s._id) } } },
      { $group: { _id: '$sectId', count: { $sum: 1 } } },
    ]);
    const memberCountMap = new Map(memberCounts.map(m => [m._id.toString(), m.count]));

    return sects.map((s, i) => ({
      rank: i + 1,
      sectId: s._id.toString(),
      name: s.name,
      level: s.level,
      exp: s.exp,
      spiritStones: s.spiritStones,
      leaderName: leaderMap.get(s.leaderId.toString())?.name || '未知',
      leaderRealm: leaderMap.get(s.leaderId.toString())
        ? `${leaderMap.get(s.leaderId.toString())!.realm}${leaderMap.get(s.leaderId.toString())!.realmLevel}重`
        : '',
      memberCount: memberCountMap.get(s._id.toString()) || 0,
      maxMembers: s.maxMembers,
    }));
  }

  /**
   * Get arena (道奕擂台) ranking: ordered by daoYiOccupyCount descending
   */
  async getArenaRanking(limit = 50) {
    const all = await Character.find(
      { daoYiOccupyCount: { $gt: 0 } },
      '_id name realm realmLevel daoYiOccupyCount activeTitle nameEffect',
    ).sort({ daoYiOccupyCount: -1 }).limit(limit).lean();

    return all.map((c, i) => ({
      rank: i + 1,
      characterId: c._id.toString(),
      name: c.name,
      realm: c.realm,
      realmLevel: c.realmLevel,
      activeTitle: c.activeTitle || null,
      activeTitleName: c.activeTitle ? (TITLE_CONFIG_MAP[c.activeTitle]?.name || c.activeTitle) : null,
      activeTitleColor: this.getTitleColor(c.activeTitle),
      nameEffect: (c as any).nameEffect || '',
      occupyCount: c.daoYiOccupyCount,
    }));
  }
}

export const leaderboardService = new LeaderboardService();
