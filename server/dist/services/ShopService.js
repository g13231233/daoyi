"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.shopService = exports.ShopService = void 0;
const models_1 = require("../models");
const middleware_1 = require("../middleware");
const game_1 = require("../types/game");
const utils_1 = require("../utils");
class ShopService {
    /**
     * Get free draw status
     */
    async getStatus(characterId) {
        const today = new Date().toISOString().split('T')[0];
        const dailyRecord = await models_1.DailyRecord.findOne({ characterId, date: today });
        return {
            skillFreeAvailable: !dailyRecord?.freeDrawSkill,
            pillFreeAvailable: !dailyRecord?.freeDrawPill,
        };
    }
    /**
     * Draw a skill (free or paid using 功法残卷)
     */
    async drawSkill(characterId, paid = false) {
        if (paid) {
            // Paid draw: deduct 1 功法残卷 from pillInventory
            const character = await models_1.Character.findById(characterId);
            if (!character)
                throw new middleware_1.AppError(2004, '角色不存在');
            const currentScrolls = character.pillInventory?.get('功法残卷') || 0;
            if (currentScrolls < 1) {
                throw new middleware_1.AppError(8002, '功法残卷不足');
            }
            if (currentScrolls <= 1) {
                character.pillInventory.delete('功法残卷');
            }
            else {
                character.pillInventory.set('功法残卷', currentScrolls - 1);
            }
            await character.save();
            // Paid draw with better quality odds
            return this.generateSkillDraw(characterId, false, true);
        }
        // Free draw
        const today = new Date().toISOString().split('T')[0];
        let dailyRecord = await models_1.DailyRecord.findOne({ characterId, date: today });
        if (!dailyRecord || !dailyRecord.freeDrawSkill) {
            if (!dailyRecord) {
                dailyRecord = new models_1.DailyRecord({ characterId, date: today });
            }
            dailyRecord.freeDrawSkill = true;
            await dailyRecord.save();
            return this.generateSkillDraw(characterId, true, false);
        }
        throw new middleware_1.AppError(8001, '免费抽取已用完，下次重置时间早上6点');
    }
    /**
     * Draw a pill (free or paid using 天机密令)
     */
    async drawPill(characterId, paid = false) {
        if (paid) {
            // Paid draw: deduct 1 天机密令 from pillInventory
            const character = await models_1.Character.findById(characterId);
            if (!character)
                throw new middleware_1.AppError(2004, '角色不存在');
            const currentTokens = character.pillInventory?.get('天机密令') || 0;
            if (currentTokens < 1) {
                throw new middleware_1.AppError(8002, '天机密令不足');
            }
            if (currentTokens <= 1) {
                character.pillInventory.delete('天机密令');
            }
            else {
                character.pillInventory.set('天机密令', currentTokens - 1);
            }
            await character.save();
            return this.generatePillDraw(characterId, false);
        }
        // Free draw
        const today = new Date().toISOString().split('T')[0];
        let dailyRecord = await models_1.DailyRecord.findOne({ characterId, date: today });
        if (!dailyRecord || !dailyRecord.freeDrawPill) {
            if (!dailyRecord) {
                dailyRecord = new models_1.DailyRecord({ characterId, date: today });
            }
            dailyRecord.freeDrawPill = true;
            await dailyRecord.save();
            return this.generatePillDraw(characterId, true);
        }
        throw new middleware_1.AppError(8001, '免费抽取已用完，下次重置时间早上6点');
    }
    async generateSkillDraw(characterId, isFree, isPaid = false) {
        const skillNames = Object.keys(game_1.ALL_SKILLS);
        const skillName = skillNames[(0, utils_1.randomInt)(0, skillNames.length - 1)];
        let quality;
        const rand = Math.random();
        if (isPaid) {
            // Better quality odds for paid draw
            if (rand < 0.15)
                quality = '白色';
            else if (rand < 0.30)
                quality = '绿色';
            else if (rand < 0.50)
                quality = '蓝色';
            else if (rand < 0.70)
                quality = '紫色';
            else if (rand < 0.85)
                quality = '金色';
            else if (rand < 0.95)
                quality = '红色';
            else
                quality = '彩色';
        }
        else {
            // Free draw quality probability
            if (rand < 0.40)
                quality = '白色';
            else if (rand < 0.65)
                quality = '绿色';
            else if (rand < 0.82)
                quality = '蓝色';
            else if (rand < 0.92)
                quality = '紫色';
            else if (rand < 0.97)
                quality = '金色';
            else if (rand < 0.995)
                quality = '红色';
            else
                quality = '彩色';
        }
        // Assign skill ID
        const skillId = Object.keys(game_1.ALL_SKILLS).indexOf(skillName) + 1;
        // Check if character already has this skill at this rarity
        let skill = await models_1.Skill.findOne({ characterId, skillId, rarity: quality });
        if (skill) {
            skill.quantity += 1;
            await skill.save();
        }
        else {
            skill = new models_1.Skill({
                characterId,
                skillId,
                skillName,
                rarity: quality,
                quantity: 1,
            });
            await skill.save();
        }
        return {
            name: skillName,
            quality,
            quantity: 1,
            isFree,
            isPaid,
        };
    }
    async generatePillDraw(characterId, isFree) {
        const pillNames = Object.keys(game_1.PILL_CONFIG);
        const pillName = pillNames[(0, utils_1.randomInt)(0, pillNames.length - 1)];
        // Add pill to character's pillInventory
        const character = await models_1.Character.findById(characterId);
        if (character) {
            const currentQty = character.pillInventory?.get(pillName) || 0;
            character.pillInventory.set(pillName, currentQty + 1);
            await character.save();
        }
        return {
            name: pillName,
            quality: null,
            quantity: 1,
            isFree,
        };
    }
}
exports.ShopService = ShopService;
exports.shopService = new ShopService();
//# sourceMappingURL=ShopService.js.map