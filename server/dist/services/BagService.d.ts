import mongoose from 'mongoose';
export declare class BagService {
    /**
     * Get bag contents
     */
    getBag(characterId: mongoose.Types.ObjectId, character?: any): Promise<{
        capacity: any;
        usedCount: any;
        equipment: (mongoose.Document<unknown, {}, import("../models").IEquipment, {}, {}> & import("../models").IEquipment & Required<{
            _id: mongoose.Types.ObjectId;
        }> & {
            __v: number;
        })[];
        skills: (import("../models").ISkill & Required<{
            _id: mongoose.Types.ObjectId;
        }> & {
            __v: number;
        })[];
        pills: Record<string, number>;
        materialInventory: Record<string, number>;
        activeBuffs: any;
        nextExpandCost: number | null;
        nextExpandCarbonCost: number | null;
    }>;
    /**
     * Expand bag capacity
     */
    expandBag(characterId: mongoose.Types.ObjectId): Promise<{
        newCapacity: number;
        cost: number;
        carbonCost: number;
        remainingStones: number;
        remainingCarbon: number;
    }>;
    /**
     * Use an item (pill) — validates before deducting
     */
    useItem(characterId: mongoose.Types.ObjectId, itemType: string, itemId: string, quantity?: number): Promise<{
        used: boolean;
        itemName: string;
        quantity: number;
    }>;
    /**
     * Apply an instant pill effect
     */
    private applyInstantPill;
    /**
     * Apply a continuous (buff) pill effect
     */
    private applyContinuousPill;
    /**
     * Recalculate pill buff contributions to attributes
     */
    recalcPillBuffs(characterId: mongoose.Types.ObjectId): Promise<void>;
    ensureBagSpace(characterId: mongoose.Types.ObjectId, newSlots?: number): Promise<void>;
    getBagUsage(characterId: mongoose.Types.ObjectId): Promise<{
        usedCount: number;
        capacity: number;
    }>;
    getActiveBuffs(characterId: mongoose.Types.ObjectId): Promise<{
        name: any;
        remainingMs: number;
    }[]>;
}
export declare const bagService: BagService;
//# sourceMappingURL=BagService.d.ts.map