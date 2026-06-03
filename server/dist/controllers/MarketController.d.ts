import { Request, Response, NextFunction } from 'express';
export declare class MarketController {
    listItem(req: Request, res: Response, next: NextFunction): Promise<void>;
    cancel(req: Request, res: Response, next: NextFunction): Promise<void>;
    buy(req: Request, res: Response, next: NextFunction): Promise<void>;
    listings(req: Request, res: Response, next: NextFunction): Promise<void>;
    myListings(req: Request, res: Response, next: NextFunction): Promise<void>;
    marketInfo(req: Request, res: Response, next: NextFunction): Promise<void>;
    expandSlot(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare const marketController: MarketController;
//# sourceMappingURL=MarketController.d.ts.map