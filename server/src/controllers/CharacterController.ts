import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Character, Equipment, Skill } from '../models';
import { characterService, attributeService } from '../services';
import { generateSkillDescription } from './SkillController';
import { ALL_SKILLS, EQUIPMENT_PIECE_NAMES, stripSetQuality } from '../types/game';
import { config } from '../config';
import { TITLE_CONFIG_MAP } from '../data/titles';

function computeItemName(setName: string, slotName: string): string {
  const baseName = stripSetQuality(setName);
  const names = EQUIPMENT_PIECE_NAMES[baseName];
  if (!names) return `${baseName.replace('套装', '')}${slotName}`;
  if (names[slotName]) return names[slotName];
  const SLOT_DISPLAY_TO_INTERNAL: Record<string, string> = {
    '武器': '武器', '头冠': '头部', '胸甲': '胸部',
    '手套': '手部', '护腿': '腿部', '战靴': '脚部',
  };
  const internalKey = SLOT_DISPLAY_TO_INTERNAL[slotName];
  if (internalKey && names[internalKey]) return names[internalKey];
  return `${baseName.replace('套装', '')}${slotName}`;
}

export class CharacterController {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const { name, gender } = req.body;
      const userId = req.user!.userId;

      if (!name || !gender) {
        return res.status(400).json({ code: 1005, message: '角色名和性别不能为空', data: null });
      }
      if (!['male', 'female'].includes(gender)) {
        return res.status(400).json({ code: 1005, message: '性别无效', data: null });
      }

      const result = await characterService.createCharacter(userId, name, gender);
      res.json({ code: 0, message: '角色创建成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async info(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.userId;
      const result = await characterService.getCharacterInfo(userId);
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async publicInfo(req: Request, res: Response, next: NextFunction) {
    try {
      const { characterId } = req.params;
      const character = await Character.findById(characterId).select('name realm realmLevel gender avatar activeTitle nameEffect equippedSkills pillBuffs');
      if (!character) {
        return res.status(404).json({ code: 2004, message: '角色不存在', data: null });
      }

      const attrs = await attributeService.getEffectiveAttributes(character._id);

      // Public equipment data — strip internal IDs, only expose display fields
      const equipmentDocs = await Equipment.find({ characterId: character._id, isEquipped: true });
      const equipment = equipmentDocs.map(doc => ({
        itemName: (doc as any).itemName,
        slotName: doc.slotName,
        quality: doc.quality,
        setName: doc.setName,
        baseAttr: doc.baseAttr,
        enhanceLevel: doc.enhanceLevel,
        enchant: doc.enchant || null,
      }));

      // Public skill data — strip internal _id
      let skills: any[] = [];
      if (character.equippedSkills && character.equippedSkills.length > 0) {
        const skillDocs = await Skill.find({ _id: { $in: character.equippedSkills } }).lean();
        skills = skillDocs.map((s: any) => {
          const config = ALL_SKILLS[s.skillName as keyof typeof ALL_SKILLS];
          return {
            skillName: s.skillName,
            rarity: s.rarity,
            description: config
              ? generateSkillDescription(s.skillName, s.rarity, config as any)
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
              : `${config.cdnBaseUrl}${character.avatar}`
            : null,
          activeTitle: character.activeTitle || null,
          nameEffect: character.nameEffect || '',
          activeTitleName: character.activeTitle ? (TITLE_CONFIG_MAP[character.activeTitle]?.name || character.activeTitle) : null,
          activeTitleColor: character.activeTitle ? (TITLE_CONFIG_MAP[character.activeTitle]?.color || null) : null,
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
          pillBuffs: (character.pillBuffs || []).filter((b: any) => b.expiresAt && new Date(b.expiresAt) > new Date()),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async breakthrough(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.userId;
      const { pillCount = 0 } = req.body;
      if (pillCount < 0 || !Number.isInteger(pillCount)) {
        return res.status(400).json({ code: 1005, message: '丹药数量无效', data: null });
      }
      const result = await characterService.breakthrough(userId, pillCount);
      res.json({ code: 0, message: result.success ? '突破成功' : '突破失败', data: result });
    } catch (error) {
      next(error);
    }
  }

  async syncCultivation(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.userId;
      const { expGained = 0 } = req.body;
      const result = await characterService.syncCultivationExp(userId, expGained);
      res.json({ code: 0, message: '修炼进度已保存', data: result });
    } catch (error) {
      next(error);
    }
  }

  async toggleCultivation(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.userId;
      const result = await characterService.toggleCultivation(userId);
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async setBonuses(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.userId;
      const character = await Character.findOne({ userId: new mongoose.Types.ObjectId(userId) });
      if (!character) {
        return res.status(404).json({ code: 2004, message: '角色不存在', data: null });
      }
      const result = await attributeService.getSetBonusInfo(character._id);
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async uploadAvatar(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.userId;
      const { avatar } = req.body;
      if (!avatar) {
        return res.status(400).json({ code: 1005, message: '头像数据不能为空', data: null });
      }
      const result = await characterService.uploadAvatar(userId, avatar);
      res.json({ code: 0, message: '头像上传成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async claimOfflineExp(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.userId;
      const result = await characterService.claimOfflineExp(userId);
      const hasExp = result.expGain > 0;
      res.json({ code: 0, message: hasExp ? '领取成功' : '暂无可领取的离线经验', data: result });
    } catch (error) {
      next(error);
    }
  }
}

export const characterController = new CharacterController();
