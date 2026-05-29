import { Request, Response, NextFunction } from 'express';
export declare class CharacterController {
    create(req: Request, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>> | undefined>;
    info(req: Request, res: Response, next: NextFunction): Promise<void>;
    publicInfo(req: Request, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>> | undefined>;
    breakthrough(req: Request, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>> | undefined>;
    syncCultivation(req: Request, res: Response, next: NextFunction): Promise<void>;
    toggleCultivation(req: Request, res: Response, next: NextFunction): Promise<void>;
    setBonuses(req: Request, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>> | undefined>;
    uploadAvatar(req: Request, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>> | undefined>;
    claimOfflineExp(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare const characterController: CharacterController;
//# sourceMappingURL=CharacterController.d.ts.map