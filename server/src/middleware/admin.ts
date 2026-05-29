import { Request, Response, NextFunction } from 'express';

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (req.user?.role !== 'admin') {
    res.status(403).json({
      code: 1007,
      message: '权限不足，需要管理员权限',
      data: null,
    });
    return;
  }
  next();
}
