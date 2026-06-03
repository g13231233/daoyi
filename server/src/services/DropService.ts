import mongoose from 'mongoose';
import { MAP_CONFIG, MONSTER_CONFIG, EQUIPMENT_SETS, EQUIPMENT_PIECE_NAMES, EQUIPMENT_QUALITIES, EQUIPMENT_ATTR_VARIANCE, MAP_SET_THEME, stripSetQuality, ALL_SKILLS, SKILL_ID_MAP, ENCHANT_MATERIALS } from '../types/game';
import { Equipment, Character, Skill } from '../models';
import { weightedRandom, rollChance, randomInt, randomAffixValue } from '../utils';

const ALL_SKILL_NAMES = Object.keys(ALL_SKILLS);

// Herb quality mapping (name → quality color)
const HERB_QUALITIES: Record<string, string> = {
  '凝露草': '白色', '青铜叶': '白色',
  '血玉参': '绿色', '青灵藤': '绿色',
  '紫纹花': '蓝色', '冰晶草': '蓝色',
  '千年灵芝': '紫色', '龙须藤': '紫色',
  '金纹果': '金色', '天元花': '金色',
  '龙血芝': '红色', '九阳草': '红色',
  '七彩莲': '彩色', '仙灵果': '彩色',
};

export class DropService {
  /**
   * Generate battle rewards based on map config
   * @param options.isSoloMortal - Solo 凡间 mode: white-only drops, reduced rewards, no boss drops
   * @param options.monsterIds - Only generate rewards for specific monster IDs (used by solo mode for wave 1 only)
   */
  async generateRewards(characterId: mongoose.Types.ObjectId, mapId: number, options?: { isSoloMortal?: boolean; monsterIds?: number[]; fortune?: number }) {
    const mapConfig = MAP_CONFIG.find(m => m.id === mapId);
    if (!mapConfig) throw new Error('Map not found');

    const { isSoloMortal, monsterIds } = options || {};
    const fortune = options?.fortune || 0;
    // 福缘 multiplier: each point of fortune adds 1% to drop rates
    const fortuneMult = 1 + fortune / 100;

    // Solo 凡间: only wave 1 monsters generate rewards
    const monsters = isSoloMortal && monsterIds
      ? MONSTER_CONFIG.filter(m => monsterIds.includes(m.id))
      : MONSTER_CONFIG.filter(m => m.mapId === mapId);

    const expVariance = (base: number) => Math.max(1, Math.floor(base * (0.75 + Math.random() * 0.5)));
    const stoneVariance = (base: number) => Math.max(1, Math.floor(base * (0.75 + Math.random() * 0.5)));
    let totalExp = monsters.reduce((sum, m) => sum + expVariance(m.expReward), 0);
    let totalStones = monsters.reduce((sum, m) => sum + stoneVariance(m.stoneReward), 0);

    // Solo 凡间: further reduce exp and stones
    if (isSoloMortal) {
      totalExp = Math.floor(totalExp * 0.6);
      totalStones = Math.floor(totalStones * 0.6);
    }

    const items: any[] = [];

    // Solo 凡间: equipment/herbs capped to white-blue, skills white-only
    const soloEquipQuality: Record<string, number> = { '白色': 0.60, '绿色': 0.30, '蓝色': 0.10 };
    const soloSkillQuality: Record<string, number> = { '白色': 1.0 };
    const effectiveQualityRatio = isSoloMortal ? soloEquipQuality : mapConfig.qualityRatio;
    const effectiveHerbRatio = isSoloMortal ? soloEquipQuality : mapConfig.herbQualityRatio;
    const effectiveSkillRatio = isSoloMortal ? soloSkillQuality : mapConfig.skillQualityRatio;

    // Cloned mapConfig with overridden quality for generateEquipmentDrop
    const effectiveMapConfig = isSoloMortal
      ? { ...mapConfig, qualityRatio: effectiveQualityRatio, herbQualityRatio: effectiveHerbRatio, skillQualityRatio: effectiveSkillRatio }
      : mapConfig;

    for (const monster of monsters) {
      // ── Equipment drop (equipment maps only) ──
      if (effectiveMapConfig.equipDropRate && effectiveMapConfig.equipDropRate > 0) {
        if (rollChance(Math.min(1, effectiveMapConfig.equipDropRate * fortuneMult))) {
          const equip = await this.generateEquipmentDrop(characterId, effectiveMapConfig);
          if (equip) items.push(equip);
        }
      }

      // ── Herb + 灵泉 + 异火 drop (herb maps only) ──
      if (effectiveMapConfig.herbDropRate && effectiveMapConfig.herbDropRate > 0) {
        // 草药掉落
        if (rollChance(Math.min(1, effectiveMapConfig.herbDropRate * fortuneMult))) {
          const herb = this.generateHerbDrop(effectiveMapConfig.herbQualityRatio as Record<string, number>);
          if (herb) items.push(herb);
        }
        // 灵泉 8%（solo不掉落）
        if (!isSoloMortal && rollChance(Math.min(1, 0.08 * fortuneMult))) {
          items.push({ type: 'material', name: '灵泉', quantity: 1 });
        }
        // 异火 5%（solo不掉落）
        if (!isSoloMortal && rollChance(Math.min(1, 0.05 * fortuneMult))) {
          items.push({ type: 'material', name: '异火', quantity: 1 });
        }
      }

      // ── Skill / 功法 drop (all maps) ──
      if (effectiveMapConfig.skillDropRate && effectiveMapConfig.skillDropRate > 0) {
        if (rollChance(Math.min(1, effectiveMapConfig.skillDropRate * fortuneMult))) {
          const skill = await this.generateSkillDrop(characterId, effectiveMapConfig.skillQualityRatio as Record<string, number>);
          if (skill) items.push(skill);
        }
      }

      // ── 挑战书 drop (凡间 maps only, 1% per monster) ──
      if (effectiveMapConfig.type === '凡间') {
        if (rollChance(Math.min(1, 0.01 * fortuneMult))) {
          items.push({
            type: 'challenge_book',
            name: '挑战书',
            quality: '金色',
            quantity: 1,
          });
        }
      }

      // ── Boss 附魔材料掉落 (仅波次 3 的怪物, solo 凡间无boss) ──
      if (!isSoloMortal) {
        const bossWaveIds = mapConfig.waves?.[3] || [];
        if (bossWaveIds.includes(monster.id)) {
          const enchantMat = ENCHANT_MATERIALS.find(m => m.bossId === monster.id);
          if (enchantMat && rollChance(Math.min(1, 0.5 * fortuneMult))) {
            items.push({
              type: 'material',
              name: enchantMat.materialName,
              quantity: 1,
            });
          }
        }
      }

      // ── 圣墟专属掉落 ──
      if (effectiveMapConfig.type === '圣墟') {
        // 天界令牌 1%
        if (rollChance(Math.min(1, 0.01 * fortuneMult))) {
          items.push({ type: 'material', name: '天界令牌', quantity: 1 });
        }
        // 功法残卷 5%
        if (rollChance(Math.min(1, 0.05 * fortuneMult))) {
          const qty = 1 + Math.floor(Math.random() * 3);
          items.push({ type: 'material', name: '功法残卷', quantity: qty });
        }
        // 天机密令 3%
        if (rollChance(Math.min(1, 0.03 * fortuneMult))) {
          items.push({ type: 'material', name: '天机密令', quantity: 1 });
        }
        // 仙界令牌 2%
        if (rollChance(Math.min(1, 0.02 * fortuneMult))) {
          items.push({ type: 'material', name: '仙界令牌', quantity: 1 });
        }
        // 挑战书 2%
        if (rollChance(Math.min(1, 0.02 * fortuneMult))) {
          items.push({
            type: 'challenge_book',
            name: '挑战书',
            quality: '金色',
            quantity: 1,
          });
        }
      }
    }

    return {
      exp: totalExp,
      spiritStones: totalStones,
      items,
    };
  }

