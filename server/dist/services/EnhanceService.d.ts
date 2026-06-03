import mongoose from 'mongoose';
export declare class EnhanceService {
    /**
     * Enhance an equipment item
     */
    enhance(characterId: mongoose.Types.ObjectId, equipmentId: string): Promise<{
        enhanced: boolean;
        equipmentId: string;
        enhanceLevel: number;
        cost: number;
        stoneCost: number;
        remainingCarbon: number;
        remainingStones: number;
    }>;
    /**
     * Inherit enhance level from one equipment to another
     * Source equipment's enhance level is reset to 0, target gains the level.
     * Cost: spirit stones = transferredLevels * 500
     */
    inherit(characterId: mongoose.Types.ObjectId, fromEquipmentId: string, toEquipmentId: string): Promise<{
        inherited: boolean;
        fromEquipmentId: string;
        toEquipmentId: string;
        transferredLevels: number;
        newEnhanceLevel: number;
        stoneCost: number;
        remainingStones: number;
    }>;
}
export declare const enhanceService: EnhanceService;
//# sourceMappingURL=EnhanceService.d.ts.map