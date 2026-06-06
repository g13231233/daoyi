import { Request, Response, NextFunction } from 'express';
import { verifyToken, JwtPayload } from '../utils/jwt';
import { User } from '../models';

// Extend Express Request to include user info
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      code: 1004,
      message: 'Token is required',
      data: null,
    });
    return;
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = verifyToken(token);

    // Verify tokenVersion for single-device login enforcement
    // tokenVersion may be undefined on old-format tokens, treat as version 0
    const user = await User.findById(decoded.userId).select('tokenVersion isBanned');
    if (!user) {
      res.status(401).json({ code: 1004, message: '用户不存在', data: null });
      return;
    }
    if (user.isBanned) {
      res.status(403).json({ code: 1006, message: '账号已被封禁', data: null });
      return;
    }
    const currentVersion = user.tokenVersion ?? 0;
    const tokenVersion = decoded.tokenVersion ?? 0;
    if (tokenVersion !== currentVersion) {
      res.status(401).json({ code: 1004, message: '账号已在其他设备登录，请重新登录', data: null });
      return;
    }

    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({
      code: 1004,
      message: 'Token is invalid or expired',
      data: null,
    });
  }
}
