import { Router } from 'express';
import authRoutes from './auth';
import characterRoutes from './character';
import gameRoutes from './game';
import titleRoutes from './title';
import sectRoutes from './sect';

const router = Router();

router.use('/auth', authRoutes);
router.use('/character', characterRoutes);
router.use('/game', gameRoutes);
router.use('/title', titleRoutes);
router.use('/sect', sectRoutes);

export default router;
