"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.marketService = exports.MarketService = void 0;
const models_1 = require("../models");
const middleware_1 = require("../middleware");
const game_1 = require("../types/game");
const MailService_1 = require("./MailService");
const TAX_RATE = 0.05; // 5% transaction tax
const MAX_LISTINGS_PER_PLAYER = 20;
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
        // Check listing limit
        const activeCount = await models_1.MarketListing.countDocuments({ sellerId: characterId, status: 'active' });
        if (activeCount >= MAX_LISTINGS_PER_PLAYER) {
            throw new middleware_1.AppError(9002, `最多同时上架${MAX_LISTINGS_PER_PLAYER}件物品`);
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
                const skill = await models_1.Skill.findOne({ _id: itemId, characterId });
                if (!skill)
                    throw new middleware_1.AppError(9005, '功法不存在');
                if (quantity < 1 || quantity > skill.quantity)
                    throw new middleware_1.AppError(9006, '数量不足');
                if (character.equippedSkills?.some(id => id.equals(skill._id))) {
                    throw new middleware_1.AppError(9004, '已装备的功法不能上架');
                }
                const skillConfig = game_1.ALL_SKILLS[skill.skillName];
                itemData = {
                    skillId: skill.skillId,
                    skillName: skill.skillName,
                    rarity: skill.rarity,
                    description: skillConfig?.description || '',
                };
                if (quantity >= skill.quantity) {
                    await models_1.Skill.deleteOne({ _id: itemId });
                }
                else {
                    skill.quantity -= quantity;
                    await skill.save();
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
                const currentItemQty = character.pillInventory?.get(itemName) || 0;
                if (currentItemQty < quantity)
                    throw new middleware_1.AppError(9009, '道具数量不足');
                itemData = { itemName, quality: '金色' };
                if (currentItemQty <= quantity) {
                    character.pillInventory.delete(itemName);
                }
                else {
                    character.pillInventory.set(itemName, currentItemQty - quantity);
                }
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
                    currentQty = character.pillInventory?.get(materialName) || 0;
                }
                if (currentQty < quantity)
                    throw new middleware_1.AppError(9009, '材料数量不足');
                itemData = { materialName, quality: '紫色' };
                if (isCarbon) {
                    character.carbon = (character.carbon || 0) - quantity;
                }
                else {
                    if (currentQty <= quantity) {
                        character.pillInventory.delete(materialName);
                    }
                    else {
                        character.pillInventory.set(materialName, currentQty - quantity);
                    }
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
            buyQuantity = Math.min(buyQuantity, listing.quantity);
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
        // Calculate unit price and total cost
        const unitPrice = listing.price / listing.quantity;
        const totalCost = Math.floor(unitPrice * buyQuantity);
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
        // Deduct spiritStones from buyer
        buyer.spiritStones -= totalCost;
        await buyer.save();
        // Pay seller (after tax)
        const tax = Math.floor(totalCost * TAX_RATE);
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
        const [listings, total] = await Promise.all([
            models_1.MarketListing.find(query)
                .sort({ createdAt: -1 })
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
                    const currentQty = character.pillInventory?.get(materialName) || 0;
                    character.pillInventory.set(materialName, currentQty + listing.quantity);
                }
                await character.save();
                break;
            }
        }
    }
    async giveItemToBuyer(buyerId, listing, buyQuantity) {
        const qty = buyQuantity ?? listing.quantity;
        switch (listing.itemType) {
            case 'equipment': {
                // Equipment can only be bought one at a time
                const equip = new models_1.Equipment({
                    characterId: buyerId,
                    equipSlot: listing.itemData.equipSlot,
                    slotName: listing.itemData.slotName,
                    quality: listing.itemData.quality,
                    setName: listing.itemData.setName,
                    itemName: listing.itemData.itemName,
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
                    characterId: buyerId,
                    skillId: listing.itemData.skillId,
                    rarity: listing.itemData.rarity,
                });
                if (existingSkill) {
                    existingSkill.quantity += qty;
                    await existingSkill.save();
                }
                else {
                    const skill = new models_1.Skill({
                        characterId: buyerId,
                        skillId: listing.itemData.skillId,
                        skillName: listing.itemData.skillName,
                        rarity: listing.itemData.rarity,
                        quantity: qty,
                    });
                    await skill.save();
                }
                break;
            }
            case 'pill': {
                const character = await models_1.Character.findById(buyerId);
                if (!character)
                    throw new middleware_1.AppError(2004, '角色不存在');
                const pillName = listing.itemData.pillName;
                const currentQty = character.pillInventory?.get(pillName) || 0;
                character.pillInventory.set(pillName, currentQty + qty);
                await character.save();
                break;
            }
            case 'item': {
                const character = await models_1.Character.findById(buyerId);
                if (!character)
                    throw new middleware_1.AppError(2004, '角色不存在');
                const itemName = listing.itemData.itemName;
                const currentItemQty = character.pillInventory?.get(itemName) || 0;
                character.pillInventory.set(itemName, currentItemQty + qty);
                await character.save();
                break;
            }
            case 'material': {
                const character = await models_1.Character.findById(buyerId);
                if (!character)
                    throw new middleware_1.AppError(2004, '角色不存在');
                const materialName = listing.itemData.materialName;
                if (materialName === '灵铁') {
                    character.carbon = (character.carbon || 0) + qty;
                }
                else {
                    const currentQty = character.pillInventory?.get(materialName) || 0;
                    character.pillInventory.set(materialName, currentQty + qty);
                }
                await character.save();
                break;
            }
        }
    }
}
exports.MarketService = MarketService;
exports.marketService = new MarketService();
//# sourceMappingURL=MarketService.js.map