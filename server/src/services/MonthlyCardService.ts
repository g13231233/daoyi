import mongoose from 'mongoose';
import { Character } from '../models/Character';
import { AppError } from '../middleware/errorHandler';
import { titleService } from './TitleService';

export interface CardBenefit {
  cultivationBonus: number;
  marketTaxReduction: number;
  maxCultivationHours: number;
  autoBreakthrough: boolean;
}

export interface CardTierConfig {
  type: 'monthly' | 'quarterly' | 'yearly';
  price: number;
  durationDays: number;
  titleId: string;
  name: string;
  benefits: CardBenefit;
}

const CARD_TIERS: Record<string, CardTierConfig> = {
  monthly: {
    type: 'monthly',
    price: 200,
    durationDays: 30,
    titleId: 'card_monthly',
    name: '月卡',
    benefits: {
      cultivationBonus: 0.20,
      marketTaxReduction: 0.20,
      maxCultivationHours: 12,
      autoBreakthrough: true,
    },
  },
  quarterly: {
    type: 'quarterly',
    price: 1200,
    durationDays: 90,
    titleId: 'card_quarterly',
    name: '季卡',
    benefits: {
      cultivationBonus: 0.60,
      marketTaxReduction: 0.50,
      maxCultivationHours: 18,
      autoBreakthrough: true,
    },
  },
  yearly: {
    type: 'yearly',
    price: 2400,
    durationDays: 365,
    titleId: 'card_yearly',
    name: '年卡',
    benefits: {
      cultivationBonus: 1.20,
      marketTaxReduction: 1.00,
      maxCultivationHours: 24,
      autoBreakthrough: true,
    },
  },
};

/** Tier rank for upgrade comparison: yearly > quarterly > monthly */
const TIER_RANK: Record<string, number> = { monthly: 1, quarterly: 2, yearly: 3 };

const EFFECT_ID = 'imperial-gold';
const MONTHLY_CARD_DAYS = 30; // kept for backward compat

export function getCardConfig(cardType: string): CardTierConfig | undefined {
  return CARD_TIERS[cardType];
}

export function getAllCardTiers(): CardTierConfig[] {
  return Object.values(CARD_TIERS);
}

export const monthlyCardService = {
  /** Purchase or upgrade a card using jade */
  async purchase(characterId: string, cardType: 'monthly' | 'quarterly' | 'yearly') {
    const config = CARD_TIERS[cardType];
    if (!config) throw new AppError(1005, '无效的卡牌类型');

    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    const currentJade = character.jade || 0;
    if (currentJade < config.price) {
      throw new AppError(9001, `仙玉不足，需要 ${config.price} 仙玉（当前 ${currentJade}）`);
    }

    // Check upgrade/downgrade rules
    const currentType = character.cardType || 'none';
    const currentRank = TIER_RANK[currentType] || 0;
    const newRank = TIER_RANK[cardType];

    if (currentType !== 'none' && character.monthlyCardExpiresAt) {
      const now = Date.now();
      const isExpired = character.monthlyCardExpiresAt.getTime() < now;

      if (!isExpired) {
        if (currentRank === newRank) {
          // Same tier: extend duration
          const existingExpiry = character.monthlyCardExpiresAt.getTime();
          character.monthlyCardExpiresAt = new Date(existingExpiry + config.durationDays * 86400000);
          character.cardType = cardType;
          character.nameEffect = EFFECT_ID;
          character.jade = currentJade - config.price;
          await character.save();
          await titleService.grantTitle(new mongoose.Types.ObjectId(characterId), config.titleId);
          return this.buildCardResult(character);
        }
        if (newRank > currentRank) {
          // Upgrade: override with new card from now
          character.monthlyCardExpiresAt = new Date(now + config.durationDays * 86400000);
          character.cardType = cardType;
          character.nameEffect = EFFECT_ID;
          character.jade = currentJade - config.price;
          await character.save();
          await titleService.grantTitle(new mongoose.Types.ObjectId(characterId), config.titleId);
          return this.buildCardResult(character);
        }
        // Downgrade attempt
        throw new AppError(4001, `已有更高级的「${CARD_TIERS[currentType].name}」生效中，无法降级`);
      }
    }

    // No active card or expired: fresh purchase
    character.jade = currentJade - config.price;
    character.cardType = cardType;
    character.monthlyCardExpiresAt = new Date(Date.now() + config.durationDays * 86400000);
    character.nameEffect = EFFECT_ID;
    await character.save();

    // Grant title
    await titleService.grantTitle(new mongoose.Types.ObjectId(characterId), config.titleId);

    return this.buildCardResult(character);
  },

  /** Check and expire card if overdue */
  async checkAndExpire(characterId: string) {
    const character = await Character.findById(characterId);
    if (!character) return;

    if (character.monthlyCardExpiresAt && character.monthlyCardExpiresAt.getTime() < Date.now()) {
      character.nameEffect = '';
      character.cardType = 'none';
      character.monthlyCardExpiresAt = null;
      await character.save();
    }
  },

  /** Get benefits of the currently active card */
  async getCardBenefits(characterId: mongoose.Types.ObjectId | string): Promise<CardBenefit | null> {
    const id = typeof characterId === 'string' ? characterId : characterId.toString();
    const character = await Character.findById(id);
    if (!character) return null;

    const now = Date.now();
    if (!character.monthlyCardExpiresAt || character.monthlyCardExpiresAt.getTime() < now) {
      return null;
    }

    const type = character.cardType;
    const config = CARD_TIERS[type];
    if (!config) return null;

    return { ...config.benefits };
  },

  /** Get full card status */
  async getCardStatus(characterId: string) {
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    const now = Date.now();
    const isActive = !!(character.monthlyCardExpiresAt && character.monthlyCardExpiresAt.getTime() > now);
    const remainingMs = character.monthlyCardExpiresAt ? character.monthlyCardExpiresAt.getTime() - now : 0;
    const cardType = character.cardType || 'none';
    const config = cardType !== 'none' ? CARD_TIERS[cardType] : undefined;

    return {
      cardType,
      isActive,
      remainingDays: Math.max(0, Math.ceil(remainingMs / 86400000)),
      nameEffect: isActive ? character.nameEffect : '',
      expiresAt: character.monthlyCardExpiresAt?.getTime() || null,
      benefits: isActive && config ? { ...config.benefits } : null,
    };
  },

  /** Build result object after purchase */
  buildCardResult(character: any) {
    const now = Date.now();
    const isActive = !!(character.monthlyCardExpiresAt && character.monthlyCardExpiresAt.getTime() > now);
    const remainingMs = character.monthlyCardExpiresAt ? character.monthlyCardExpiresAt.getTime() - now : 0;
    const config = character.cardType !== 'none' ? CARD_TIERS[character.cardType] : undefined;

    return {
      jade: character.jade,
      cardType: character.cardType || 'none',
      nameEffect: character.nameEffect,
      monthlyCardExpiresAt: character.monthlyCardExpiresAt,
      expiresAt: character.monthlyCardExpiresAt?.getTime() || null,
      isActive,
      remainingDays: Math.max(0, Math.ceil(remainingMs / 86400000)),
      benefits: isActive && config ? { ...config.benefits } : null,
    };
  },
};
