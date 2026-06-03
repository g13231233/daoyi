import mongoose from 'mongoose';
export declare class DropService {
    /**
     * Generate battle rewards based on map config
     * @param options.isSoloMortal - Solo 凡间 mode: white-only drops, reduced rewards, no boss drops
     * @param options.monsterIds - Only generate rewards for specific monster IDs (used by solo mode for wave 1 only)
     */
    generateRewards(characterId: mongoose.Types.ObjectId, mapId: number, options?: {
        isSoloMortal?: boolean;
        monsterIds?: number[];
        fortune?: number;
    }): Promise<{
        exp: number;
        spiritStones: number;
        items: any[];
    }>;
    /**
     * Generate a herb drop with quality filtered by the map's herb quality ratio.
     * Also drops 灵泉 and 异火 as bonus materials.
     */
    generateHerbDrop(qualityRatio: Record<string, number>): {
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
        skillId?: string;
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