import { Request, Response, NextFunction } from 'express';
export declare class TowerController {
    progress(req: Request, res: Response, next: NextFunction): Promise<void>;
    floorInfo(req: Request, res: Response, next: NextFunction): Promise<void>;
    start(req: Request, res: Response, next: NextFunction): Promise<void>;
    tick(req: Request, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>> | undefined>;
    useSkill(req: Request, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>> | undefined>;
    finish(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare const towerController: TowerController;
//# sourceMappingURL=TowerController.d.ts.map