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
// 妖兽
router.get('/beast', SectController_1.sectController.beast.bind(SectController_1.sectController));
router.post('/beast/challenge', SectController_1.sectController.challengeBeast.bind(SectController_1.sectController));
router.get('/beast/rankings', SectController_1.sectController.beastRankings.bind(SectController_1.sectController));
// 宗门战
router.post('/war/signup', SectController_1.sectController.warSignup.bind(SectController_1.sectController));
router.get('/war/status', SectController_1.sectController.warStatus.bind(SectController_1.sectController));
// 藏经阁
router.post('/exchange-skill', SectController_1.sectController.exchangeSkill.bind(SectController_1.sectController));
router.post('/meditate', SectController_1.sectController.meditate.bind(SectController_1.sectController));
router.post('/sutra-draw', SectController_1.sectController.sutraDraw.bind(SectController_1.sectController));
// 排行榜
router.get('/leaderboard', SectController_1.sectController.leaderboard.bind(SectController_1.sectController));
exports.default = router;
//# sourceMappingURL=sect.js.map