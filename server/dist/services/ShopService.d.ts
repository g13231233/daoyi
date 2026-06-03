import mongoose from 'mongoose';
export declare class ShopService {
    /**
     * Get free draw status
     */
    getStatus(characterId: mongoose.Types.ObjectId): Promise<{
        skillFreeAvailable: boolean;
        pillFreeAvailable: boolean;
    }>;
    /**
     * Draw a skill (free or paid using 功法残卷)
     */
    drawSkill(characterId: mongoose.Types.ObjectId, paid?: boolean): Promise<{
        name: string;
        quality: string;
        quantity: number;
        isFree: boolean;
        isPaid: boolean;
    } | null>;
    /**
     * Draw a pill (free or paid using 天机密令)
     */
    drawPill(characterId: mongoose.Types.ObjectId, paid?: boolean): Promise<{
        name: string;
        quality: null;
        quantity: number;
        isFree: boolean;
    }>;
    private generateSkillDraw;
    private generatePillDraw;
}
export declare const shopService: ShopService;
//# sourceMappingURL=ShopService.d.ts.map