import mongoose from 'mongoose';
export declare class EquipmentService {
    /**
     * List all equipment for a character
     */
    listEquipment(characterId: mongoose.Types.ObjectId): Promise<(mongoose.Document<unknown, {}, import("../models").IEquipment, {}, {}> & import("../models").IEquipment & Required<{
        _id: mongoose.Types.ObjectId;
    }> & {
        __v: number;
    })[]>;
    /**
     * Equip an item
     */
    equipItem(characterId: mongoose.Types.ObjectId, equipmentId: string): Promise<{
        equipped: boolean;
        slot: string;
    }>;
    /**
     * Unequip an item
     */
    unequipItem(characterId: mongoose.Types.ObjectId, equipmentId: string): Promise<{
        unequipped: boolean;
        slot: string;
    }>;
    /**
     * Decompose equipment into 碳元素 (carbon element)
     */
    decomposeItems(characterId: mongoose.Types.ObjectId, equipmentIds: string[]): Promise<{
        decomposed: number;
        obtainedCarbon: number;
    }>;
    /**
     * Decompose all items of a given quality into 碳元素
     */
    decomposeAllByQuality(characterId: mongoose.Types.ObjectId, quality: string): Promise<{
        decomposed: number;
        obtainedCarbon: number;
    }>;
}
export declare const equipmentService: EquipmentService;
//# sourceMappingURL=EquipmentService.d.ts.map