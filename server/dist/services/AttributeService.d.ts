import mongoose from 'mongoose';
import { IAttribute } from '../models/Attribute';
export declare class AttributeService {
    /**
     * Initialize base attributes for a new character
     */
    initAttributes(characterId: mongoose.Types.ObjectId, gender?: 'male' | 'female'): Promise<mongoose.Document<unknown, {}, IAttribute, {}, {}> & IAttribute & Required<{
        _id: mongoose.Types.ObjectId;
    }> & {
        __v: number;
    }>;
    /**
     * Update base attributes after realm breakthrough
     */
    addBreakthroughBonus(characterId: mongoose.Types.ObjectId, isMajorBreakthrough: boolean): Promise<(mongoose.Document<unknown, {}, IAttribute, {}, {}> & IAttribute & Required<{
        _id: mongoose.Types.ObjectId;
    }> & {
        __v: number;
    }) | undefined>;
    /**
     * Calculate effective attributes with all bonuses applied
     */
    getEffectiveAttributes(characterId: mongoose.Types.ObjectId): Promise<{
        maxHp: number;
        attack: number;
        skill: number;
        defense: number;
        critRate: number;
        critDmg: number;
        dodge: number;
        speed: number;
        hit: number;
        fortune: number;
        lifeSteal: number;
        controlImmune: number;
        block: number;
        thorns: number;
        penetrate: number;
        healAmplify: number;
    }>;
    /**
     * Recalculate and save equipment bonuses
     */
    recalcEquipmentBonuses(characterId: mongoose.Types.ObjectId): Promise<(mongoose.Document<unknown, {}, IAttribute, {}, {}> & IAttribute & Required<{
        _id: mongoose.Types.ObjectId;
    }> & {
        __v: number;
    }) | undefined>;
    private mergeBonuses;
    private addAffixToStats;
    /**
     * Recalculate and save passive skill percentage bonuses
     */
    recalcSkillBonuses(characterId: mongoose.Types.ObjectId): Promise<(mongoose.Document<unknown, {}, IAttribute, {}, {}> & IAttribute & Required<{
        _id: mongoose.Types.ObjectId;
    }> & {
        __v: number;
    }) | undefined>;
    /**
     * Compute total battle power from effective attributes
     */
    computePower(attrs: {
        maxHp: number;
        attack: number;
        skill: number;
        defense: number;
        critRate: number;
        critDmg: number;
        dodge: number;
        speed: number;
        hit: number;
        fortune: number;
        lifeSteal: number;
        controlImmune: number;
        block: number;
        thorns: number;
        penetrate: number;
        healAmplify: number;
    }): number;
    /**
     * Get and sync total power to Character model
     */
    syncPower(characterId: mongoose.Types.ObjectId): Promise<number>;
    /**
     * Get passive skill battle effects for a character
     */
    getPassiveEffects(characterId: mongoose.Types.ObjectId): Promise<{
        name: string;
        rarity: string;
        effect: Record<string, number>;
    }[]>;
    /**
     * Get set bonus info for display - returns which sets are active and their bonuses
     */
    getSetBonusInfo(characterId: mongoose.Types.ObjectId): Promise<{
        setName: string;
        count: number;
        bonuses: Record<string, {
            desc: string;
            unlocked: boolean;
        }>;
    }[]>;
    private formatSetBonusDesc;
}
export declare const attributeService: AttributeService;
//# sourceMappingURL=AttributeService.d.ts.map