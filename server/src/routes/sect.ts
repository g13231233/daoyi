import { Router } from 'express';
import { authMiddleware } from '../middleware';
import { sectController } from '../controllers/SectController';

const router = Router();
router.use(authMiddleware);

// 宗门基础
router.get('/list', sectController.list.bind(sectController));
router.post('/create', sectController.create.bind(sectController));
router.post('/apply', sectController.apply.bind(sectController));
router.post('/approve', sectController.approve.bind(sectController));
router.post('/leave', sectController.leave.bind(sectController));
router.post('/kick', sectController.kick.bind(sectController));
router.post('/transfer', sectController.transfer.bind(sectController));
router.post('/dismiss', sectController.dismiss.bind(sectController));
router.get('/info', sectController.info.bind(sectController));
router.get('/my-sect', sectController.mySect.bind(sectController));

// 宗门管理
router.post('/upgrade', sectController.upgrade.bind(sectController));
router.post('/facility/upgrade', sectController.facilityUpgrade.bind(sectController));
router.post('/declaration', sectController.declaration.bind(sectController));
router.post('/appoint', sectController.appoint.bind(sectController));
router.post('/join-mode', sectController.joinMode.bind(sectController));
router.get('/pending-apps', sectController.pendingApps.bind(sectController));

// 捐献与任务
router.post('/donate', sectController.donate.bind(sectController));
router.get('/missions', sectController.missions.bind(sectController));
router.post('/mission/claim', sectController.claimMission.bind(sectController));

// 签到
router.post('/checkin', sectController.checkIn.bind(sectController));
router.get('/checkin/status', sectController.checkInStatus.bind(sectController));

// 日志
router.get('/logs', sectController.logs.bind(sectController));

// 弹劾
router.post('/impeach', sectController.impeach.bind(sectController));
router.post('/impeach/vote', sectController.voteImpeach.bind(sectController));

// 商店
router.get('/shop', sectController.shopList.bind(sectController));
router.post('/shop/buy', sectController.buyShopItem.bind(sectController));

// 排行榜
router.get('/leaderboard', sectController.leaderboard.bind(sectController));

// ═══ 宗门工坊 ═══
router.get('/workshop/info', sectController.workshopInfo.bind(sectController));
router.post('/workshop/set-price', sectController.workshopSetPrice.bind(sectController));
router.post('/workshop/upgrade', sectController.workshopUpgrade.bind(sectController));
router.post('/workshop/decompose', sectController.workshopDecompose.bind(sectController));
router.post('/workshop/synthesize', sectController.workshopSynthesize.bind(sectController));
router.post('/workshop/batch-synthesize', sectController.workshopBatchSynthesize.bind(sectController));
router.post('/workshop/enhance', sectController.workshopEnhance.bind(sectController));
router.get('/workshop/enchant-materials', sectController.workshopEnchantMaterials.bind(sectController));
router.post('/workshop/enchant', sectController.workshopEnchant.bind(sectController));

export default router;
