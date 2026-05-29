import { Request, Response, NextFunction } from 'express';

export class AppError extends Error {
  constructor(
    public code: number,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function errorHandler(err: Error, req: Request, res: Response, next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(400).json({
      code: err.code,
      message: err.message,
      data: null,
    });
    return;
  }

  console.error('[Error]', err);

  res.status(500).json({
    code: 9999,
    message: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error',
    data: null,
  });
}
