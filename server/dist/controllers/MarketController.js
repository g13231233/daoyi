"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.marketController = exports.MarketController = void 0;
const services_1 = require("../services");
const utils_1 = require("../utils");
class MarketController {
    async listItem(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { itemType, itemId, quantity, price } = req.body;
            const result = await services_1.marketService.listItem(characterId, itemType, itemId, quantity || 1, price);
            res.json({ code: 0, message: '上架成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async cancel(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { listingId } = req.body;
            const result = await services_1.marketService.cancelListing(characterId, listingId);
            res.json({ code: 0, message: '下架成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async buy(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { listingId, quantity } = req.body;
            const result = await services_1.marketService.buyItem(characterId, listingId, quantity);
            res.json({ code: 0, message: '购买成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async listings(req, res, next) {
        try {
            await (0, utils_1.requireCharacter)(req.user.userId);
            const { itemType, quality, search, sortBy, page, pageSize } = req.query;
            const result = await services_1.marketService.getListings({
                itemType: itemType,
                quality: quality,
                search: search,
                sortBy: sortBy,
                page: page ? parseInt(page) : undefined,
                pageSize: pageSize ? parseInt(pageSize) : undefined,
            });
            res.json({ code: 0, message: '成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async myListings(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const result = await services_1.marketService.getMyListings(characterId);
            res.json({ code: 0, message: '成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async marketInfo(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const result = await services_1.marketService.getMarketInfo(characterId);
            res.json({ code: 0, message: '成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async expandSlot(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const result = await services_1.marketService.expandSlot(characterId);
            res.json({ code: 0, message: '货架扩展成功', data: result });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.MarketController = MarketController;
exports.marketController = new MarketController();
//# sourceMappingURL=MarketController.js.map