  /**
   * Generate a herb drop with quality filtered by the map's herb quality ratio.
   * Also drops 灵泉 and 异火 as bonus materials.
   */
  public generateHerbDrop(qualityRatio: Record<string, number>): { type: string; name: string; quality: string; quantity: number } | null {
    const rolledQuality = this.rollQuality(qualityRatio);

    // Find herbs that match the rolled quality
    const matchingHerbs = Object.entries(HERB_QUALITIES)
      .filter(([, q]) => q === rolledQuality)
      .map(([name]) => name);

    if (matchingHerbs.length === 0) return null;

    const herbName = matchingHerbs[randomInt(0, matchingHerbs.length - 1)];
    return {
      type: 'material',
      name: herbName,
      quality: rolledQuality,
      quantity: 1,
    };
  }

  /**
   * Generate a skill/功法 drop with quality determined by the map's skill quality ratio
   */
  public async generateSkillDrop(characterId: mongoose.Types.ObjectId, qualityRatio: Record<string, number>): Promise<{ type: string; name: string; quality: string; quantity: number; skillId?: string } | null> {
    const rolledQuality = this.rollQuality(qualityRatio);
    const skillName = ALL_SKILL_NAMES[randomInt(0, ALL_SKILL_NAMES.length - 1)];
    const skillId = SKILL_ID_MAP[skillName];
    if (!skillId) return null;

    // Upsert skill record (stack by skillId + rarity)
    await Skill.findOneAndUpdate(
      { characterId, skillId, rarity: rolledQuality },
      { $inc: { quantity: 1 }, $setOnInsert: { skillName } },
      { upsert: true },
    );

    return {
      type: 'skill',
      name: skillName,
      quality: rolledQuality,
      quantity: 1,
      skillId: String(skillId),
    };
  }

