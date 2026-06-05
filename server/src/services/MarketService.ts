import mongoose from 'mongoose';
import { MarketListing, Character, Equipment, Skill } from '../models';
import { AppError } from '../middleware';
import { PILL_CONFIG, ALL_SKILLS } from '../types/game';
import { mailService } from './MailService';
import { questService } from './QuestService';
import { sectService } from './SectService';
import { monthlyCardService } from './MonthlyCardService';

const TAX_RATE = 0.05; // 5% transaction tax
const MAX_MARKET_SLOTS = 20;
const MAX_DAILY_SPENT = 1_000_000;
const MAX_DAILY_LISTINGS = 50;
const SLOT_EXPAND_BASE_STONES = 500;
const SLOT_EXPAND_BASE_CARBON = 10;
const SLOT_EXPAND_BASE_JADE = 1; // 10次以上每次扩展递增1仙玉

const CHINA_TZ_OFFSET = 8 * 60 * 60 * 1000;

/** 获取 UTC+8 今日凌晨的 UTC 时间戳 */
function chinaMidnight(): Date {
  const now = Date.now();
  const chinaMs = now + CHINA_TZ_OFFSET;
  const dayStart = Math.floor(chinaMs / 86400000) * 86400000 - CHINA_TZ_OFFSET;
  return new Date(dayStart);
}

