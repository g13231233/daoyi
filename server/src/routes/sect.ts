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

// 妖兽
router.get('/beast', sectController.beast.bind(sectController));
router.post('/beast/challenge', sectController.challengeBeast.bind(sectController));
router.get('/beast/rankings', sectController.beastRankings.bind(sectController));

// 宗门战
router.post('/war/signup', sectController.warSignup.bind(sectController));
router.get('/war/status', sectController.warStatus.bind(sectController));

// 藏经阁
router.post('/exchange-skill', sectController.exchangeSkill.bind(sectController));
router.post('/meditate', sectController.meditate.bind(sectController));
router.post('/sutra-draw', sectController.sutraDraw.bind(sectController));

// 排行榜
router.get('/leaderboard', sectController.leaderboard.bind(sectController));

export default router;
