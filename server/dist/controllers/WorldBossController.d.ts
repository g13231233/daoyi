import { Request, Response, NextFunction } from 'express';
export declare class WorldBossController {
    /**
     * Get current session status (for entrance display)
     */
    status(req: Request, res: Response, next: NextFunction): Promise<void>;
    /**
     * Enter the BOSS battlefield
     */
    enter(req: Request, res: Response, next: NextFunction): Promise<void>;
    /**
     * Start hunting (click 开始围猎)
     */
    startHunt(req: Request, res: Response, next: NextFunction): Promise<void>;
    /**
     * Player info (rankings, participant data)
     */
    playerInfo(req: Request, res: Response, next: NextFunction): Promise<void>;
    /**
     * Hunt tick - process one round of combat
     */
    huntTick(req: Request, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>> | undefined>;
    /**
     * Player revive
     */
    revive(req: Request, res: Response, next: NextFunction): Promise<void>;
    /**
     * Leave battlefield
     */
    leave(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare const worldBossController: WorldBossController;
//# sourceMappingURL=WorldBossController.d.ts.map