export class MarketService {
  /**
   * List an item on the market
   */
  async listItem(
    characterId: mongoose.Types.ObjectId,
    itemType: 'equipment' | 'skill' | 'pill' | 'material' | 'item',
    itemId: string,
    quantity: number,
    price: number,
  ) {
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    if (price < 1) throw new AppError(9001, '价格必须大于0');

    // Check listing limit (dynamic slot count)
    const activeCount = await MarketListing.countDocuments({ sellerId: characterId, status: 'active' });
    const slots = character.marketSlots || 1;
    if (activeCount >= slots) {
      throw new AppError(9002, `货架容量不足，请扩展货架（当前 ${activeCount}/${slots}）`);
    }

    // Check daily listing count (anti-spam)
    const todayStart = chinaMidnight();
    const todayListings = await MarketListing.countDocuments({
      sellerId: characterId,
      createdAt: { $gte: todayStart },
    });
    if (todayListings >= MAX_DAILY_LISTINGS) {
      throw new AppError(9020, `每日上架次数已达上限（${MAX_DAILY_LISTINGS}次），请明日再来`);
    }

    // Deduct item from seller's inventory based on type
    let itemData: Record<string, any> = {};

    switch (itemType) {
      case 'equipment': {
        const equip = await Equipment.findOne({ _id: itemId, characterId });
        if (!equip) throw new AppError(9003, '装备不存在');
        if (equip.isEquipped) throw new AppError(9004, '已装备的物品不能上架');

        itemData = {
          equipSlot: equip.equipSlot,
          slotName: equip.slotName,
          quality: equip.quality,
          setName: equip.setName,
          itemName: (equip as any).itemName,
          baseAttr: equip.baseAttr,
          affixes: equip.affixes,
          enhanceLevel: equip.enhanceLevel,
        };

        await Equipment.deleteOne({ _id: itemId });
        break;
      }

      case 'skill': {
        // 原子扣减技能数量，防止并发超卖
        if (character.equippedSkills?.some(id => id.equals(new mongoose.Types.ObjectId(itemId)))) {
          throw new AppError(9004, '已装备的功法不能上架');
        }

        const updatedSkill = await Skill.findOneAndUpdate(
          { _id: itemId, characterId, quantity: { $gte: quantity } },
          { $inc: { quantity: -quantity } },
          { new: true }
        );
        if (!updatedSkill) throw new AppError(9005, '功法不存在或数量不足');

        const skillConfig = (ALL_SKILLS as any)[updatedSkill.skillName];

        itemData = {
          skillId: updatedSkill.skillId,
          skillName: updatedSkill.skillName,
          rarity: updatedSkill.rarity,
          description: skillConfig?.description || '',
        };

        // 归零清理
        if (updatedSkill.quantity <= 0) {
          await Skill.deleteOne({ _id: new mongoose.Types.ObjectId(itemId) });
        }
        break;
      }

      case 'pill': {
        const pillName = itemId;
        const currentQty = character.pillInventory?.get(pillName) || 0;
        if (currentQty < quantity) throw new AppError(9007, '丹药数量不足');

        const pillConfig = PILL_CONFIG[pillName];
        if (!pillConfig) throw new AppError(9008, '未知的丹药类型');

        itemData = {
          pillName,
          description: pillConfig.description,
        };

        if (currentQty <= quantity) {
          character.pillInventory!.delete(pillName);
        } else {
          character.pillInventory!.set(pillName, currentQty - quantity);
        }
        await character.save();
        break;
      }

      case 'item': {
        const itemName = itemId;
        const pillQty = character.pillInventory?.get(itemName) || 0;
        const matQty = character.materialInventory?.get(itemName) || 0;
        const totalQty = pillQty + matQty;
        if (totalQty < quantity) throw new AppError(9009, '道具数量不足');

        itemData = { itemName, quality: '金色' };

        // 优先从 materialInventory 扣除，不足再从 pillInventory 扣除
        let remaining = quantity;
        if (matQty > 0) {
          const deductFromMat = Math.min(matQty, remaining);
          if (deductFromMat >= matQty) {
            character.materialInventory!.delete(itemName);
          } else {
            character.materialInventory!.set(itemName, matQty - deductFromMat);
          }
          remaining -= deductFromMat;
        }
        if (remaining > 0) {
          if (remaining >= pillQty) {
            character.pillInventory!.delete(itemName);
          } else {
            character.pillInventory!.set(itemName, pillQty - remaining);
          }
        }
        character.markModified('pillInventory');
        character.markModified('materialInventory');
        await character.save();
        break;
      }

      case 'material': {
        const materialName = itemId;
        let currentQty: number;
        let isCarbon = false;

        if (materialName === '灵铁') {
          currentQty = character.carbon || 0;
          isCarbon = true;
        } else {
          // 合并两处库存检查（草药可能分存在 pillInventory 和 materialInventory）
          const pillQty = character.pillInventory?.get(materialName) || 0;
          const matQty = character.materialInventory?.get(materialName) || 0;
          currentQty = pillQty + matQty;
        }

        if (currentQty < quantity) throw new AppError(9009, '材料数量不足');

        itemData = { materialName, quality: '紫色' };

        if (isCarbon) {
          character.carbon = (character.carbon || 0) - quantity;
        } else {
          // 先扣 pillInventory，不够再从 materialInventory 扣
          let remaining = quantity;
          const pillQty = character.pillInventory?.get(materialName) || 0;
          const deductFromPill = Math.min(pillQty, remaining);
          if (deductFromPill > 0) {
            if (deductFromPill >= pillQty) {
              character.pillInventory!.delete(materialName);
            } else {
              character.pillInventory!.set(materialName, pillQty - deductFromPill);
            }
            remaining -= deductFromPill;
          }
          if (remaining > 0) {
            const matQty = character.materialInventory?.get(materialName) || 0;
            if (remaining >= matQty) {
              character.materialInventory!.delete(materialName);
            } else {
              character.materialInventory!.set(materialName, matQty - remaining);
            }
          }
          character.markModified('pillInventory');
          character.markModified('materialInventory');
        }
        await character.save();
        break;
      }

      default:
        throw new AppError(9010, '无效的物品类型');
    }

    const listing = new MarketListing({
      sellerId: characterId,
      sellerName: character.name,
      itemType,
      itemId,
      itemData,
      quantity,
      price,
      status: 'active',
    });

    await listing.save();

    // 每日任务：坊市交易（上架）
    questService.reportProgress(characterId.toString(), 'daily_market', 1).catch(() => {});

    return {
      id: listing._id,
      itemType,
      itemData,
      quantity,
      price,
      status: 'active',
      createdAt: listing.createdAt,
    };
  }

  /**
   * Cancel a listing and send item to seller via mail
   */
  async cancelListing(characterId: mongoose.Types.ObjectId, listingId: string) {
    const listing = await MarketListing.findOne({ _id: listingId, sellerId: characterId, status: 'active' });
    if (!listing) throw new AppError(9011, '上架记录不存在或已下架');

    // Build mail attachment
    const attachment: any = {
      type: listing.itemType,
      name: listing.itemData?.itemName || listing.itemData?.skillName || listing.itemData?.pillName || listing.itemData?.materialName || listing.itemData?.itemName || '未知',
      quantity: listing.quantity,
      quality: listing.itemData?.quality || listing.itemData?.rarity || '',
    };

    if (listing.itemType === 'equipment') {
      attachment.itemData = listing.itemData;
    } else if (listing.itemType === 'skill') {
      attachment.itemId = listing.itemData?.skillName || String(listing.itemData?.skillId || '');
    } else if (listing.itemType === 'pill') {
      attachment.name = listing.itemData?.pillName || '未知';
    } else if (listing.itemType === 'material') {
      attachment.name = listing.itemData?.materialName || '未知';
    } else if (listing.itemType === 'item') {
      attachment.name = listing.itemData?.itemName || '未知';
    }

    await mailService.sendMail(
      characterId,
      '坊市物品下架通知',
      `您在坊市上架的「${attachment.name}」×${listing.quantity} 已下架，物品已随邮件返还，请领取。`,
      [attachment],
    );

    listing.status = 'cancelled';
    await listing.save();

    return { message: '已下架，物品已通过邮件返还' };
  }

