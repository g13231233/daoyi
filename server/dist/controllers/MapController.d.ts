import { Request, Response, NextFunction } from 'express';
export declare class MapController {
    /**
     * Find broken links in the map chain (previous map isUnlocked=true but isCleared=false)
     * and repair them. This fixes stuck characters where team battle victories before the
     * TeamService fix never set isCleared, causing all subsequent maps to remain locked.
     */
    private repairBrokenChain;
    list(req: Request, res: Response, next: NextFunction): Promise<void>;
    monsters(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare const mapController: MapController;
//# sourceMappingURL=MapController.d.ts.map