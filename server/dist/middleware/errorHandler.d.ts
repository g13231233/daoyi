import { Request, Response, NextFunction } from 'express';
export declare class AppError extends Error {
    code: number;
    constructor(code: number, message: string);
}
export declare function errorHandler(err: Error, req: Request, res: Response, next: NextFunction): void;
//# sourceMappingURL=errorHandler.d.ts.map