  /**
   * Buy an item from the market
   */
  async buyItem(buyerId: mongoose.Types.ObjectId, listingId: string, buyQuantity?: number) {
    const listing = await MarketListing.findOne({ _id: listingId, status: 'active' });
    if (!listing) throw new AppError(9012, '物品已售出或下架');

    if (listing.sellerId.equals(buyerId)) {
      throw new AppError(9013, '不能购买自己的上架物品');
    }

    if (buyQuantity !== undefined) {
      if (buyQuantity < 1) throw new AppError(9015, '购买数量无效');
      if (buyQuantity > listing.quantity) throw new AppError(9016, '购买数量超过上架数量');
    } else {
      buyQuantity = listing.quantity;
    }

    const buyer = await Character.findById(buyerId);
    if (!buyer) throw new AppError(2004, '角色不存在');

    // Calculate total cost (round to avoid seller precision loss on partial buys)
    const totalCost = Math.round(listing.price * buyQuantity / listing.quantity);

    // Check daily spending limit (UTC+8 时区)
    const today = chinaMidnight();
    const isNewDay = !buyer.dailyMarketDate || buyer.dailyMarketDate.getTime() !== today.getTime();
    const effectiveDailySpent = isNewDay ? 0 : (buyer.dailyMarketSpent || 0);
    if (effectiveDailySpent + totalCost > MAX_DAILY_SPENT) {
      throw new AppError(9017, `今日坊市购买额度已达上限（${MAX_DAILY_SPENT.toLocaleString()} 灵石），请明日再来`);
    }

    if (buyer.spiritStones < totalCost) {
      throw new AppError(9014, '灵石不足');
    }

    // Calculate remaining AFTER this purchase
    const remaining = listing.quantity - buyQuantity;

    // Step 1: Atomically deduct from listing — reserve the item
    const wasSold = remaining <= 0;
    let updatedListing: any;
    if (wasSold) {
      updatedListing = await MarketListing.findOneAndUpdate(
        { _id: listingId, status: 'active', quantity: { $gte: buyQuantity } },
        { $set: { status: 'sold', buyerId, buyerName: buyer.name } },
        { new: true }
      );
    } else {
      updatedListing = await MarketListing.findOneAndUpdate(
        { _id: listingId, status: 'active', quantity: { $gte: buyQuantity } },
        { $inc: { quantity: -buyQuantity, price: -totalCost } },
        { new: true }
      );
    }
    if (!updatedListing) {
      throw new AppError(9012, '物品已被其他玩家购买');
    }

    // Step 2: Atomically deduct buyer's spiritStones
    const updateFields: any = {
      $inc: { spiritStones: -totalCost, dailyMarketSpent: totalCost },
    };
    if (isNewDay) {
      updateFields.$set = { dailyMarketDate: today };
    }
    const updatedBuyer = await Character.findOneAndUpdate(
      { _id: buyerId, spiritStones: { $gte: totalCost } },
      updateFields,
      { new: true }
    );
    if (!updatedBuyer) {
      // Refund: restore listing since buyer couldn't pay (race guard)
      if (wasSold) {
        await MarketListing.findByIdAndUpdate(listingId, { $set: { status: 'active', buyerId: null, buyerName: null } });
      } else {
        await MarketListing.findByIdAndUpdate(listingId, { $inc: { quantity: buyQuantity, price: totalCost } });
      }
      throw new AppError(9014, '灵石不足');
    }
    buyer.spiritStones = updatedBuyer.spiritStones;

    // Build mail attachment for buyer
    const buyAttachment: any = {
      type: listing.itemType,
      name: listing.itemData?.itemName || listing.itemData?.skillName || listing.itemData?.pillName || listing.itemData?.materialName || listing.itemData?.itemName || '未知',
      quantity: buyQuantity,
      quality: listing.itemData?.quality || listing.itemData?.rarity || '',
    };

    if (listing.itemType === 'equipment') {
      buyAttachment.itemData = listing.itemData;
    } else if (listing.itemType === 'skill') {
      buyAttachment.itemId = listing.itemData?.skillName || String(listing.itemData?.skillId || '');
    } else if (listing.itemType === 'pill') {
      buyAttachment.name = listing.itemData?.pillName || '未知';
    } else if (listing.itemType === 'material') {
      buyAttachment.name = listing.itemData?.materialName || '未知';
    } else if (listing.itemType === 'item') {
      buyAttachment.name = listing.itemData?.itemName || '未知';
    }

    await mailService.sendMail(
      buyerId,
      '坊市购买物品到货',
      `您在坊市购买的「${buyAttachment.name}」×${buyQuantity} 已到货，请领取。`,
      [buyAttachment],
    );

    // Pay seller (tax based on seller's card, not buyer's)
    const sellerCardBenefits = await monthlyCardService.getCardBenefits(listing.sellerId);
    const taxReduction = sellerCardBenefits?.marketTaxReduction || 0;
    const effectiveTaxRate = Math.max(0, TAX_RATE * (1 - taxReduction));
    const tax = Math.floor(totalCost * effectiveTaxRate);
    const sellerPayout = totalCost - tax;

    await Character.findByIdAndUpdate(listing.sellerId, { $inc: { spiritStones: sellerPayout } });

    // Send sale notification to seller
    const itemName = buyAttachment.name;
    mailService.sendMail(
      listing.sellerId,
      '坊市物品出售通知',
      `您在坊市上架的「${itemName}」×${buyQuantity} 已售出，扣除税费 ${tax} 灵石后，获得 ${sellerPayout} 灵石。`,
      [],
    ).catch((e) => console.error('[Market] sendMail failed:', e));

    // 宗门每日任务：坊市采购
    if (buyer.sectId) {
      sectService.updateMissionProgress(buyerId, 'daily', 6, 1).catch(() => {});
    }

    // 每日任务：坊市交易（购买）
    questService.reportProgress(buyerId.toString(), 'daily_market', 1).catch(() => {});

    return {
      message: '购买成功',
      itemType: listing.itemType,
      itemData: listing.itemData,
      quantity: buyQuantity,
      cost: totalCost,
      tax,
    };
  }

