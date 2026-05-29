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
        activeBuffs: any;
    }>;
    /**
     * Expand bag capacity
     */
    expandBag(characterId: mongoose.Types.ObjectId): Promise<{
        newCapacity: number;
        cost: number;
        remainingStones: number;
    }>;
    /**
     * Use an item (pill)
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
    /**
     * Get active pill buffs for a character
     */
    getActiveBuffs(characterId: mongoose.Types.ObjectId): Promise<{
        name: any;
        remainingMs: number;
    }[]>;
    /**
     * Decompose a pill into 天机密令
     */
    decomposePill(characterId: mongoose.Types.ObjectId, pillName: string): Promise<{
        decomposed: boolean;
        pillName: string;
        success: boolean;
        obtainedTokens: number;
    }>;
}
export declare const bagService: BagService;
//# sourceMappingURL=BagService.d.ts.map