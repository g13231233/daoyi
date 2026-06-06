import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authController } from '../controllers';

const router = Router();

// Rate limiting: prevent brute-force on auth endpoints
const authLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10,              // max 10 requests per IP per minute
  message: { code: 1005, message: '操作过于频繁，请稍后再试', data: null },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.headers['x-real-ip'] as string) || req.socket.remoteAddress || 'unknown',
});

router.use(authLimiter);

router.post('/register', authController.register.bind(authController));
router.post('/login', authController.login.bind(authController));
router.post('/forgot-password', authController.forgotPassword.bind(authController));

export default router;
