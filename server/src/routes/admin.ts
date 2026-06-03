import { Router } from 'express';
import { authMiddleware, requireAdmin } from '../middleware';
import {
  gmController, redemptionCodeController, monthlyCardController,
} from '../controllers';

const router = Router();

router.use(authMiddleware);
router.use(requireAdmin);

// ════════════════════════════════════════
// 玩家管理
// ════════════════════════════════════════
router.get('/player/search', gmController.searchPlayer.bind(gmController));
router.get('/player/:characterId', gmController.getPlayerDetail.bind(gmController));
router.post('/player/ban', gmController.banPlayer.bind(gmController));
router.post('/player/unban', gmController.unbanPlayer.bind(gmController));
router.post('/player/reset-password', gmController.resetPassword.bind(gmController));

// ════════════════════════════════════════
// 物品发放
// ════════════════════════════════════════
router.get('/items', gmController.getDeliverableItems.bind(gmController));
router.post('/items/send', gmController.sendItems.bind(gmController));

// ════════════════════════════════════════
// 物品定价
// ════════════════════════════════════════
router.get('/prices', gmController.getAllPrices.bind(gmController));
router.post('/prices/set', gmController.setItemPrice.bind(gmController));

// ════════════════════════════════════════
// 订单与统计
// ════════════════════════════════════════
router.get('/orders', gmController.listOrders.bind(gmController));
router.get('/stats', gmController.getSalesStats.bind(gmController));

// ════════════════════════════════════════
// 兑换码管理（保留原有功能）
// ════════════════════════════════════════
router.post('/redeem/generate', redemptionCodeController.generate.bind(redemptionCodeController));
router.get('/redeem/list', redemptionCodeController.list.bind(redemptionCodeController));
router.get('/redeem/items', redemptionCodeController.getItems.bind(redemptionCodeController));

export default router;
