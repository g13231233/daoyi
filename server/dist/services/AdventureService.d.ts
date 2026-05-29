import mongoose from 'mongoose';
import { AdventureItem, AdventureLogEntry } from '../models';
export declare class AdventureService {
    private adventureTimers;
    /**
     * Start adventuring
     */
    startAdventure(userId: string): Promise<{
        isAdventuring: boolean;
    }>;
    /**
     * End adventuring manually — items go to bag
     */
    endAdventure(userId: string): Promise<{
        totalExp: number;
        totalStones: number;
        itemCount: number;
        items: string[];
    }>;
    /**
     * Auto-stop adventure — items go to mail
     */
    autoStopAdventure(characterId: mongoose.Types.ObjectId): Promise<void>;
    /**
     * Get adventure status
     */
    getStatus(userId: string): Promise<{
        isAdventuring: boolean;
        adventureStartedAt: number | null;
        adventureItems: AdventureItem[];
        adventureLog: AdventureLogEntry[];
        autoStopped: boolean;
    }>;
    /**
     * Schedule next random event for a character
     */
    private scheduleNextEvent;
    /**
     * Trigger a random event for a character. Returns true if adventure is still active.
     */
    private triggerEvent;
    /**
     * Generate a random event
     */
    private generateEvent;
    /**
     * Generate rewards based on event type and character realm
     */
    private generateRewards;
    /**
     * Create an equipment item during adventure (stored as data, not in DB)
     */
    private createAdventureEquipment;
    /**
     * Cancel pending timer for a character
     */
    private cancelTimer;
}
export declare const adventureService: AdventureService;
//# sourceMappingURL=AdventureService.d.ts.map