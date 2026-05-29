import mongoose from 'mongoose';
export declare class CharacterService {
    /**
     * Create a new character
     */
    createCharacter(userId: string, name: string, gender: 'male' | 'female'): Promise<{
        characterId: string;
        name: string;
        gender: "male" | "female";
        realm: string;
        realmLevel: number;
        attributes: {
            hp: number;
            attack: number;
            skill: number;
            defense: number;
            critRate: number;
            critDmg: number;
            dodge: number;
            speed: number;
        };
        stamina: number;
        spiritStones: number;
        bagCapacity: number;
        unlockedMaps: number[];
    }>;
    /**
     * Get character info
     */
    getCharacterInfo(userId: string): Promise<{
        characterId: string;
        name: string;
        gender: "male" | "female";
        realm: string;
        realmLevel: number;
        currentHp: number;
        maxHp: number;
        exp: number;
        expRequired: number;
        cultivationRate: number;
        baseCultivationRate: number;
        arenaBonus: number;
        puDuPct: number;
        expBoost: number;
        breakthroughRate: number;
        attributes: {
            maxHp: number;
            attack: number;
            skill: number;
            defense: number;
            critRate: number;
            critDmg: number;
            dodge: number;
            speed: number;
        };
        stamina: number;
        maxStamina: number;
        spiritStones: number;
        bagCapacity: number;
        unlockedMaps: number[];
        isCultivating: boolean;
        isAdventuring: boolean;
        cultivationStartedAt: number | null;
        heavenTokens: number;
        consecutiveFailures: number;
        carbon: number;
        breakthroughCooldownUntil: number | null;
        pillInventory: {
            [k: string]: number;
        };
        avatar: string | null;
        activeTitle: string | null;
        activeTitleName: string | null;
        equippedSkills: mongoose.Types.ObjectId[];
        skillSchemeIndex: number;
        sectId: string | null;
        sectCultivationBonus: number;
    }>;
    /**
     * Break through to next realm level
     */
    breakthrough(userId: string, pillCount?: number): Promise<{
        success: boolean;
        message: string;
        consecutiveFailures: number;
        successRate: number;
        expPenalty: number;
        remainingExp: number;
        cooldownUntil: number;
        realm?: undefined;
        realmLevel?: undefined;
        attributes?: undefined;
    } | {
        success: boolean;
        realm: string;
        realmLevel: number;
        attributes: {
            maxHp: number;
            attack: number;
            skill: number;
            defense: number;
            critRate: number;
            critDmg: number;
            dodge: number;
            speed: number;
        };
        remainingExp: number;
        message?: undefined;
        consecutiveFailures?: undefined;
        successRate?: undefined;
        expPenalty?: undefined;
        cooldownUntil?: undefined;
    }>;
    /**
     * Auto-unlock maps based on character's realm
     */
    unlockMapsForRealm(characterId: mongoose.Types.ObjectId, realm: string): Promise<void>;
    /**
     * Sync cultivation exp gained while online (called periodically by frontend)
     * Server calculates exp based on time elapsed since last sync — client-provided value is ignored
     * to prevent exploitation.
     */
    syncCultivationExp(userId: string, _expGained: number): Promise<{
        totalExp: number;
        expGained: number;
        cultivationElapsed: number;
        autoStopped: boolean;
    }>;
    /**
     * Start/stop cultivating
     */
    toggleCultivation(userId: string): Promise<{
        isCultivating: boolean;
    }>;
    /**
     * Upload avatar (base64 string, max 500KB)
     */
    uploadAvatar(userId: string, avatarBase64: string): Promise<{
        avatar: string;
    }>;
    /**
     * Calculate and add offline exp (only if character was cultivating)
     * - 100% speed while online (handled by frontend interval)
     * - 90% speed while offline (calculated here)
     * - Auto-stop after 8 hours offline
     */
    claimOfflineExp(userId: string): Promise<{
        secondsOffline: number;
        expGain: number;
        totalExp: number;
        autoStopped: boolean;
    }>;
}
export declare const characterService: CharacterService;
//# sourceMappingURL=CharacterService.d.ts.map