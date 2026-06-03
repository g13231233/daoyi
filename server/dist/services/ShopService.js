"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.shopService = exports.ShopService = void 0;
const models_1 = require("../models");
const middleware_1 = require("../middleware");
const game_1 = require("../types/game");
const SectService_1 = require("./SectService");
const utils_1 = require("../utils");
class ShopService {
    /**
     * Get free draw status
     */
    async getStatus(characterId) {
        const d = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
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
            // Paid draw: 原子扣减功法残卷，防止并发
            const result = await models_1.Character.findOneAndUpdate({ _id: characterId }, { $inc: { 'pillInventory.功法残卷': -1 } }, { new: true });
            if (!result)
                throw new middleware_1.AppError(2004, '角色不存在');
            // 检查扣减后是否负值（残卷不足）
            if ((result.pillInventory?.get('功法残卷') || -1) < 0) {
                await models_1.Character.findOneAndUpdate({ _id: characterId, 'pillInventory.功法残卷': { $lt: 0 } }, { $inc: { 'pillInventory.功法残卷': 1 } });
                throw new middleware_1.AppError(8002, '功法残卷不足');
            }
            // 清理零值
            if (result.pillInventory?.get('功法残卷') === 0) {
                result.pillInventory.delete('功法残卷');
                result.markModified('pillInventory');
                await result.save();
            }
            // Paid draw with better quality odds
            return this.generateSkillDraw(characterId, false, true);
        }
        // Free draw
        const d = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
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
            // Paid draw: 原子扣减天机密令，防止并发
            const result = await models_1.Character.findOneAndUpdate({ _id: characterId }, { $inc: { 'pillInventory.天机密令': -1 } }, { new: true });
            if (!result)
                throw new middleware_1.AppError(2004, '角色不存在');
            if ((result.pillInventory?.get('天机密令') || -1) < 0) {
                await models_1.Character.findOneAndUpdate({ _id: characterId, 'pillInventory.天机密令': { $lt: 0 } }, { $inc: { 'pillInventory.天机密令': 1 } });
                throw new middleware_1.AppError(8002, '天机密令不足');
            }
            if (result.pillInventory?.get('天机密令') === 0) {
                result.pillInventory.delete('天机密令');
                result.markModified('pillInventory');
                await result.save();
            }
            return this.generatePillDraw(characterId, false);
        }
        // Free draw
        const d = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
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
        const skillId = game_1.SKILL_ID_MAP[skillName];
        if (!skillId)
            return null;
        // Atomically upsert skill quantity to prevent race conditions
        await models_1.Skill.findOneAndUpdate({ characterId, skillId, rarity: quality }, { $inc: { quantity: 1 }, $setOnInsert: { skillName } }, { upsert: true, new: true });
        // 宗门每日任务：宝库抽取
        const char = await models_1.Character.findById(characterId).select('sectId');
        if (char?.sectId) {
            SectService_1.sectService.updateMissionProgress(characterId, 'daily', 8, 1).catch(() => { });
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
            // 检查背包容量
            if (!character.pillInventory?.has(pillName)) {
                const equipCount = await models_1.Equipment.countDocuments({ characterId, isEquipped: false });
                const skillCount = await models_1.Skill.countDocuments({ characterId });
                const usedSlots = equipCount + skillCount + (character.pillInventory?.size || 0) + (character.materialInventory?.size || 0);
                if (usedSlots >= character.bagCapacity) {
                    throw new middleware_1.AppError(9001, '背包空间不足');
                }
            }
            const currentQty = character.pillInventory?.get(pillName) || 0;
            character.pillInventory.set(pillName, currentQty + 1);
            await character.save();
        }
        // 宗门每日任务：宝库抽取
        if (character?.sectId) {
            SectService_1.sectService.updateMissionProgress(characterId, 'daily', 8, 1).catch(() => { });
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