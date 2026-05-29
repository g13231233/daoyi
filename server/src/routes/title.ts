import { Router } from 'express';
import { authMiddleware } from '../middleware';
import { titleController } from '../controllers/TitleController';

const router = Router();

router.use(authMiddleware);

router.get('/list', titleController.list.bind(titleController));
router.get('/owned', titleController.owned.bind(titleController));
router.post('/activate', titleController.activate.bind(titleController));
router.post('/deactivate', titleController.deactivate.bind(titleController));

export default router;