  /**
   * Get active listings with optional filters
   */
  async getListings(filters: {
    itemType?: string;
    quality?: string;
    search?: string;
    sortBy?: string;
    page?: number;
    pageSize?: number;
  }) {
    const query: any = { status: 'active' };

    if (filters.itemType && filters.itemType !== 'all') {
      query.itemType = filters.itemType;
    }

    if (filters.quality) {
      // equipment stores quality in itemData.quality, skills in itemData.rarity
      const qualityOr = [
        { 'itemData.quality': filters.quality },
        { 'itemData.rarity': filters.quality },
      ];

      if (filters.search) {
        const escaped = filters.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        query.$and = [
          { $or: qualityOr },
          { $or: [
            { sellerName: { $regex: escaped, $options: 'i' } },
            { 'itemData.skillName': { $regex: escaped, $options: 'i' } },
            { 'itemData.setName': { $regex: escaped, $options: 'i' } },
            { 'itemData.pillName': { $regex: escaped, $options: 'i' } },
            { 'itemData.materialName': { $regex: escaped, $options: 'i' } },
          ]},
        ];
      } else {
        query.$or = qualityOr;
      }
    } else if (filters.search) {
      const escaped = filters.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { sellerName: { $regex: escaped, $options: 'i' } },
        { 'itemData.skillName': { $regex: escaped, $options: 'i' } },
        { 'itemData.setName': { $regex: escaped, $options: 'i' } },
        { 'itemData.pillName': { $regex: escaped, $options: 'i' } },
        { 'itemData.materialName': { $regex: escaped, $options: 'i' } },
      ];
    }

    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const skip = (page - 1) * pageSize;

    let sort: any = { createdAt: -1 }; // default: newest first
    if (filters.sortBy === 'price_asc') {
      sort = { price: 1, createdAt: -1 };
    } else if (filters.sortBy === 'price_desc') {
      sort = { price: -1, createdAt: -1 };
    }

    const [listings, total] = await Promise.all([
      MarketListing.find(query)
        .sort(sort)
        .skip(skip)
        .limit(pageSize)
        .lean(),
      MarketListing.countDocuments(query),
    ]);

