import { Request, Response, NextFunction } from 'express';
export declare class TeamController {
    create(req: Request, res: Response, next: NextFunction): Promise<void>;
    info(req: Request, res: Response, next: NextFunction): Promise<void>;
    current(req: Request, res: Response, next: NextFunction): Promise<void>;
    list(req: Request, res: Response, next: NextFunction): Promise<void>;
    join(req: Request, res: Response, next: NextFunction): Promise<void>;
    leave(req: Request, res: Response, next: NextFunction): Promise<void>;
    startBattle(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare const teamController: TeamController;
//# sourceMappingURL=TeamController.d.ts.map