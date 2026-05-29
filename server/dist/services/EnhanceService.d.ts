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
        remainingCarbon: number;
    }>;
}
export declare const enhanceService: EnhanceService;
//# sourceMappingURL=EnhanceService.d.ts.map