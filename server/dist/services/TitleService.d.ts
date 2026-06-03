import mongoose from 'mongoose';
import { ITitleConfig, ITitleEffect } from '../data/titles';
export declare class TitleService {
    /**
     * 获取全部称号配置（含玩家拥有状态）
     */
    getAllTitleStatus(characterId: mongoose.Types.ObjectId): Promise<{
        id: string;
        name: string;
        description: string;
        type: "permanent" | "timed";
        color: string;
        effects: ITitleEffect[];
        duration: number | undefined;
        owned: boolean;
        isActive: boolean;
        expiresAt: number | null;
        obtainedAt: number | null;
    }[]>;
    /**
     * 获取玩家已拥有称号列表
     */
    getOwnedTitles(characterId: mongoose.Types.ObjectId): Promise<{
        id: string;
        name: string;
        color: string;
        effects: ITitleEffect[];
        type: "permanent" | "timed";
        isActive: boolean;
        expiresAt: number | null;
        obtainedAt: number;
    }[]>;
    /**
     * 获取当前激活称号的效果
     */
    getActiveTitleEffects(characterId: mongoose.Types.ObjectId): Promise<ITitleEffect[]>;
    /**
     * 获取当前激活的称号ID（检查过期）
     */
    getActiveTitleId(characterId: mongoose.Types.ObjectId): Promise<string | null>;
    /**
     * 激活称号
     */
    activateTitle(characterId: mongoose.Types.ObjectId, titleId: string): Promise<{
        titleId: string;
        name: string;
    }>;
    /**
     * 解除当前激活称号
     */
    deactivateTitle(characterId: mongoose.Types.ObjectId): Promise<{
        success: boolean;
    }>;
    /**
     * 授予称号核心逻辑
     * @returns 是否为新获得称号
     */
    grantTitle(characterId: mongoose.Types.ObjectId, titleId: string): Promise<{
        isNew: boolean;
        titleConfig: ITitleConfig | undefined;
    }>;
    /**
     * 通知客户端弹出称号获得动画
     */
    notifyTitleUnlocked(characterId: mongoose.Types.ObjectId, titleId: string): Promise<void>;
    /**
     * 突破后检查境界称号
     */
    checkRealmTitles(characterId: mongoose.Types.ObjectId, realm: string): Promise<string[]>;
    /**
     * 检查斩仙台称号
     */
    checkArenaTitles(characterId: mongoose.Types.ObjectId, wins: number, totalMatches: number): Promise<string[]>;
    /**
     * 检查通天塔称号
     */
    checkTowerTitles(characterId: mongoose.Types.ObjectId, highestFloor: number): Promise<string[]>;
    /**
     * 检查功法收集称号
     */
    checkCollectionTitles(characterId: mongoose.Types.ObjectId, uniqueSkillCount: number): Promise<string[]>;
    /**
     * 检查装备收集称号
     */
    checkEquipmentTitles(characterId: mongoose.Types.ObjectId): Promise<string[]>;
    /**
     * 服务端启动时收集全部功法种类数
     */
    private getTotalSkillTypes;
    /**
     * 玩家登录时检查过期称号
     */
    checkExpiredOnLogin(characterId: mongoose.Types.ObjectId): Promise<{
        removedCount: number;
        expiringCount: number;
    }>;
    /**
     * 服务端定时任务：扫描所有过期称号
     */
    processAllExpiredTitles(): Promise<{
        removedCount: number;
        remindedCount: number;
    }>;
    /**
     * 检查宗门等级排行前三，授予相应称号
     * 第1名 → 天下第一宗（sect_champion）
     * 第2名 → 威震四方（sect_top3）
     * 第3名 → 名动一方（sect_top10）
     * 每日定时运行，自动清理排名下降者的称号
     */
    checkSectLevelTitles(): Promise<{
        granted: {
            sectName: string;
            rank: number;
        }[];
        removedCount: number;
    }>;
    /**
     * 玩家加入宗门时，立即检查并授予对应排行称号
     */
    grantSectTitleBySect(characterId: mongoose.Types.ObjectId, sectId: mongoose.Types.ObjectId): Promise<void>;
}
export declare const titleService: TitleService;
//# sourceMappingURL=TitleService.d.ts.map