import { Request, Response, NextFunction } from 'express';
export declare class MailController {
    list(req: Request, res: Response, next: NextFunction): Promise<void>;
    claim(req: Request, res: Response, next: NextFunction): Promise<void>;
    claimAll(req: Request, res: Response, next: NextFunction): Promise<void>;
    delete(req: Request, res: Response, next: NextFunction): Promise<void>;
    deleteRead(req: Request, res: Response, next: NextFunction): Promise<void>;
    markRead(req: Request, res: Response, next: NextFunction): Promise<void>;
    markAllRead(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare const mailController: MailController;
//# sourceMappingURL=MailController.d.ts.map