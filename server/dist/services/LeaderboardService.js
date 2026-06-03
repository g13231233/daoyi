"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.leaderboardService = exports.LeaderboardService = void 0;
const models_1 = require("../models");
const titles_1 = require("../data/titles");
class LeaderboardService {
    /** Get color key (e.g. 'colorful', 'gold') from title config */
    getTitleColor(titleId) {
        if (!titleId)
            return null;
        return titles_1.TITLE_CONFIG_MAP[titleId]?.color || null;
    }
    /**
     * Get cultivation ranking: ordered by realm index then realmLevel descending
     */
    async getCultivationRanking(limit = 50) {
        const realmOrder = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '仙尊', '圣尊', '道尊'];
        const all = await models_1.Character.find({}, '_id name realm realmLevel spiritStones exp activeTitle nameEffect').lean();
        const ranked = all
            .map(c => ({
            _id: c._id,
            name: c.name,
            realm: c.realm,
            realmLevel: c.realmLevel,
            spiritStones: c.spiritStones,
            exp: c.exp,
            activeTitle: c.activeTitle,
            nameEffect: c.nameEffect || '',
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
            activeTitleName: c.activeTitle ? (titles_1.TITLE_CONFIG_MAP[c.activeTitle]?.name || c.activeTitle) : null,
            activeTitleColor: this.getTitleColor(c.activeTitle),
            nameEffect: c.nameEffect || '',
        }));
    }
    /**
     * Get wealth ranking: ordered by spiritStones descending
     */
    async getWealthRanking(limit = 50) {
        const all = await models_1.Character.find({}, '_id name realm realmLevel spiritStones activeTitle nameEffect').sort({ spiritStones: -1 }).limit(limit).lean();
        return all.map((c, i) => ({
            rank: i + 1,
            characterId: c._id.toString(),
            name: c.name,
            realm: c.realm,
            realmLevel: c.realmLevel,
            spiritStones: c.spiritStones,
            activeTitle: c.activeTitle || null,
            activeTitleName: c.activeTitle ? (titles_1.TITLE_CONFIG_MAP[c.activeTitle]?.name || c.activeTitle) : null,
            activeTitleColor: this.getTitleColor(c.activeTitle),
            nameEffect: c.nameEffect || '',
        }));
    }
    /**
     * Get tower ranking: ordered by highestFloor descending
     */
    async getTowerRanking(limit = 50) {
        const all = await models_1.TowerProgress.find({ highestFloor: { $gt: 0 } }, 'characterId highestFloor').sort({ highestFloor: -1 }).limit(limit).populate('characterId', 'name realm realmLevel activeTitle nameEffect').lean();
        return all.map((c, i) => ({
            rank: i + 1,
            characterId: c.characterId._id?.toString() || c.characterId.toString(),
            name: c.characterId.name || '未知',
            realm: c.characterId.realm || '练气',
            realmLevel: c.characterId.realmLevel || 1,
            activeTitle: c.characterId.activeTitle || null,
            activeTitleName: c.characterId.activeTitle ? (titles_1.TITLE_CONFIG_MAP[c.characterId.activeTitle]?.name || c.characterId.activeTitle) : null,
            activeTitleColor: this.getTitleColor(c.characterId.activeTitle),
            nameEffect: c.characterId.nameEffect || '',
            highestFloor: c.highestFloor,
        }));
    }
    /**
     * Get power ranking: ordered by totalPower descending
     */
    async getPowerRanking(limit = 50) {
        const all = await models_1.Character.find({ totalPower: { $gt: 0 } }, '_id name realm realmLevel totalPower activeTitle nameEffect').sort({ totalPower: -1 }).limit(limit).lean();
        return all.map((c, i) => ({
            rank: i + 1,
            characterId: c._id.toString(),
            name: c.name,
            realm: c.realm,
            realmLevel: c.realmLevel,
            activeTitle: c.activeTitle || null,
            activeTitleName: c.activeTitle ? (titles_1.TITLE_CONFIG_MAP[c.activeTitle]?.name || c.activeTitle) : null,
            activeTitleColor: this.getTitleColor(c.activeTitle),
            nameEffect: c.nameEffect || '',
            totalPower: c.totalPower,
        }));
    }
    /**
     * Get sect ranking: ordered by level desc, then exp desc
     */
    async getSectRanking(limit = 50) {
        const sects = await models_1.Sect.find({})
            .sort({ level: -1, exp: -1 })
            .limit(limit)
            .lean();
        const leaderIds = sects.map(s => s.leaderId);
        const leaders = await models_1.Character.find({ _id: { $in: leaderIds } })
            .select('name realm realmLevel')
            .lean();
        const leaderMap = new Map(leaders.map(l => [l._id.toString(), l]));
        const memberCounts = await models_1.SectMember.aggregate([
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
                ? `${leaderMap.get(s.leaderId.toString()).realm}${leaderMap.get(s.leaderId.toString()).realmLevel}重`
                : '',
            memberCount: memberCountMap.get(s._id.toString()) || 0,
            maxMembers: s.maxMembers,
        }));
    }
    /**
     * Get arena (道奕擂台) ranking: ordered by daoYiOccupyCount descending
     */
    async getArenaRanking(limit = 50) {
        const all = await models_1.Character.find({ daoYiOccupyCount: { $gt: 0 } }, '_id name realm realmLevel daoYiOccupyCount activeTitle nameEffect').sort({ daoYiOccupyCount: -1 }).limit(limit).lean();
        return all.map((c, i) => ({
            rank: i + 1,
            characterId: c._id.toString(),
            name: c.name,
            realm: c.realm,
            realmLevel: c.realmLevel,
            activeTitle: c.activeTitle || null,
            activeTitleName: c.activeTitle ? (titles_1.TITLE_CONFIG_MAP[c.activeTitle]?.name || c.activeTitle) : null,
            activeTitleColor: this.getTitleColor(c.activeTitle),
            nameEffect: c.nameEffect || '',
            occupyCount: c.daoYiOccupyCount,
        }));
    }
}
exports.LeaderboardService = LeaderboardService;
exports.leaderboardService = new LeaderboardService();
//# sourceMappingURL=LeaderboardService.js.map