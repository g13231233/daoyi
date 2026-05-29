import { Request, Response, NextFunction } from 'express';
export declare class BagController {
    getBag(req: Request, res: Response, next: NextFunction): Promise<void>;
    expand(req: Request, res: Response, next: NextFunction): Promise<void>;
    useItem(req: Request, res: Response, next: NextFunction): Promise<void>;
    getBuffs(req: Request, res: Response, next: NextFunction): Promise<void>;
    decomposePill(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare const bagController: BagController;
//# sourceMappingURL=BagController.d.ts.map