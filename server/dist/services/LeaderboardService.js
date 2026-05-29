"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.leaderboardService = exports.LeaderboardService = void 0;
const models_1 = require("../models");
const titles_1 = require("../data/titles");
class LeaderboardService {
    /**
     * Get cultivation ranking: ordered by realm index then realmLevel descending
     */
    async getCultivationRanking(limit = 50) {
        const realmOrder = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '仙尊', '圣尊', '道尊'];
        const all = await models_1.Character.find({}, '_id name realm realmLevel spiritStones exp activeTitle').lean();
        const ranked = all
            .map(c => ({
            _id: c._id,
            name: c.name,
            realm: c.realm,
            realmLevel: c.realmLevel,
            spiritStones: c.spiritStones,
            exp: c.exp,
            activeTitle: c.activeTitle,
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
        }));
    }
    /**
     * Get wealth ranking: ordered by spiritStones descending
     */
    async getWealthRanking(limit = 50) {
        const all = await models_1.Character.find({}, '_id name realm realmLevel spiritStones activeTitle').sort({ spiritStones: -1 }).limit(limit).lean();
        return all.map((c, i) => ({
            rank: i + 1,
            characterId: c._id.toString(),
            name: c.name,
            realm: c.realm,
            realmLevel: c.realmLevel,
            spiritStones: c.spiritStones,
            activeTitle: c.activeTitle || null,
            activeTitleName: c.activeTitle ? (titles_1.TITLE_CONFIG_MAP[c.activeTitle]?.name || c.activeTitle) : null,
        }));
    }
    /**
     * Get tower ranking: ordered by highestFloor descending
     */
    async getTowerRanking(limit = 50) {
        const all = await models_1.TowerProgress.find({ highestFloor: { $gt: 0 } }, 'characterId highestFloor').sort({ highestFloor: -1 }).limit(limit).populate('characterId', 'name realm realmLevel activeTitle').lean();
        return all.map((c, i) => ({
            rank: i + 1,
            characterId: c.characterId._id?.toString() || c.characterId.toString(),
            name: c.characterId.name || '未知',
            realm: c.characterId.realm || '练气',
            realmLevel: c.characterId.realmLevel || 1,
            activeTitle: c.characterId.activeTitle || null,
            activeTitleName: c.characterId.activeTitle ? (titles_1.TITLE_CONFIG_MAP[c.characterId.activeTitle]?.name || c.characterId.activeTitle) : null,
            highestFloor: c.highestFloor,
        }));
    }
    /**
     * Get power ranking: ordered by totalPower descending
     */
    async getPowerRanking(limit = 50) {
        const all = await models_1.Character.find({ totalPower: { $gt: 0 } }, '_id name realm realmLevel totalPower activeTitle').sort({ totalPower: -1 }).limit(limit).lean();
        return all.map((c, i) => ({
            rank: i + 1,
            characterId: c._id.toString(),
            name: c.name,
            realm: c.realm,
            realmLevel: c.realmLevel,
            activeTitle: c.activeTitle || null,
            activeTitleName: c.activeTitle ? (titles_1.TITLE_CONFIG_MAP[c.activeTitle]?.name || c.activeTitle) : null,
            totalPower: c.totalPower,
        }));
    }
}
exports.LeaderboardService = LeaderboardService;
exports.leaderboardService = new LeaderboardService();
//# sourceMappingURL=LeaderboardService.js.map