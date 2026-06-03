"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.characterController = exports.CharacterController = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const models_1 = require("../models");
const services_1 = require("../services");
const SkillController_1 = require("./SkillController");
const game_1 = require("../types/game");
const config_1 = require("../config");
const titles_1 = require("../data/titles");
function computeItemName(setName, slotName) {
    const baseName = (0, game_1.stripSetQuality)(setName);
    const names = game_1.EQUIPMENT_PIECE_NAMES[baseName];
    if (!names)
        return `${baseName.replace('套装', '')}${slotName}`;
    if (names[slotName])
        return names[slotName];
    const SLOT_DISPLAY_TO_INTERNAL = {
        '武器': '武器', '头冠': '头部', '胸甲': '胸部',
        '手套': '手部', '护腿': '腿部', '战靴': '脚部',
    };
    const internalKey = SLOT_DISPLAY_TO_INTERNAL[slotName];
    if (internalKey && names[internalKey])
        return names[internalKey];
    return `${baseName.replace('套装', '')}${slotName}`;
}
class CharacterController {
    async create(req, res, next) {
        try {
            const { name, gender } = req.body;
            const userId = req.user.userId;
            if (!name || !gender) {
                return res.status(400).json({ code: 1005, message: '角色名和性别不能为空', data: null });
            }
            if (!['male', 'female'].includes(gender)) {
                return res.status(400).json({ code: 1005, message: '性别无效', data: null });
            }
            const result = await services_1.characterService.createCharacter(userId, name, gender);
            res.json({ code: 0, message: '角色创建成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async info(req, res, next) {
        try {
            const userId = req.user.userId;
            const result = await services_1.characterService.getCharacterInfo(userId);
            res.json({ code: 0, message: '成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async publicInfo(req, res, next) {
        try {
            const { characterId } = req.params;
            const character = await models_1.Character.findById(characterId).select('name realm realmLevel gender avatar activeTitle nameEffect equippedSkills pillBuffs');
            if (!character) {
                return res.status(404).json({ code: 2004, message: '角色不存在', data: null });
            }
            const attrs = await services_1.attributeService.getEffectiveAttributes(character._id);
            // Full equipment data (use Mongoose docs so toJSON virtuals include itemName)
            const equipmentDocs = await models_1.Equipment.find({ characterId: character._id, isEquipped: true });
            const equipment = equipmentDocs.map(doc => doc.toJSON());
            // Full skill data with descriptions
            let skills = [];
            if (character.equippedSkills && character.equippedSkills.length > 0) {
                const skillDocs = await models_1.Skill.find({ _id: { $in: character.equippedSkills } }).lean();
                skills = skillDocs.map((s) => {
                    const config = game_1.ALL_SKILLS[s.skillName];
                    return {
                        _id: s._id,
                        skillName: s.skillName,
                        rarity: s.rarity,
                        description: config
                            ? (0, SkillController_1.generateSkillDescription)(s.skillName, s.rarity, config)
                            : '',
                        skillType: config?.type || '',
                    };
                });
            }
            res.json({
                code: 0,
                message: '成功',
                data: {
                    characterId: character._id.toString(),
                    name: character.name,
                    realm: character.realm,
                    realmLevel: character.realmLevel,
                    gender: character.gender,
                    avatar: character.avatar
                        ? character.avatar.startsWith('data:')
                            ? character.avatar
                            : `${config_1.config.cdnBaseUrl}${character.avatar}`
                        : null,
                    activeTitle: character.activeTitle || null,
                    nameEffect: character.nameEffect || '',
                    activeTitleName: character.activeTitle ? (titles_1.TITLE_CONFIG_MAP[character.activeTitle]?.name || character.activeTitle) : null,
                    activeTitleColor: character.activeTitle ? (titles_1.TITLE_CONFIG_MAP[character.activeTitle]?.color || null) : null,
                    attributes: {
                        maxHp: attrs.maxHp,
                        attack: attrs.attack,
                        skill: attrs.skill,
                        defense: attrs.defense,
                        critRate: attrs.critRate,
                        critDmg: attrs.critDmg,
                        dodge: attrs.dodge,
                        speed: attrs.speed,
                    },
                    equipment,
                    skills,
                    equippedSkillIds: character.equippedSkills || [],
                    pillBuffs: (character.pillBuffs || []).filter((b) => b.expiresAt && new Date(b.expiresAt) > new Date()),
                },
            });
        }
        catch (error) {
            next(error);
        }
    }
    async breakthrough(req, res, next) {
        try {
            const userId = req.user.userId;
            const { pillCount = 0 } = req.body;
            if (pillCount < 0 || !Number.isInteger(pillCount)) {
                return res.status(400).json({ code: 1005, message: '丹药数量无效', data: null });
            }
            const result = await services_1.characterService.breakthrough(userId, pillCount);
            res.json({ code: 0, message: result.success ? '突破成功' : '突破失败', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async syncCultivation(req, res, next) {
        try {
            const userId = req.user.userId;
            const { expGained = 0 } = req.body;
            const result = await services_1.characterService.syncCultivationExp(userId, expGained);
            res.json({ code: 0, message: '修炼进度已保存', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async toggleCultivation(req, res, next) {
        try {
            const userId = req.user.userId;
            const result = await services_1.characterService.toggleCultivation(userId);
            res.json({ code: 0, message: '成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async setBonuses(req, res, next) {
        try {
            const userId = req.user.userId;
            const character = await models_1.Character.findOne({ userId: new mongoose_1.default.Types.ObjectId(userId) });
            if (!character) {
                return res.status(404).json({ code: 2004, message: '角色不存在', data: null });
            }
            const result = await services_1.attributeService.getSetBonusInfo(character._id);
            res.json({ code: 0, message: '成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async uploadAvatar(req, res, next) {
        try {
            const userId = req.user.userId;
            const { avatar } = req.body;
            if (!avatar) {
                return res.status(400).json({ code: 1005, message: '头像数据不能为空', data: null });
            }
            const result = await services_1.characterService.uploadAvatar(userId, avatar);
            res.json({ code: 0, message: '头像上传成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async claimOfflineExp(req, res, next) {
        try {
            const userId = req.user.userId;
            const result = await services_1.characterService.claimOfflineExp(userId);
            res.json({ code: 0, message: '领取成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.CharacterController = CharacterController;
exports.characterController = new CharacterController();
//# sourceMappingURL=CharacterController.js.map