    return {
      listings,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  /**
   * Get seller's own listings
   */
  async getMyListings(characterId: mongoose.Types.ObjectId) {
    const listings = await MarketListing.find({ sellerId: characterId, status: 'active' })
      .sort({ createdAt: -1 })
      .lean();

    return listings;
  }

  private async returnItemToSeller(characterId: mongoose.Types.ObjectId, listing: any) {
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    switch (listing.itemType) {
      case 'equipment': {
        const equip = new Equipment({
          characterId,
          equipSlot: listing.itemData.equipSlot,
          slotName: listing.itemData.slotName,
          quality: listing.itemData.quality,
          setName: listing.itemData.setName,
          baseAttr: listing.itemData.baseAttr,
          affixes: listing.itemData.affixes,
          enhanceLevel: listing.itemData.enhanceLevel,
          isEquipped: false,
        });
        await equip.save();
        break;
      }

      case 'skill': {
        const existingSkill = await Skill.findOne({
          characterId,
          skillId: listing.itemData.skillId,
          rarity: listing.itemData.rarity,
        });
        if (existingSkill) {
          existingSkill.quantity += listing.quantity;
          await existingSkill.save();
        } else {
          const skill = new Skill({
            characterId,
            skillId: listing.itemData.skillId,
            skillName: listing.itemData.skillName,
            rarity: listing.itemData.rarity,
            quantity: listing.quantity,
          });
          await skill.save();
        }
        break;
      }

      case 'pill': {
        const pillName = listing.itemData.pillName;
        const currentQty = character.pillInventory?.get(pillName) || 0;
        character.pillInventory!.set(pillName, currentQty + listing.quantity);
        await character.save();
        break;
      }

      case 'item': {
        const itemName = listing.itemData.itemName;
        const currentItemQty = character.pillInventory?.get(itemName) || 0;
        character.pillInventory!.set(itemName, currentItemQty + listing.quantity);
        await character.save();
        break;
      }

      case 'material': {
        const materialName = listing.itemData.materialName;
        if (materialName === '灵铁') {
          character.carbon = (character.carbon || 0) + listing.quantity;
        } else {
          const currentQty = character.materialInventory?.get(materialName) || 0;
          character.materialInventory!.set(materialName, currentQty + listing.quantity);
          character.markModified('materialInventory');
        }
        await character.save();
        break;
      }
    }
  }

  /**
   * Get market info (slot count, daily spent, etc.)
   */
  async getMarketInfo(characterId: mongoose.Types.ObjectId) {
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    const activeCount = await MarketListing.countDocuments({ sellerId: characterId, status: 'active' });

    // Reset daily spent if new day (UTC+8 时区)
    const today = chinaMidnight();
    let dailySpent = character.dailyMarketSpent || 0;
    if (!character.dailyMarketDate || character.dailyMarketDate.getTime() !== today.getTime()) {
      dailySpent = 0;
    }

    return {
      marketSlots: character.marketSlots || 1,
      marketExpandCount: character.marketExpandCount || 0,
      maxSlots: MAX_MARKET_SLOTS,
      activeListings: activeCount,
      dailyMarketSpent: dailySpent,
      maxDailySpent: MAX_DAILY_SPENT,
    };
  }

  /**
   * Expand market shelf slots
   */
  async expandSlot(characterId: mongoose.Types.ObjectId) {
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    if ((character.marketSlots || 1) >= MAX_MARKET_SLOTS) {
      throw new AppError(9018, `货架容量已达上限（${MAX_MARKET_SLOTS}格）`);
    }

    const expandCount = character.marketExpandCount || 0;
    let stonesCost = 0;
    let carbonCost = 0;
    let jadeCost = 0;

    if (expandCount < 10) {
      // 前10次扩展：消耗灵石 + 灵铁
      stonesCost = (expandCount + 1) * SLOT_EXPAND_BASE_STONES;
      carbonCost = (expandCount + 1) * SLOT_EXPAND_BASE_CARBON;

      if (character.spiritStones < stonesCost) {
        throw new AppError(9014, `灵石不足，扩展货架需要 ${stonesCost.toLocaleString()} 灵石`);
      }
      if ((character.carbon || 0) < carbonCost) {
        throw new AppError(9019, `灵铁不足，扩展货架需要 ${carbonCost} 灵铁`);
      }

      character.spiritStones -= stonesCost;
      character.carbon = (character.carbon || 0) - carbonCost;
    } else {
      // 10次以上扩展：消耗仙玉，递增
      jadeCost = (expandCount - 9) * SLOT_EXPAND_BASE_JADE;

      if ((character.jade || 0) < jadeCost) {
        throw new AppError(9014, `仙玉不足，扩展货架需要 ${jadeCost} 仙玉`);
      }

      character.jade = (character.jade || 0) - jadeCost;
    }

    character.marketSlots = (character.marketSlots || 1) + 1;
    character.marketExpandCount = expandCount + 1;
    await character.save();

    return {
      marketSlots: character.marketSlots,
      marketExpandCount: character.marketExpandCount,
      stonesCost,
      carbonCost,
      jadeCost,
    };
  }

  }

export const marketService = new MarketService();
