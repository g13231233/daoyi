import { Request, Response } from 'express';
export declare class HeavenBossController {
    /**
     * GET /game/heaven-boss/ranking
     */
    ranking(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /game/heaven-boss/battle-record
     */
    battleRecord(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /game/heaven-boss/current
     */
    current(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /game/heaven-boss/battle/start
     */
    startBattle(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /game/heaven-boss/battle/tick
     */
    tick(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /game/heaven-boss/battle/finish
     */
    finishBattle(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    private generateBossDrops;
}
export declare const heavenBossController: HeavenBossController;
//# sourceMappingURL=HeavenBossController.d.ts.map