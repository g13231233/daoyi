import mongoose from 'mongoose';
export declare class DropService {
    /**
     * Generate battle rewards based on map config
     */
    generateRewards(characterId: mongoose.Types.ObjectId, mapId: number): Promise<{
        exp: number;
        spiritStones: number;
        items: any[];
    }>;
    /**
     * Generate a pill drop with quality filtered by the map's pill quality ratio
     */
    generatePillDrop(qualityRatio: Record<string, number>): {
        type: string;
        name: string;
        quality: string;
        quantity: number;
    } | null;
    /**
     * Generate a skill/功法 drop with quality determined by the map's skill quality ratio
     */
    generateSkillDrop(characterId: mongoose.Types.ObjectId, qualityRatio: Record<string, number>): Promise<{
        type: string;
        name: string;
        quality: string;
        quantity: number;
    } | null>;
    /**
     * Generate an equipment drop
     */
    generateEquipmentDrop(characterId: mongoose.Types.ObjectId, mapConfig: any): Promise<{
        type: string;
        id: string;
        name: string;
        quality: string;
        quantity: number;
    } | null>;
    private rollQuality;
    private getSetNameForQuality;
    /**
     * Randomize base attributes within variance range based on quality
     */
    private randomizeBaseAttr;
}
export declare const dropService: DropService;
//# sourceMappingURL=DropService.d.ts.map