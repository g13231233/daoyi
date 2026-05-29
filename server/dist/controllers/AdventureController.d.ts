import { Request, Response, NextFunction } from 'express';
export declare class AdventureController {
    start(req: Request, res: Response, next: NextFunction): Promise<void>;
    end(req: Request, res: Response, next: NextFunction): Promise<void>;
    status(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare const adventureController: AdventureController;
//# sourceMappingURL=AdventureController.d.ts.map