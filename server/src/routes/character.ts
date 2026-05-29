import { Router } from 'express';
import { authMiddleware } from '../middleware';
import { characterController, adventureController } from '../controllers';

const router = Router();

// Public endpoint (no auth required) - get basic character info by ID
router.get('/public/:characterId', characterController.publicInfo.bind(characterController));

router.use(authMiddleware);

router.post('/create', characterController.create.bind(characterController));
router.get('/info', characterController.info.bind(characterController));
router.post('/breakthrough', characterController.breakthrough.bind(characterController));
router.post('/toggle-cultivation', characterController.toggleCultivation.bind(characterController));
router.post('/cultivate/sync', characterController.syncCultivation.bind(characterController));
router.get('/online-exp', characterController.claimOfflineExp.bind(characterController));
router.get('/set-bonuses', characterController.setBonuses.bind(characterController));
router.post('/avatar', characterController.uploadAvatar.bind(characterController));

// Adventure routes
router.post('/adventure/start', adventureController.start.bind(adventureController));
router.post('/adventure/end', adventureController.end.bind(adventureController));
router.get('/adventure/status', adventureController.status.bind(adventureController));

export default router;
