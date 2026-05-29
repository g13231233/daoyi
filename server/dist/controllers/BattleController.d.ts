import { Request, Response, NextFunction } from 'express';
export declare class BattleController {
    start(req: Request, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>> | undefined>;
    tick(req: Request, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>> | undefined>;
    useSkill(req: Request, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>> | undefined>;
    finish(req: Request, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>> | undefined>;
}
export declare const battleController: BattleController;
//# sourceMappingURL=BattleController.d.ts.map