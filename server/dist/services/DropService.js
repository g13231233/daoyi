"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dropService = exports.DropService = void 0;
const game_1 = require("../types/game");
const models_1 = require("../models");
const utils_1 = require("../utils");
// Pill quality mapping (server-side, matching client PILL_QUALITIES)
const PILL_QUALITIES = {
    '疏经丹': '白色', '活血丹': '白色',
    '攻法丹': '绿色', '防法丹': '绿色', '金鼎丹': '绿色',
    '辟邪丹': '蓝色', '体力丹': '蓝色',
    '龙涎丹': '紫色', '突破丹': '紫色',
    '云虚丹': '金色', '浩元丹': '金色',
    '玄清丹': '红色',
    '混元丹': '彩色',
};
// Unique skill IDs for database
const SKILL_ID_MAP = {
    '玄雷天诀': 1, '焚焱天诀': 2, '太阴冥咒': 3, '玄甲真经': 4,
    '五气朝元': 5, '吸星大法': 6, '金钟神笈': 7, '回春要术': 8,
    '化血魔功': 9, '崔金断玉': 10, '万剑朝宗': 11, '法天象地': 12,
    '破甲秘术': 13, '普渡众仙': 14, '仁心真经': 15, '五色神诀': 16,
    '御火秘典': 17,
};
const ALL_SKILL_NAMES = Object.keys(game_1.ALL_SKILLS);
class DropService {
    /**
     * Generate battle rewards based on map config
     */
    async generateRewards(characterId, mapId) {
        const mapConfig = game_1.MAP_CONFIG.find(m => m.id === mapId);
        if (!mapConfig)
            throw new Error('Map not found');
        const monsters = game_1.MONSTER_CONFIG.filter(m => m.mapId === mapId);
        const expVariance = (base) => Math.max(1, Math.floor(base * (0.75 + Math.random() * 0.5)));
        const stoneVariance = (base) => Math.max(1, Math.floor(base * (0.75 + Math.random() * 0.5)));
        const totalExp = monsters.reduce((sum, m) => sum + expVariance(m.expReward), 0);
        const totalStones = monsters.reduce((sum, m) => sum + stoneVariance(m.stoneReward), 0);
        const items = [];
        const pillsToAdd = {};
        for (const monster of monsters) {
            // ── Equipment drop (equipment maps only) ──
            if (mapConfig.equipDropRate && mapConfig.equipDropRate > 0) {
                if ((0, utils_1.rollChance)(mapConfig.equipDropRate)) {
                    const equip = await this.generateEquipmentDrop(characterId, mapConfig);
                    if (equip)
                        items.push(equip);
                }
            }
            // ── Pill drop (pill maps only) ──
            if (mapConfig.pillDropRate && mapConfig.pillDropRate > 0) {
                if ((0, utils_1.rollChance)(mapConfig.pillDropRate)) {
                    const pill = this.generatePillDrop(mapConfig.pillQualityRatio);
                    if (pill) {
                        items.push(pill);
                        pillsToAdd[pill.name] = (pillsToAdd[pill.name] || 0) + pill.quantity;
                    }
                }
            }
            // ── Skill / 功法 drop (all maps) ──
            if (mapConfig.skillDropRate && mapConfig.skillDropRate > 0) {
                if ((0, utils_1.rollChance)(mapConfig.skillDropRate)) {
                    const skill = await this.generateSkillDrop(characterId, mapConfig.skillQualityRatio);
                    if (skill)
                        items.push(skill);
                }
            }
        }
        // Store pill drops in character inventory
        if (Object.keys(pillsToAdd).length > 0) {
            const character = await models_1.Character.findById(characterId);
            if (character) {
                for (const [pillName, qty] of Object.entries(pillsToAdd)) {
                    const current = character.pillInventory?.get(pillName) || 0;
                    character.pillInventory.set(pillName, current + qty);
                }
                await character.save();
            }
        }
        return {
            exp: totalExp,
            spiritStones: totalStones,
            items,
        };
    }
    /**
     * Generate a pill drop with quality filtered by the map's pill quality ratio
     */
    generatePillDrop(qualityRatio) {
        const rolledQuality = this.rollQuality(qualityRatio);
        // Find pills that match the rolled quality
        const matchingPills = Object.entries(PILL_QUALITIES)
            .filter(([, q]) => q === rolledQuality)
            .map(([name]) => name);
        if (matchingPills.length === 0)
            return null;
        const pillName = matchingPills[(0, utils_1.randomInt)(0, matchingPills.length - 1)];
        return {
            type: 'pill',
            name: pillName,
            quality: rolledQuality,
            quantity: 1,
        };
    }
    /**
     * Generate a skill/功法 drop with quality determined by the map's skill quality ratio
     */
    async generateSkillDrop(characterId, qualityRatio) {
        const rolledQuality = this.rollQuality(qualityRatio);
        const skillName = ALL_SKILL_NAMES[(0, utils_1.randomInt)(0, ALL_SKILL_NAMES.length - 1)];
        const skillId = SKILL_ID_MAP[skillName];
        if (!skillId)
            return null;
        // Upsert skill record (stack by skillId + rarity)
        await models_1.Skill.findOneAndUpdate({ characterId, skillId, rarity: rolledQuality }, { $inc: { quantity: 1 }, $setOnInsert: { skillName } }, { upsert: true });
        return {
            type: 'skill',
            name: skillName,
            quality: rolledQuality,
            quantity: 1,
        };
    }
    /**
     * Generate an equipment drop
     */
    async generateEquipmentDrop(characterId, mapConfig) {
        const quality = this.rollQuality(mapConfig.qualityRatio);
        const setConfig = game_1.EQUIPMENT_SETS[this.getSetNameForQuality(quality)];
        if (!setConfig)
            return null;
        const slots = Object.keys(setConfig.slots);
        const slotKey = slots[(0, utils_1.randomInt)(0, slots.length - 1)];
        const SLOT_PIECE_NAMES = {
            '武器': '武器', '头部': '头冠', '胸部': '胸甲',
            '手部': '手套', '腿部': '护腿', '脚部': '战靴',
            '法器': '法器', '披风': '披风',
        };
        const slotName = SLOT_PIECE_NAMES[slotKey] || slotKey;
        const slotIndex = ['武器', '头部', '胸部', '手部', '腿部', '脚部', '法器', '披风'].indexOf(slotKey);
        // Use canonical piece name from EQUIPMENT_PIECE_NAMES (e.g. "木剑" not "粗布武器")
        const pieceName = game_1.EQUIPMENT_PIECE_NAMES[setConfig.name]?.[slotKey]
            || `${setConfig.name.replace('套装', '')}${slotName}`;
        const baseAttr = this.randomizeBaseAttr(setConfig.slots[slotKey], quality);
        const affixes = [];
        const affixPool = ['气血上限', '普攻伤害', '技能伤害', '防御', '暴击率', '暴击伤害', '闪避', '攻击速度'];
        const usedTypes = new Set();
        for (let i = 0; i < setConfig.affixCount; i++) {
            // Filter out already-used types to prevent duplicates
            const available = affixPool.filter(t => !usedTypes.has(t));
            if (available.length === 0)
                break;
            const affixType = available[(0, utils_1.randomInt)(0, available.length - 1)];
            usedTypes.add(affixType);
            let value = (0, utils_1.randomAffixValue)(setConfig.affixRange);
            if (affixType === '暴击率' || affixType === '闪避') {
                value = Math.round(value / 10);
            }
            affixes.push({ type: affixType, value });
        }
        const equipment = new models_1.Equipment({
            characterId,
            equipSlot: slotIndex,
            slotName,
            quality,
            setName: setConfig.name,
            baseAttr,
            affixes,
            isEquipped: false,
        });
        await equipment.save();
        return {
            type: 'equipment',
            id: equipment._id.toString(),
            name: pieceName,
            quality,
            quantity: 1,
        };
    }
    rollQuality(ratioMap) {
        return (0, utils_1.weightedRandom)(ratioMap);
    }
    getSetNameForQuality(quality) {
        const mapping = {
            '白色': '粗布套装',
            '绿色': '青铜套装',
            '蓝色': '精钢套装',
            '紫色': '玄铁套装',
            '金色': '灵玉套装',
            '红色': '天罡套装',
            '彩色': '混沌套装',
        };
        return mapping[quality] || '粗布套装';
    }
    /**
     * Randomize base attributes within variance range based on quality
     */
    randomizeBaseAttr(baseAttr, quality) {
        const variance = game_1.EQUIPMENT_ATTR_VARIANCE[quality] || 0.3;
        const result = {};
        for (const [key, value] of Object.entries(baseAttr)) {
            if (key === 'dodge') {
                const min = value * (1 - variance);
                const max = value * (1 + variance);
                const raw = min + Math.random() * (max - min);
                result[key] = Math.max(0.01, Math.round(raw * 100) / 100);
            }
            else {
                const min = Math.max(1, Math.ceil(value * (1 - variance)));
                const max = Math.floor(value * (1 + variance));
                result[key] = (0, utils_1.randomInt)(min, max);
            }
        }
        return result;
    }
}
exports.DropService = DropService;
exports.dropService = new DropService();
//# sourceMappingURL=DropService.js.map