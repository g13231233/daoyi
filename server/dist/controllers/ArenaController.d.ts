import { Request, Response, NextFunction } from 'express';
export declare class ArenaController {
    ranking(req: Request, res: Response, next: NextFunction): Promise<void>;
    positionInfo(req: Request, res: Response, next: NextFunction): Promise<void>;
    occupy(req: Request, res: Response, next: NextFunction): Promise<void>;
    /**
     * Start an arena challenge battle (returns initial battle state)
     */
    startBattle(req: Request, res: Response, next: NextFunction): Promise<void>;
    /**
     * Process a single battle tick
     */
    tick(req: Request, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>> | undefined>;
    /**
     * Finish arena battle — apply results (victory/defeat)
     */
    finishBattle(req: Request, res: Response, next: NextFunction): Promise<void>;
    setDefenseScheme(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare const arenaController: ArenaController;
//# sourceMappingURL=ArenaController.d.ts.map