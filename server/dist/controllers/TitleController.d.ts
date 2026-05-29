import { Request, Response, NextFunction } from 'express';
export declare class TitleController {
    /**
     * GET /api/title/list — 全部称号配置（含已拥有/未拥有状态）
     */
    list(req: Request, res: Response, next: NextFunction): Promise<void>;
    /**
     * GET /api/title/owned — 玩家已拥有称号列表
     */
    owned(req: Request, res: Response, next: NextFunction): Promise<void>;
    /**
     * POST /api/title/activate — 激活称号
     */
    activate(req: Request, res: Response, next: NextFunction): Promise<void>;
    /**
     * POST /api/title/deactivate — 解除激活称号
     */
    deactivate(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare const titleController: TitleController;
//# sourceMappingURL=TitleController.d.ts.map