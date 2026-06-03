import { Request, Response, NextFunction } from 'express';
declare class SectController {
    private getChar;
    list(req: Request, res: Response, next: NextFunction): Promise<void>;
    create(req: Request, res: Response, next: NextFunction): Promise<void>;
    info(req: Request, res: Response, next: NextFunction): Promise<void>;
    apply(req: Request, res: Response, next: NextFunction): Promise<void>;
    approve(req: Request, res: Response, next: NextFunction): Promise<void>;
    leave(req: Request, res: Response, next: NextFunction): Promise<void>;
    kick(req: Request, res: Response, next: NextFunction): Promise<void>;
    transfer(req: Request, res: Response, next: NextFunction): Promise<void>;
    dismiss(req: Request, res: Response, next: NextFunction): Promise<void>;
    upgrade(req: Request, res: Response, next: NextFunction): Promise<void>;
    facilityUpgrade(req: Request, res: Response, next: NextFunction): Promise<void>;
    declaration(req: Request, res: Response, next: NextFunction): Promise<void>;
    appoint(req: Request, res: Response, next: NextFunction): Promise<void>;
    joinMode(req: Request, res: Response, next: NextFunction): Promise<void>;
    pendingApps(req: Request, res: Response, next: NextFunction): Promise<void>;
    donate(req: Request, res: Response, next: NextFunction): Promise<void>;
    missions(req: Request, res: Response, next: NextFunction): Promise<void>;
    claimMission(req: Request, res: Response, next: NextFunction): Promise<void>;
    checkIn(req: Request, res: Response, next: NextFunction): Promise<void>;
    checkInStatus(req: Request, res: Response, next: NextFunction): Promise<void>;
    logs(req: Request, res: Response, next: NextFunction): Promise<void>;
    impeach(req: Request, res: Response, next: NextFunction): Promise<void>;
    voteImpeach(req: Request, res: Response, next: NextFunction): Promise<void>;
    shopList(req: Request, res: Response, next: NextFunction): Promise<void>;
    buyShopItem(req: Request, res: Response, next: NextFunction): Promise<void>;
    leaderboard(req: Request, res: Response, next: NextFunction): Promise<void>;
    mySect(req: Request, res: Response, next: NextFunction): Promise<void>;
    /** 工坊信息 */
    workshopInfo(req: Request, res: Response, next: NextFunction): Promise<void>;
    /** 设置工坊价格（仅宗主） */
    workshopSetPrice(req: Request, res: Response, next: NextFunction): Promise<void>;
    /** 升级工坊设施（仅宗主） */
    workshopUpgrade(req: Request, res: Response, next: NextFunction): Promise<void>;
    /** 化灵台 - 分解装备 */
    workshopDecompose(req: Request, res: Response, next: NextFunction): Promise<void>;
    /** 凝宝坛 - 合成功法（单次） */
    workshopSynthesize(req: Request, res: Response, next: NextFunction): Promise<void>;
    /** 凝宝坛 - 一键合成（勾选功法批量合成） */
    workshopBatchSynthesize(req: Request, res: Response, next: NextFunction): Promise<void>;
    /** 淬灵鼎 - 强化装备 */
    workshopEnhance(req: Request, res: Response, next: NextFunction): Promise<void>;
    /** 绘符案 - 获取附魔材料列表 */
    workshopEnchantMaterials(req: Request, res: Response, next: NextFunction): Promise<void>;
    /** 绘符案 - 附魔装备 */
    workshopEnchant(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare const sectController: SectController;
export {};
//# sourceMappingURL=SectController.d.ts.map