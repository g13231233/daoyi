import { Request, Response, NextFunction } from 'express';
export declare class TreasureController {
    current(req: Request, res: Response, next: NextFunction): Promise<void>;
    pool(_req: Request, res: Response, next: NextFunction): Promise<void>;
    join(req: Request, res: Response, next: NextFunction): Promise<void>;
    records(_req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare const treasureController: TreasureController;
//# sourceMappingURL=TreasureController.d.ts.map