  /**
   * Generate an equipment drop
   */
  async generateEquipmentDrop(characterId: mongoose.Types.ObjectId, mapConfig: any) {
    const quality = this.rollQuality(mapConfig.qualityRatio);

    const setConfig = EQUIPMENT_SETS[this.getSetNameForQuality(quality, mapConfig)];
    if (!setConfig) return null;

    const slots = Object.keys(setConfig.slots);
    const slotKey = slots[randomInt(0, slots.length - 1)];
    const SLOT_PIECE_NAMES: Record<string, string> = {
      '武器': '武器', '头部': '头冠', '胸部': '胸甲',
      '手部': '手套', '腿部': '护腿', '脚部': '战靴',
      '法器': '法器', '披风': '披风',
    };
    const slotName = SLOT_PIECE_NAMES[slotKey] || slotKey;
    const slotIndex = ['武器', '头部', '胸部', '手部', '腿部', '脚部', '法器', '披风'].indexOf(slotKey);

    // Use canonical piece name from EQUIPMENT_PIECE_NAMES (e.g. "木剑" not "粗布武器")
    const baseSetName = stripSetQuality(setConfig.name);
    const pieceName = EQUIPMENT_PIECE_NAMES[baseSetName]?.[slotKey]
      || `${baseSetName.replace('套装', '')}${slotName}`;

    const baseAttr = this.randomizeBaseAttr(setConfig.slots[slotKey], quality);

    const affixes: { type: string; value: number }[] = [];
    const affixPool = ['气血上限', '普攻伤害', '技能伤害', '防御', '暴击率', '暴击伤害', '闪避', '攻击速度', '生命偷取', '免疫控制', '格挡', '反震', '穿透', '治疗加深'];
    const usedTypes = new Set<string>();

    for (let i = 0; i < setConfig.affixCount; i++) {
      // Filter out already-used types to prevent duplicates
      const available = affixPool.filter(t => !usedTypes.has(t));
      if (available.length === 0) break;
      const affixType = available[randomInt(0, available.length - 1)];
      usedTypes.add(affixType);
      let value = randomAffixValue(setConfig.affixRange);

      if (affixType === '暴击率' || affixType === '闪避' || affixType === '生命偷取' || affixType === '免疫控制' || affixType === '格挡' || affixType === '反震' || affixType === '穿透' || affixType === '治疗加深') {
        value = Math.max(1, Math.round(value / 10));
      }

      affixes.push({ type: affixType, value });
    }

    const equipment = new Equipment({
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

  private rollQuality(ratioMap: Record<string, number>): string {
    return weightedRandom(ratioMap);
  }

  private getSetNameForQuality(quality: string, mapConfig: any): string {
    // Each equipment-dropping map is fixed to one set theme
    const theme = MAP_SET_THEME[mapConfig.id] || '粗布套装';
    return `${theme}·${quality}`;
  }

  /**
   * Randomize base attributes within variance range based on quality
   */
  private randomizeBaseAttr(baseAttr: Record<string, number>, quality: string): Record<string, number> {
    const variance = EQUIPMENT_ATTR_VARIANCE[quality] || 0.3;
    const result: Record<string, number> = {};

    for (const [key, value] of Object.entries(baseAttr)) {
      if (key === 'dodge') {
        const min = value * (1 - variance);
        const max = value * (1 + variance);
        const raw = min + Math.random() * (max - min);
        result[key] = Math.max(0.01, Math.round(raw * 100) / 100);
      } else {
        const min = Math.max(1, Math.ceil(value * (1 - variance)));
        const max = Math.floor(value * (1 + variance));
        result[key] = randomInt(min, max);
      }
    }

    return result;
  }
}

export const dropService = new DropService();
