import { AdventureItem, AdventureLogEntry } from '../models';
export declare class AdventureService {
    startAdventure(userId: string): Promise<{
        isAdventuring: boolean;
    }>;
    endAdventure(userId: string): Promise<{
        totalExp: number;
        totalStones: number;
        itemCount: number;
        items: string[];
    }>;
    getStatus(userId: string): Promise<{
        isAdventuring: boolean;
        adventureStartedAt: null;
        adventureItems: any;
        adventureLog: any;
        autoStopped: boolean;
    } | {
        isAdventuring: boolean;
        adventureStartedAt: number;
        adventureItems: AdventureItem[];
        adventureLog: AdventureLogEntry[];
        autoStopped: boolean;
    }>;
    /**
     * 计算并补发所有未处理的 tick
     * @returns hitMax — 是否已达 8 小时上限
     */
    private processPendingTicks;
    private readonly EVENTS;
    private pickEvent;
    /** 按境界选取合适品质的草药 */
    private pickHerbByRealm;
    /** 按境界限制的品质roll — 产草药/物品用 */
    private rollQualityByRealm;
    /**
     * 单个 tick —— 丰富事件 + 新奖励表
     */
    private generateTickRewards;
    /**
     * 生成事件文案 + 收获摘要
     */
    private buildEventDescription;
    private autoStopAndReturn;
}
export declare const adventureService: AdventureService;
//# sourceMappingURL=AdventureService.d.ts.map