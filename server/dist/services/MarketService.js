"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.marketService = exports.MarketService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const models_1 = require("../models");
const middleware_1 = require("../middleware");
const game_1 = require("../types/game");
const MailService_1 = require("./MailService");
const SectService_1 = require("./SectService");
const MonthlyCardService_1 = require("./MonthlyCardService");
const TAX_RATE = 0.05; // 5% transaction tax
const MAX_MARKET_SLOTS = 20;
const MAX_DAILY_SPENT = 1_000_000;
const MAX_DAILY_LISTINGS = 50;
const SLOT_EXPAND_BASE_STONES = 500;
const SLOT_EXPAND_BASE_CARBON = 10;
const SLOT_EXPAND_BASE_JADE = 1; // 10次以上每次扩展递增1仙玉
class MarketService {
    /**
     * List an item on the market
     */
    async listItem(characterId, itemType, itemId, quantity, price) {
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        if (price < 1)
            throw new middleware_1.AppError(9001, '价格必须大于0');
        // Check listing limit (dynamic slot count)
        const activeCount = await models_1.MarketListing.countDocuments({ sellerId: characterId, status: 'active' });
        const slots = character.marketSlots || 1;
        if (activeCount >= slots) {
            throw new middleware_1.AppError(9002, `货架容量不足，请扩展货架（当前 ${activeCount}/${slots}）`);
        }
        // Check daily listing count (anti-spam)
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const todayListings = await models_1.MarketListing.countDocuments({
            sellerId: characterId,
            createdAt: { $gte: todayStart },
        });
        if (todayListings >= MAX_DAILY_LISTINGS) {
            throw new middleware_1.AppError(9020, `每日上架次数已达上限（${MAX_DAILY_LISTINGS}次），请明日再来`);
        }
        // Deduct item from seller's inventory based on type
        let itemData = {};
        switch (itemType) {
            case 'equipment': {
                const equip = await models_1.Equipment.findOne({ _id: itemId, characterId });
                if (!equip)
                    throw new middleware_1.AppError(9003, '装备不存在');
                if (equip.isEquipped)
                    throw new middleware_1.AppError(9004, '已装备的物品不能上架');
                itemData = {
                    equipSlot: equip.equipSlot,
                    slotName: equip.slotName,
                    quality: equip.quality,
                    setName: equip.setName,
                    itemName: equip.itemName,
                    baseAttr: equip.baseAttr,
                    affixes: equip.affixes,
                    enhanceLevel: equip.enhanceLevel,
                };
                await models_1.Equipment.deleteOne({ _id: itemId });
                break;
            }
            case 'skill': {
                // 原子扣减技能数量，防止并发超卖
                if (character.equippedSkills?.some(id => id.equals(new mongoose_1.default.Types.ObjectId(itemId)))) {
                    throw new middleware_1.AppError(9004, '已装备的功法不能上架');
                }
                const updatedSkill = await models_1.Skill.findOneAndUpdate({ _id: itemId, characterId, quantity: { $gte: quantity } }, { $inc: { quantity: -quantity } }, { new: true });
                if (!updatedSkill)
                    throw new middleware_1.AppError(9005, '功法不存在或数量不足');
                const skillConfig = game_1.ALL_SKILLS[updatedSkill.skillName];
                itemData = {
                    skillId: updatedSkill.skillId,
                    skillName: updatedSkill.skillName,
                    rarity: updatedSkill.rarity,
                    description: skillConfig?.description || '',
                };
                // 归零清理
                if (updatedSkill.quantity <= 0) {
                    await models_1.Skill.deleteOne({ _id: new mongoose_1.default.Types.ObjectId(itemId) });
                }
                break;
            }
            case 'pill': {
                const pillName = itemId;
                const currentQty = character.pillInventory?.get(pillName) || 0;
                if (currentQty < quantity)
                    throw new middleware_1.AppError(9007, '丹药数量不足');
                const pillConfig = game_1.PILL_CONFIG[pillName];
                if (!pillConfig)
                    throw new middleware_1.AppError(9008, '未知的丹药类型');
                itemData = {
                    pillName,
                    description: pillConfig.description,
                };
                if (currentQty <= quantity) {
                    character.pillInventory.delete(pillName);
                }
                else {
                    character.pillInventory.set(pillName, currentQty - quantity);
                }
                await character.save();
                break;
            }
            case 'item': {
                const itemName = itemId;
                const pillQty = character.pillInventory?.get(itemName) || 0;
                const matQty = character.materialInventory?.get(itemName) || 0;
                const totalQty = pillQty + matQty;
                if (totalQty < quantity)
                    throw new middleware_1.AppError(9009, '道具数量不足');
                itemData = { itemName, quality: '金色' };
                // 优先从 materialInventory 扣除，不足再从 pillInventory 扣除
                let remaining = quantity;
                if (matQty > 0) {
                    const deductFromMat = Math.min(matQty, remaining);
                    if (deductFromMat >= matQty) {
                        character.materialInventory.delete(itemName);
                    }
                    else {
                        character.materialInventory.set(itemName, matQty - deductFromMat);
                    }
                    remaining -= deductFromMat;
                }
                if (remaining > 0) {
                    if (remaining >= pillQty) {
                        character.pillInventory.delete(itemName);
                    }
                    else {
                        character.pillInventory.set(itemName, pillQty - remaining);
                    }
                }
                character.markModified('pillInventory');
                character.markModified('materialInventory');
                await character.save();
                break;
            }
            case 'material': {
                const materialName = itemId;
                let currentQty;
                let isCarbon = false;
                if (materialName === '灵铁') {
                    currentQty = character.carbon || 0;
                    isCarbon = true;
                }
                else {
                    // 合并两处库存检查（草药可能分存在 pillInventory 和 materialInventory）
                    const pillQty = character.pillInventory?.get(materialName) || 0;
                    const matQty = character.materialInventory?.get(materialName) || 0;
                    currentQty = pillQty + matQty;
                }
                if (currentQty < quantity)
                    throw new middleware_1.AppError(9009, '材料数量不足');
                itemData = { materialName, quality: '紫色' };
                if (isCarbon) {
                    character.carbon = (character.carbon || 0) - quantity;
                }
                else {
                    // 先扣 pillInventory，不够再从 materialInventory 扣
                    let remaining = quantity;
                    const pillQty = character.pillInventory?.get(materialName) || 0;
                    const deductFromPill = Math.min(pillQty, remaining);
                    if (deductFromPill > 0) {
                        if (deductFromPill >= pillQty) {
                            character.pillInventory.delete(materialName);
                        }
                        else {
                            character.pillInventory.set(materialName, pillQty - deductFromPill);
                        }
                        remaining -= deductFromPill;
                    }
                    if (remaining > 0) {
                        const matQty = character.materialInventory?.get(materialName) || 0;
                        if (remaining >= matQty) {
                            character.materialInventory.delete(materialName);
                        }
                        else {
                            character.materialInventory.set(materialName, matQty - remaining);
                        }
                    }
                    character.markModified('pillInventory');
                    character.markModified('materialInventory');
                }
                await character.save();
                break;
            }
            default:
                throw new middleware_1.AppError(9010, '无效的物品类型');
        }
        const listing = new models_1.MarketListing({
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
    async cancelListing(characterId, listingId) {
        const listing = await models_1.MarketListing.findOne({ _id: listingId, sellerId: characterId, status: 'active' });
        if (!listing)
            throw new middleware_1.AppError(9011, '上架记录不存在或已下架');
        // Build mail attachment
        const attachment = {
            type: listing.itemType,
            name: listing.itemData?.itemName || listing.itemData?.skillName || listing.itemData?.pillName || listing.itemData?.materialName || listing.itemData?.itemName || '未知',
            quantity: listing.quantity,
            quality: listing.itemData?.quality || listing.itemData?.rarity || '',
        };
        if (listing.itemType === 'equipment') {
            attachment.itemData = listing.itemData;
        }
        else if (listing.itemType === 'skill') {
            attachment.itemId = listing.itemData?.skillName || String(listing.itemData?.skillId || '');
        }
        else if (listing.itemType === 'pill') {
            attachment.name = listing.itemData?.pillName || '未知';
        }
        else if (listing.itemType === 'material') {
            attachment.name = listing.itemData?.materialName || '未知';
        }
        else if (listing.itemType === 'item') {
            attachment.name = listing.itemData?.itemName || '未知';
        }
        await MailService_1.mailService.sendMail(characterId, '坊市物品下架通知', `您在坊市上架的「${attachment.name}」×${listing.quantity} 已下架，物品已随邮件返还，请领取。`, [attachment]);
        listing.status = 'cancelled';
        await listing.save();
        return { message: '已下架，物品已通过邮件返还' };
    }
    /**
     * Buy an item from the market
     */
    async buyItem(buyerId, listingId, buyQuantity) {
        const listing = await models_1.MarketListing.findOne({ _id: listingId, status: 'active' });
        if (!listing)
            throw new middleware_1.AppError(9012, '物品已售出或下架');
        if (listing.sellerId.equals(buyerId)) {
            throw new middleware_1.AppError(9013, '不能购买自己的上架物品');
        }
        if (buyQuantity !== undefined) {
            if (buyQuantity < 1)
                throw new middleware_1.AppError(9015, '购买数量无效');
            if (buyQuantity > listing.quantity)
                throw new middleware_1.AppError(9016, '购买数量超过上架数量');
        }
        else {
            buyQuantity = listing.quantity;
        }
        const buyer = await models_1.Character.findById(buyerId);
        if (!buyer)
            throw new middleware_1.AppError(2004, '角色不存在');
        // Calculate total cost (round to avoid seller precision loss on partial buys)
        const totalCost = Math.round(listing.price * buyQuantity / listing.quantity);
        // Check daily spending limit
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const isNewDay = !buyer.dailyMarketDate || buyer.dailyMarketDate.getTime() !== today.getTime();
        const effectiveDailySpent = isNewDay ? 0 : (buyer.dailyMarketSpent || 0);
        if (effectiveDailySpent + totalCost > MAX_DAILY_SPENT) {
            throw new middleware_1.AppError(9017, `今日坊市购买额度已达上限（${MAX_DAILY_SPENT.toLocaleString()} 灵石），请明日再来`);
        }
        if (buyer.spiritStones < totalCost) {
            throw new middleware_1.AppError(9014, '灵石不足');
        }
        // Build mail attachment for buyer
        const buyAttachment = {
            type: listing.itemType,
            name: listing.itemData?.itemName || listing.itemData?.skillName || listing.itemData?.pillName || listing.itemData?.materialName || listing.itemData?.itemName || '未知',
            quantity: buyQuantity,
            quality: listing.itemData?.quality || listing.itemData?.rarity || '',
        };
        if (listing.itemType === 'equipment') {
            buyAttachment.itemData = listing.itemData;
        }
        else if (listing.itemType === 'skill') {
            buyAttachment.itemId = String(listing.itemData?.skillId || '');
        }
        else if (listing.itemType === 'pill') {
            buyAttachment.name = listing.itemData?.pillName || '未知';
        }
        else if (listing.itemType === 'material') {
            buyAttachment.name = listing.itemData?.materialName || '未知';
        }
        else if (listing.itemType === 'item') {
            buyAttachment.name = listing.itemData?.itemName || '未知';
        }
        await MailService_1.mailService.sendMail(buyerId, '坊市购买物品到货', `您在坊市购买的「${buyAttachment.name}」×${buyQuantity} 已到货，请领取。`, [buyAttachment]);
        // Deduct spiritStones and update daily spent atomically (reset if new day)
        const updateFields = {
            $inc: { spiritStones: -totalCost, dailyMarketSpent: totalCost },
        };
        if (isNewDay) {
            updateFields.$set = { dailyMarketDate: today };
        }
        const updatedBuyer = await models_1.Character.findOneAndUpdate({ _id: buyerId, spiritStones: { $gte: totalCost } }, updateFields, { new: true });
        if (!updatedBuyer) {
            throw new middleware_1.AppError(9014, '灵石不足');
        }
        buyer.spiritStones = updatedBuyer.spiritStones;
        // Pay seller (tax based on seller's card, not buyer's)
        const sellerCardBenefits = await MonthlyCardService_1.monthlyCardService.getCardBenefits(listing.sellerId);
        const taxReduction = sellerCardBenefits?.marketTaxReduction || 0;
        const effectiveTaxRate = Math.max(0, TAX_RATE * (1 - taxReduction));
        const tax = Math.floor(totalCost * effectiveTaxRate);
        const sellerPayout = totalCost - tax;
        await models_1.Character.findByIdAndUpdate(listing.sellerId, { $inc: { spiritStones: sellerPayout } });
        // Update listing
        const remaining = listing.quantity - buyQuantity;
        if (remaining <= 0) {
            listing.buyerId = buyerId;
            listing.buyerName = buyer.name;
            listing.status = 'sold';
        }
        else {
            listing.quantity = remaining;
            listing.price = listing.price - totalCost;
        }
        await listing.save();
        // 宗门每日任务：坊市采购
        if (buyer.sectId) {
            SectService_1.sectService.updateMissionProgress(buyerId, 'daily', 6, 1).catch(() => { });
        }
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
    async getListings(filters) {
        const query = { status: 'active' };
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
                        ] },
                ];
            }
            else {
                query.$or = qualityOr;
            }
        }
        else if (filters.search) {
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
        let sort = { createdAt: -1 }; // default: newest first
        if (filters.sortBy === 'price_asc') {
            sort = { price: 1, createdAt: -1 };
        }
        else if (filters.sortBy === 'price_desc') {
            sort = { price: -1, createdAt: -1 };
        }
        const [listings, total] = await Promise.all([
            models_1.MarketListing.find(query)
                .sort(sort)
                .skip(skip)
                .limit(pageSize)
                .lean(),
            models_1.MarketListing.countDocuments(query),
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
    async getMyListings(characterId) {
        const listings = await models_1.MarketListing.find({ sellerId: characterId, status: 'active' })
            .sort({ createdAt: -1 })
            .lean();
        return listings;
    }
    async returnItemToSeller(characterId, listing) {
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        switch (listing.itemType) {
            case 'equipment': {
                const equip = new models_1.Equipment({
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
                const existingSkill = await models_1.Skill.findOne({
                    characterId,
                    skillId: listing.itemData.skillId,
                    rarity: listing.itemData.rarity,
                });
                if (existingSkill) {
                    existingSkill.quantity += listing.quantity;
                    await existingSkill.save();
                }
                else {
                    const skill = new models_1.Skill({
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
                character.pillInventory.set(pillName, currentQty + listing.quantity);
                await character.save();
                break;
            }
            case 'item': {
                const itemName = listing.itemData.itemName;
                const currentItemQty = character.pillInventory?.get(itemName) || 0;
                character.pillInventory.set(itemName, currentItemQty + listing.quantity);
                await character.save();
                break;
            }
            case 'material': {
                const materialName = listing.itemData.materialName;
                if (materialName === '灵铁') {
                    character.carbon = (character.carbon || 0) + listing.quantity;
                }
                else {
                    const currentQty = character.materialInventory?.get(materialName) || 0;
                    character.materialInventory.set(materialName, currentQty + listing.quantity);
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
    async getMarketInfo(characterId) {
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        const activeCount = await models_1.MarketListing.countDocuments({ sellerId: characterId, status: 'active' });
        // Reset daily spent if new day
        const today = new Date();
        today.setHours(0, 0, 0, 0);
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
    async expandSlot(characterId) {
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        if ((character.marketSlots || 1) >= MAX_MARKET_SLOTS) {
            throw new middleware_1.AppError(9018, `货架容量已达上限（${MAX_MARKET_SLOTS}格）`);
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
                throw new middleware_1.AppError(9014, `灵石不足，扩展货架需要 ${stonesCost.toLocaleString()} 灵石`);
            }
            if ((character.carbon || 0) < carbonCost) {
                throw new middleware_1.AppError(9019, `灵铁不足，扩展货架需要 ${carbonCost} 灵铁`);
            }
            character.spiritStones -= stonesCost;
            character.carbon = (character.carbon || 0) - carbonCost;
        }
        else {
            // 10次以上扩展：消耗仙玉，递增
            jadeCost = (expandCount - 9) * SLOT_EXPAND_BASE_JADE;
            if ((character.jade || 0) < jadeCost) {
                throw new middleware_1.AppError(9014, `仙玉不足，扩展货架需要 ${jadeCost} 仙玉`);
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
exports.MarketService = MarketService;
exports.marketService = new MarketService();
//# sourceMappingURL=MarketService.js.map