import mongoose, { Document } from 'mongoose';
export interface AdventureItem {
    type: 'equipment' | 'pill' | 'skill' | 'material' | 'item';
    itemId: string;
    name: string;
    quantity: number;
    quality?: string;
    data?: any;
}
export interface AdventureLogEntry {
    timestamp: Date;
    timeLabel: string;
    location: string;
    title: string;
    description: string;
    rewards: {
        exp?: number;
        spiritStones?: number;
        items?: string[];
    };
    eventType: string;
}
export interface ICharacter extends Document {
    userId: mongoose.Types.ObjectId;
    name: string;
    gender: 'male' | 'female';
    realm: string;
    realmLevel: number;
    exp: number;
    stamina: number;
    maxStamina: number;
    staminaPillUsed: number;
    spiritStones: number;
    bagCapacity: number;
    bagExpandCount: number;
    currentHp: number;
    maxHp: number;
    totalPower: number;
    skillSchemeIndex: number;
    equippedSkills: mongoose.Types.ObjectId[];
    isCultivating: boolean;
    cultivationStartedAt: Date | null;
    lastOnlineAt: Date;
    offlineExp: number;
    pillBuffs: Array<{
        pillId: string;
        name: string;
        type: string;
        effect: Record<string, number>;
        expiresAt: Date;
    }>;
    pillInventory: Map<string, number>;
    materialInventory: Map<string, number>;
    jade: number;
    heavenTokens: number;
    arenaPoints: number;
    daoYiOccupyCount: number;
    consecutiveFailures: number;
    carbon: number;
    breakthroughCooldownUntil: Date | null;
    isInBattle: boolean;
    shield: number;
    avatar: string | null;
    activeTitle: string | null;
    nameEffect: string;
    cardType: string;
    monthlyCardExpiresAt: Date | null;
    marketSlots: number;
    marketExpandCount: number;
    dailyMarketSpent: number;
    dailyMarketDate: Date | null;
    sectId: mongoose.Types.ObjectId | null;
    sectLeaveAt: Date | null;
    skillPoints: number;
    skillTree: Map<string, number>;
    isAdventuring: boolean;
    adventureStartedAt: Date | null;
    adventureItems: AdventureItem[];
    adventureLog: AdventureLogEntry[];
    createdAt: Date;
    updatedAt: Date;
}
export declare const Character: mongoose.Model<ICharacter, {}, {}, {}, mongoose.Document<unknown, {}, ICharacter, {}, {}> & ICharacter & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=Character.d.ts.map