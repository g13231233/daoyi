"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.skillController = exports.SkillController = void 0;
exports.generateSkillDescription = generateSkillDescription;
const mongoose_1 = __importDefault(require("mongoose"));
const models_1 = require("../models");
const middleware_1 = require("../middleware");
const services_1 = require("../services");
const utils_1 = require("../utils");
const game_1 = require("../types/game");
/** Format a decimal (e.g. 0.80) as percentage string (e.g. "80%") */
function pct(v) {
    const p = v * 100;
    const formatted = p % 1 === 0 ? p.toString() : parseFloat(p.toFixed(2)).toString();
    return formatted + '%';
}
/** Generate a description string with actual numerical values for a skill at a given rarity */
function generateSkillDescription(skillName, rarity, config) {
    if (config.type === 'active') {
        const d = config.damageByRarity?.[rarity];
        if (!d)
            return config.description || '';
        if (skillName === '焚焱天诀') {
            const healBlockText = rarity === '彩色' ? '（附带禁疗）' : '';
            return `对全体目标造成 ${pct(d.multiplier)} 技能伤害并点燃，每秒造成目标最大气血 ${pct(d.burnDps)} 的燃烧伤害持续 ${d.burnDuration} 秒${healBlockText}，冷却 ${d.cooldown} 秒`;
        }
        if (skillName === '玄冰天诀') {
            return `对目标造成 ${pct(d.multiplier)} 技能伤害，附加寒蚀效果降低攻速 ${pct(d.slowPct)} 并使其受到伤害增加 ${pct(d.vulnPct)}，持续 ${d.debuffDuration} 秒，冷却 ${d.cooldown} 秒`;
        }
        if (skillName === '厚土天诀') {
            return `对目标造成 ${pct(d.multiplier)} 技能伤害，并获得最大气血 ${pct(d.shieldPct)} 的护盾，冷却 ${d.cooldown} 秒`;
        }
        if (skillName === '金刚天诀') {
            return `对目标造成 ${pct(d.multiplier)} 技能伤害（无视 ${pct(d.ignoreDefPct)} 防御），对气血低于 ${pct(d.executeThresh)} 的目标额外造成 ${pct(d.executeBonus)} 斩杀伤害，冷却 ${d.cooldown} 秒`;
        }
        if (skillName === '青木天诀') {
            return `对目标造成 ${pct(d.multiplier)} 技能伤害，立即恢复最大气血 ${pct(d.healPct)}，并附加每秒恢复 ${pct(d.hotPct)} 的持续恢复效果持续 ${d.hotDuration} 秒，冷却 ${d.cooldown} 秒`;
        }
        // Default active (玄雷天诀)
        return `雷劫攻击，对目标造成 ${pct(d.multiplier)} 技能伤害 × ${d.hits} 次，冷却 ${d.cooldown} 秒`;
    }
    if (config.type === 'passive') {
        const e = config.effectByRarity?.[rarity];
        if (!e)
            return config.description || '';
        switch (skillName) {
            case '太阴冥咒':
                return `被攻击时 ${pct(e.triggerRate)} 概率召唤心魔反击，造成 ${pct(e.damagePct)} 普攻伤害`;
            case '玄甲真经':
                return `受到的所有伤害减少 ${pct(e.dmgReduction)}`;
            case '五气朝元':
                return `窃取对敌人造成伤害的 ${pct(e.stealRate)} 恢复气血`;
            case '吸星大法':
                return `击杀敌人时额外获得 ${pct(e.expBonus)} 战斗经验`;
            case '金钟神笈':
                return `受到伤害后获得最大气血 ${pct(e.shieldPct)} 的护盾`;
            case '回春要术':
                return `每秒恢复最大气血的 ${pct(e.regenPct)} 血量`;
            case '化血魔功':
                return `每秒消耗最大气血 ${pct(e.hpCostPct)}，增加攻速 ${pct(e.atkSpeedPct)}`;
            case '崔金断玉':
                return `增加 ${pct(e.attackPct)} 普攻伤害和 ${pct(e.skillPct)} 技能伤害`;
            case '万剑朝宗':
                return `普攻 ${pct(e.triggerRate)} 概率召唤飞剑造成 ${pct(e.swordDmgPct)} 普攻伤害`;
            case '法天象地':
                return `最大气血上限+${pct(e.hpPct)}`;
            case '破甲秘术':
                return `普攻穿透 ${pct(e.penetratePct)} 护盾`;
            case '普渡众仙':
                return `每位在线道友增加 ${pct(e.perPlayerPct)} 修炼速度，最高 ${pct(e.maxPct)}`;
            case '仁心真经':
                return `自身被攻击时，治疗全体队友 ${pct(e.teamHealPct)} 普攻伤害的气血`;
            case '五色神诀':
                return `减少针对自身的偷取气血效果 ${pct(e.reductionPct)}`;
            case '御火秘典':
                return `降低受到的点燃伤害 ${pct(e.burnReduction)}，被点燃时增加闪避 ${pct(e.burnDodgePct)}（上限50%）`;
            default:
                return config.description || '';
        }
    }
    return config.description || '';
}
class SkillController {
    async list(req, res, next) {
        try {
            const character = await (0, utils_1.requireCharacter)(req.user.userId);
            const characterId = character._id;
            const skills = await models_1.Skill.find({ characterId });
            const schemes = await models_1.SkillScheme.find({ characterId });
            // 计算各功法在所有方案 + 当前已装备中的总数量（同一个 _id 可能出现在多个方案）
            const equippedCountByKey = {};
            for (const s of schemes) {
                const schemeSkillDocs = await models_1.Skill.find({ _id: { $in: s.skillIds }, characterId });
                for (const sk of schemeSkillDocs) {
                    const key = `${sk.skillName}|${sk.rarity}`;
                    equippedCountByKey[key] = (equippedCountByKey[key] || 0) + 1;
                }
            }
            // 只计入 equippedSkills 中未被方案保存的部分（装备了但尚未保存方案）
            if (character.equippedSkills?.length) {
                const equippedInSchemes = new Set(schemes.flatMap(s => s.skillIds.map((id) => id.toString())));
                const activeSkillDocs = await models_1.Skill.find({ _id: { $in: character.equippedSkills }, characterId });
                for (const sk of activeSkillDocs) {
                    if (equippedInSchemes.has(sk._id.toString()))
                        continue;
                    const key = `${sk.skillName}|${sk.rarity}`;
                    equippedCountByKey[key] = (equippedCountByKey[key] || 0) + 1;
                }
            }
            // 返回剩余数量（quantity - 已装备数），由前端决定是否显示剩余 0 的功法
            const enriched = skills.map(s => {
                const key = `${s.skillName}|${s.rarity}`;
                const used = equippedCountByKey[key] || 0;
                const remaining = s.quantity - used;
                const config = game_1.ALL_SKILLS[s.skillName];
                return {
                    ...s.toObject(),
                    quantity: Math.max(0, remaining),
                    description: config
                        ? generateSkillDescription(s.skillName, s.rarity, config)
                        : '',
                    skillType: config?.type || '',
                };
            });
            res.json({ code: 0, message: '成功', data: { skills: enriched, schemes } });
        }
        catch (error) {
            next(error);
        }
    }
    async equip(req, res, next) {
        try {
            const { skillId } = req.body;
            const character = await (0, utils_1.requireCharacter)(req.user.userId);
            const characterId = character._id;
            const skill = await models_1.Skill.findOne({ _id: new mongoose_1.default.Types.ObjectId(skillId), characterId });
            if (!skill)
                throw new middleware_1.AppError(4001, '功法不存在');
            // Check slot limit based on realm
            const realmOrder = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '仙尊', '圣尊', '道尊'];
            const realmIndex = realmOrder.indexOf(character.realm);
            const maxSlots = Math.min(realmIndex + 1, 5);
            if (character.equippedSkills.length >= maxSlots) {
                const maxedOut = maxSlots >= 5;
                const msg = maxedOut
                    ? `功法栏已满（已达上限${maxSlots}个）`
                    : `功法栏已满（当前上限${maxSlots}个），突破至「${realmOrder[realmIndex + 1]}」可解锁更多`;
                throw new middleware_1.AppError(4002, msg);
            }
            // Load already equipped skill docs for validation
            const equippedDocs = character.equippedSkills.length > 0
                ? await models_1.Skill.find({ _id: { $in: character.equippedSkills }, characterId })
                : [];
            // Type-based limit check (active ≤ 1, passive ≤ 4)
            const skillConfig = game_1.ALL_SKILLS[skill.skillName];
            if (skillConfig?.type === 'active') {
                const hasActive = equippedDocs.some(s => {
                    const config = game_1.ALL_SKILLS[s.skillName];
                    return config?.type === 'active';
                });
                if (hasActive) {
                    throw new middleware_1.AppError(4002, '主动功法只能装备一个');
                }
            }
            else if (skillConfig?.type === 'passive') {
                const passiveCount = equippedDocs.filter(s => {
                    const config = game_1.ALL_SKILLS[s.skillName];
                    return config?.type === 'passive';
                }).length;
                if (passiveCount >= 4) {
                    throw new middleware_1.AppError(4002, '被动功法槽已满（最多4个）');
                }
            }
            // Check for duplicate skill name (regardless of rarity)
            if (equippedDocs.some(s => s.skillName === skill.skillName)) {
                throw new middleware_1.AppError(4003, `同名功法「${skill.skillName}」已装备`);
            }
            character.equippedSkills.push(skill._id);
            await character.save();
            // 自动保存到当前方案
            await this.saveCurrentScheme(characterId, character);
            // Recalc passive skill bonuses
            await services_1.attributeService.recalcSkillBonuses(characterId);
            res.json({ code: 0, message: '装备成功', data: { equipped: true } });
        }
        catch (error) {
            next(error);
        }
    }
    async unequip(req, res, next) {
        try {
            const character = await (0, utils_1.requireCharacter)(req.user.userId);
            const characterId = character._id;
            const { skillId } = req.body;
            character.equippedSkills = character.equippedSkills.filter(id => !id.equals(new mongoose_1.default.Types.ObjectId(skillId)));
            await character.save();
            // 自动保存到当前方案
            await this.saveCurrentScheme(characterId, character);
            // Recalc passive skill bonuses
            await services_1.attributeService.recalcSkillBonuses(characterId);
            res.json({ code: 0, message: '卸下成功', data: { unequipped: true } });
        }
        catch (error) {
            next(error);
        }
    }
    /** 将角色的当前 equippedSkills 自动保存到当前方案 */
    async saveCurrentScheme(characterId, character) {
        try {
            const schemeIndex = character.skillSchemeIndex || 1;
            const scheme = await models_1.SkillScheme.findOne({ characterId, schemeIndex });
            const name = (scheme?.name && scheme.name !== '默认方案') ? scheme.name : `方案${schemeIndex}`;
            await models_1.SkillScheme.findOneAndUpdate({ characterId, schemeIndex }, { name, skillIds: character.equippedSkills }, { upsert: true });
        }
        catch { /* 自动保存失败不影响主操作 */ }
    }
    async unequipAll(req, res, next) {
        try {
            const character = await (0, utils_1.requireCharacter)(req.user.userId);
            const characterId = character._id;
            character.equippedSkills = [];
            await character.save();
            // 自动保存到当前方案
            await this.saveCurrentScheme(characterId, character);
            await services_1.attributeService.recalcSkillBonuses(characterId);
            res.json({ code: 0, message: '已全部卸下', data: { unequipped: true } });
        }
        catch (error) {
            next(error);
        }
    }
    async getSchemes(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const schemes = await models_1.SkillScheme.find({ characterId });
            res.json({ code: 0, message: '成功', data: schemes });
        }
        catch (error) {
            next(error);
        }
    }
    async saveScheme(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { schemeIndex, name, skillIds = [] } = req.body;
            // Validate no duplicate skill names in scheme
            if (skillIds.length > 0) {
                const schemeSkills = await models_1.Skill.find({
                    _id: { $in: skillIds.map((id) => new mongoose_1.default.Types.ObjectId(id)) },
                    characterId,
                });
                const names = schemeSkills.map(s => s.skillName);
                if (new Set(names).size !== names.length) {
                    throw new middleware_1.AppError(4003, '方案中包含同名功法');
                }
                // Type-based limit check (active ≤ 1, passive ≤ 4)
                const activeCount = schemeSkills.filter(s => {
                    const config = game_1.ALL_SKILLS[s.skillName];
                    return config?.type === 'active';
                }).length;
                if (activeCount > 1) {
                    throw new middleware_1.AppError(4003, '主动功法最多只能装备一个');
                }
                const passiveCount = schemeSkills.filter(s => {
                    const config = game_1.ALL_SKILLS[s.skillName];
                    return config?.type === 'passive';
                }).length;
                if (passiveCount > 4) {
                    throw new middleware_1.AppError(4003, '被动功法最多只能装备四个');
                }
                // 检查要保存的功法是否已装备在其他方案中（同名同色按 quantity 校验，不同色视为不同功法）
                const otherSchemes = await models_1.SkillScheme.find({
                    characterId,
                    schemeIndex: { $ne: schemeIndex },
                });
                if (otherSchemes.length > 0) {
                    const otherIds = otherSchemes.flatMap(s => s.skillIds);
                    if (otherIds.length > 0) {
                        const otherSkills = await models_1.Skill.find({ _id: { $in: otherIds }, characterId });
                        const otherCountByKey = {};
                        for (const os of otherSkills) {
                            const key = `${os.skillName}|${os.rarity}`;
                            otherCountByKey[key] = (otherCountByKey[key] || 0) + 1;
                        }
                        for (const sk of schemeSkills) {
                            const key = `${sk.skillName}|${sk.rarity}`;
                            const usedInOther = otherCountByKey[key] || 0;
                            if (usedInOther >= sk.quantity) {
                                throw new middleware_1.AppError(4003, `「${sk.skillName}(${sk.rarity})」已装备在其他方案中，无法重复保存`);
                            }
                        }
                    }
                }
            }
            await models_1.SkillScheme.findOneAndUpdate({ characterId, schemeIndex }, { name, skillIds: skillIds.map((id) => new mongoose_1.default.Types.ObjectId(id)) }, { upsert: true });
            res.json({ code: 0, message: '保存成功', data: { saved: true } });
        }
        catch (error) {
            next(error);
        }
    }
    async switchScheme(req, res, next) {
        try {
            const { schemeIndex } = req.body;
            const character = await (0, utils_1.requireCharacter)(req.user.userId);
            const characterId = character._id;
            const scheme = await models_1.SkillScheme.findOne({ characterId, schemeIndex });
            // Cannot switch schemes during battle
            if (character.isInBattle) {
                throw new middleware_1.AppError(4005, '战斗中无法切换功法方案');
            }
            if (scheme && scheme.skillIds.length > 0) {
                // Validate no duplicate skill names in scheme
                const schemeSkills = await models_1.Skill.find({
                    _id: { $in: scheme.skillIds },
                    characterId,
                });
                const names = schemeSkills.map(s => s.skillName);
                if (new Set(names).size !== names.length) {
                    throw new middleware_1.AppError(4003, '方案中包含同名功法，无法切换');
                }
                // Type-based limit check
                const activeCount = schemeSkills.filter(s => {
                    const config = game_1.ALL_SKILLS[s.skillName];
                    return config?.type === 'active';
                }).length;
                if (activeCount > 1) {
                    throw new middleware_1.AppError(4003, '主动功法最多只能装备一个，无法切换');
                }
                const passiveCount = schemeSkills.filter(s => {
                    const config = game_1.ALL_SKILLS[s.skillName];
                    return config?.type === 'passive';
                }).length;
                if (passiveCount > 4) {
                    throw new middleware_1.AppError(4003, '被动功法最多只能装备四个，无法切换');
                }
                character.equippedSkills = scheme.skillIds;
            }
            else {
                // 未保存的方案：清空已装备功法
                character.equippedSkills = [];
            }
            character.skillSchemeIndex = schemeIndex;
            await character.save();
            // Recalc passive skill bonuses after scheme switch
            await services_1.attributeService.recalcSkillBonuses(characterId);
            res.json({ code: 0, message: '切换成功', data: { switched: true } });
        }
        catch (error) {
            next(error);
        }
    }
    async toggleLock(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { skillId } = req.body;
            if (!skillId)
                throw new middleware_1.AppError(1005, '缺少参数');
            const skill = await models_1.Skill.findOne({ _id: skillId, characterId });
            if (!skill)
                throw new middleware_1.AppError(4001, '功法不存在');
            skill.locked = !skill.locked;
            await skill.save();
            res.json({ code: 0, message: skill.locked ? '已锁定' : '已解锁', data: { locked: skill.locked } });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.SkillController = SkillController;
exports.skillController = new SkillController();
//# sourceMappingURL=SkillController.js.map