import { Request, Response, NextFunction } from 'express';
export declare class RedemptionCodeController {
    redeem(req: Request, res: Response, next: NextFunction): Promise<void>;
    generate(req: Request, res: Response, next: NextFunction): Promise<void>;
    getItems(req: Request, res: Response, next: NextFunction): Promise<void>;
    list(req: Request, res: Response, next: NextFunction): Promise<void>;
    private generateRandomCode;
}
export declare const redemptionCodeController: RedemptionCodeController;
//# sourceMappingURL=RedemptionCodeController.d.ts.map