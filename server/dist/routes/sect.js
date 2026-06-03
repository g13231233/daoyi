"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const middleware_1 = require("../middleware");
const SectController_1 = require("../controllers/SectController");
const router = (0, express_1.Router)();
router.use(middleware_1.authMiddleware);
// 宗门基础
router.get('/list', SectController_1.sectController.list.bind(SectController_1.sectController));
router.post('/create', SectController_1.sectController.create.bind(SectController_1.sectController));
router.post('/apply', SectController_1.sectController.apply.bind(SectController_1.sectController));
router.post('/approve', SectController_1.sectController.approve.bind(SectController_1.sectController));
router.post('/leave', SectController_1.sectController.leave.bind(SectController_1.sectController));
router.post('/kick', SectController_1.sectController.kick.bind(SectController_1.sectController));
router.post('/transfer', SectController_1.sectController.transfer.bind(SectController_1.sectController));
router.post('/dismiss', SectController_1.sectController.dismiss.bind(SectController_1.sectController));
router.get('/info', SectController_1.sectController.info.bind(SectController_1.sectController));
router.get('/my-sect', SectController_1.sectController.mySect.bind(SectController_1.sectController));
// 宗门管理
router.post('/upgrade', SectController_1.sectController.upgrade.bind(SectController_1.sectController));
router.post('/facility/upgrade', SectController_1.sectController.facilityUpgrade.bind(SectController_1.sectController));
router.post('/declaration', SectController_1.sectController.declaration.bind(SectController_1.sectController));
router.post('/appoint', SectController_1.sectController.appoint.bind(SectController_1.sectController));
router.post('/join-mode', SectController_1.sectController.joinMode.bind(SectController_1.sectController));
router.get('/pending-apps', SectController_1.sectController.pendingApps.bind(SectController_1.sectController));
// 捐献与任务
router.post('/donate', SectController_1.sectController.donate.bind(SectController_1.sectController));
router.get('/missions', SectController_1.sectController.missions.bind(SectController_1.sectController));
router.post('/mission/claim', SectController_1.sectController.claimMission.bind(SectController_1.sectController));
// 签到
router.post('/checkin', SectController_1.sectController.checkIn.bind(SectController_1.sectController));
router.get('/checkin/status', SectController_1.sectController.checkInStatus.bind(SectController_1.sectController));
// 日志
router.get('/logs', SectController_1.sectController.logs.bind(SectController_1.sectController));
// 弹劾
router.post('/impeach', SectController_1.sectController.impeach.bind(SectController_1.sectController));
router.post('/impeach/vote', SectController_1.sectController.voteImpeach.bind(SectController_1.sectController));
// 商店
router.get('/shop', SectController_1.sectController.shopList.bind(SectController_1.sectController));
router.post('/shop/buy', SectController_1.sectController.buyShopItem.bind(SectController_1.sectController));
// 排行榜
router.get('/leaderboard', SectController_1.sectController.leaderboard.bind(SectController_1.sectController));
// ═══ 宗门工坊 ═══
router.get('/workshop/info', SectController_1.sectController.workshopInfo.bind(SectController_1.sectController));
router.post('/workshop/set-price', SectController_1.sectController.workshopSetPrice.bind(SectController_1.sectController));
router.post('/workshop/upgrade', SectController_1.sectController.workshopUpgrade.bind(SectController_1.sectController));
router.post('/workshop/decompose', SectController_1.sectController.workshopDecompose.bind(SectController_1.sectController));
router.post('/workshop/synthesize', SectController_1.sectController.workshopSynthesize.bind(SectController_1.sectController));
router.post('/workshop/batch-synthesize', SectController_1.sectController.workshopBatchSynthesize.bind(SectController_1.sectController));
router.post('/workshop/enhance', SectController_1.sectController.workshopEnhance.bind(SectController_1.sectController));
router.get('/workshop/enchant-materials', SectController_1.sectController.workshopEnchantMaterials.bind(SectController_1.sectController));
router.post('/workshop/enchant', SectController_1.sectController.workshopEnchant.bind(SectController_1.sectController));
exports.default = router;
//# sourceMappingURL=sect.js.map