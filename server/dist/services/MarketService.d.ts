import mongoose from 'mongoose';
export declare class MarketService {
    /**
     * List an item on the market
     */
    listItem(characterId: mongoose.Types.ObjectId, itemType: 'equipment' | 'skill' | 'pill' | 'material' | 'item', itemId: string, quantity: number, price: number): Promise<{
        id: mongoose.Types.ObjectId;
        itemType: "equipment" | "pill" | "skill" | "material" | "item";
        itemData: Record<string, any>;
        quantity: number;
        price: number;
        status: string;
        createdAt: Date;
    }>;
    /**
     * Cancel a listing and send item to seller via mail
     */
    cancelListing(characterId: mongoose.Types.ObjectId, listingId: string): Promise<{
        message: string;
    }>;
    /**
     * Buy an item from the market
     */
    buyItem(buyerId: mongoose.Types.ObjectId, listingId: string, buyQuantity?: number): Promise<{
        message: string;
        itemType: "equipment" | "pill" | "skill" | "material" | "item";
        itemData: Record<string, any>;
        quantity: number;
        cost: number;
        tax: number;
    }>;
    /**
     * Get active listings with optional filters
     */
    getListings(filters: {
        itemType?: string;
        quality?: string;
        search?: string;
        sortBy?: string;
        page?: number;
        pageSize?: number;
    }): Promise<{
        listings: (mongoose.FlattenMaps<import("../models").IMarketListing> & Required<{
            _id: mongoose.Types.ObjectId;
        }> & {
            __v: number;
        })[];
        total: number;
        page: number;
        pageSize: number;
        totalPages: number;
    }>;
    /**
     * Get seller's own listings
     */
    getMyListings(characterId: mongoose.Types.ObjectId): Promise<(mongoose.FlattenMaps<import("../models").IMarketListing> & Required<{
        _id: mongoose.Types.ObjectId;
    }> & {
        __v: number;
    })[]>;
    private returnItemToSeller;
    /**
     * Get market info (slot count, daily spent, etc.)
     */
    getMarketInfo(characterId: mongoose.Types.ObjectId): Promise<{
        marketSlots: number;
        marketExpandCount: number;
        maxSlots: number;
        activeListings: number;
        dailyMarketSpent: number;
        maxDailySpent: number;
    }>;
    /**
     * Expand market shelf slots
     */
    expandSlot(characterId: mongoose.Types.ObjectId): Promise<{
        marketSlots: number;
        marketExpandCount: number;
        stonesCost: number;
        carbonCost: number;
        jadeCost: number;
    }>;
}
export declare const marketService: MarketService;
//# sourceMappingURL=MarketService.d.ts.map