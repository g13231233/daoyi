import { Request, Response, NextFunction } from 'express';
export declare class EquipmentController {
    list(req: Request, res: Response, next: NextFunction): Promise<void>;
    equip(req: Request, res: Response, next: NextFunction): Promise<void>;
    unequip(req: Request, res: Response, next: NextFunction): Promise<void>;
    decompose(req: Request, res: Response, next: NextFunction): Promise<void>;
    decomposeAll(req: Request, res: Response, next: NextFunction): Promise<void>;
    toggleLock(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare const equipmentController: EquipmentController;
//# sourceMappingURL=EquipmentController.d.ts.map