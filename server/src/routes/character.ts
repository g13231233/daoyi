import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authMiddleware } from '../middleware';
import { characterController } from '../controllers';

const router = Router();

// 全局限速
const charLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: { code: 1005, message: '操作过于频繁，请稍后再试', data: null },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.headers['x-real-ip'] as string) || req.socket.remoteAddress || 'unknown',
});
router.use(charLimiter);

// 敏感操作限速：突破
const breakthroughLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { code: 1005, message: '操作过于频繁，请稍后再试', data: null },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.headers['x-real-ip'] as string) || req.socket.remoteAddress || 'unknown',
});

// Public endpoint (no auth required) - get basic character info by ID
router.get('/public/:characterId', characterController.publicInfo.bind(characterController));

router.use(authMiddleware);

router.post('/create', characterController.create.bind(characterController));
router.get('/info', characterController.info.bind(characterController));
router.post('/breakthrough', breakthroughLimiter, characterController.breakthrough.bind(characterController));
router.post('/toggle-cultivation', characterController.toggleCultivation.bind(characterController));
router.post('/cultivate/sync', characterController.syncCultivation.bind(characterController));
router.get('/online-exp', characterController.claimOfflineExp.bind(characterController));
router.get('/set-bonuses', characterController.setBonuses.bind(characterController));
router.post('/avatar', characterController.uploadAvatar.bind(characterController));

export default router;
