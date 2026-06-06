import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authMiddleware } from '../middleware';
import {
  mapController, equipmentController, bagController,
  skillController, mailController, arenaController,
  treasureController, shopController, teamController,
  enhanceController, leaderboardController, marketController, towerController,
  redemptionCodeController, heavenBossController, monthlyCardController, farmController,
  alchemyController, onlineController, achievementController,
  daoYiController,
  checkinController,
  questController,
  skillTreeController,
} from '../controllers';

const router = Router();

router.use(authMiddleware);

// 全局游戏接口速率限制：每 IP 每分钟 120 次
const gameLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  message: { code: 1005, message: '操作过于频繁，请稍后再试', data: null },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.headers['x-real-ip'] as string) || req.socket.remoteAddress || 'unknown',
});
router.use(gameLimiter);

// 敏感操作单独限速：使用物品/突破/签到/领取
const sensitiveLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { code: 1005, message: '操作过于频繁，请稍后再试', data: null },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.headers['x-real-ip'] as string) || req.socket.remoteAddress || 'unknown',
});

// Online players
router.get('/online', onlineController.list.bind(onlineController));

// Maps
router.get('/maps', mapController.list.bind(mapController));
router.get('/maps/:id/monsters', mapController.monsters.bind(mapController));

// Equipment
router.get('/equipment/list', equipmentController.list.bind(equipmentController));
router.post('/equipment/equip', equipmentController.equip.bind(equipmentController));
router.post('/equipment/unequip', equipmentController.unequip.bind(equipmentController));
router.post('/equipment/decompose', equipmentController.decompose.bind(equipmentController));
router.post('/equipment/decompose/all', equipmentController.decomposeAll.bind(equipmentController));
router.post('/equipment/enhance', enhanceController.enhance.bind(enhanceController));
router.post('/equipment/inherit', enhanceController.inherit.bind(enhanceController));
router.post('/equipment/toggle-lock', equipmentController.toggleLock.bind(equipmentController));

// Bag
router.get('/bag', bagController.getBag.bind(bagController));
router.post('/bag/expand', bagController.expand.bind(bagController));
router.post('/bag/use-item', sensitiveLimiter, bagController.useItem.bind(bagController));
router.get('/bag/buffs', bagController.getBuffs.bind(bagController));

// Skills
router.get('/skills', skillController.list.bind(skillController));
router.post('/skills/equip', skillController.equip.bind(skillController));
router.post('/skills/unequip', skillController.unequip.bind(skillController));
router.post('/skills/unequip-all', skillController.unequipAll.bind(skillController));

router.get('/skills/schemes', skillController.getSchemes.bind(skillController));
router.post('/skills/schemes/save', skillController.saveScheme.bind(skillController));
router.post('/skills/schemes/switch', skillController.switchScheme.bind(skillController));
router.post('/skills/toggle-lock', skillController.toggleLock.bind(skillController));

// Mail
router.get('/mails', mailController.list.bind(mailController));
router.post('/mails/claim/:id', mailController.claim.bind(mailController));
router.post('/mails/claim-all', mailController.claimAll.bind(mailController));
router.delete('/mails/:id', mailController.delete.bind(mailController));
router.post('/mails/delete-read', mailController.deleteRead.bind(mailController));
router.post('/mails/mark-read/:id', mailController.markRead.bind(mailController));
router.post('/mails/mark-all-read', mailController.markAllRead.bind(mailController));

// Arena
router.get('/arena/ranking', arenaController.ranking.bind(arenaController));
router.get('/arena/position/:id', arenaController.positionInfo.bind(arenaController));
router.post('/arena/occupy', arenaController.occupy.bind(arenaController));
router.post('/arena/defense-scheme', arenaController.setDefenseScheme.bind(arenaController));
router.post('/arena/start-battle', arenaController.startBattle.bind(arenaController));
router.post('/arena/tick', arenaController.tick.bind(arenaController));
router.post('/arena/finish-battle', arenaController.finishBattle.bind(arenaController));

// DaoYi Arena (道奕)
router.get('/daoyi/status', daoYiController.status.bind(daoYiController));
router.post('/daoyi/occupy', daoYiController.occupy.bind(daoYiController));
router.post('/daoyi/start-battle', daoYiController.startBattle.bind(daoYiController));
router.post('/daoyi/tick', daoYiController.tick.bind(daoYiController));
router.post('/daoyi/finish-battle', daoYiController.finishBattle.bind(daoYiController));
router.post('/daoyi/exchange', daoYiController.exchange.bind(daoYiController));

// Treasure
router.get('/treasure/current', treasureController.current.bind(treasureController));
router.get('/treasure/pool', treasureController.pool.bind(treasureController));
router.get('/treasure/records', treasureController.records.bind(treasureController));
router.post('/treasure/join', treasureController.join.bind(treasureController));

// Team
router.get('/team/current', teamController.current.bind(teamController));
router.get('/team/list', teamController.list.bind(teamController));
router.get('/team/:id', teamController.info.bind(teamController));
router.post('/team/create', teamController.create.bind(teamController));
router.post('/team/join', teamController.join.bind(teamController));
router.post('/team/leave', teamController.leave.bind(teamController));
router.post('/team/start-battle', teamController.startBattle.bind(teamController));

// Shop
router.get('/shop/status', shopController.status.bind(shopController));
router.post('/shop/draw/skill', shopController.drawSkill.bind(shopController));
router.post('/shop/draw/pill', shopController.drawPill.bind(shopController));

// Leaderboard
router.get('/leaderboard', leaderboardController.ranking.bind(leaderboardController));

// Market
router.get('/market/listings', marketController.listings.bind(marketController));
router.get('/market/my-listings', marketController.myListings.bind(marketController));
router.post('/market/list', sensitiveLimiter, marketController.listItem.bind(marketController));
router.post('/market/cancel', marketController.cancel.bind(marketController));
router.post('/market/buy', sensitiveLimiter, marketController.buy.bind(marketController));
router.get('/market/info', marketController.marketInfo.bind(marketController));
router.post('/market/expand-slot', marketController.expandSlot.bind(marketController));

// Redemption code — 独立限速防止暴力破解
const redeemLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: { code: 1005, message: '兑换码尝试过于频繁，请稍后再试', data: null },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.headers['x-real-ip'] as string) || req.socket.remoteAddress || 'unknown',
});
router.post('/redeem', redeemLimiter, redemptionCodeController.redeem.bind(redemptionCodeController));


// Heaven Boss (仙界首领)
router.get('/heaven-boss/current', heavenBossController.current.bind(heavenBossController));
router.get('/heaven-boss/ranking', heavenBossController.ranking.bind(heavenBossController));
router.get('/heaven-boss/battle-record', heavenBossController.battleRecord.bind(heavenBossController));
router.post('/heaven-boss/battle/start', heavenBossController.startBattle.bind(heavenBossController));
router.post('/heaven-boss/battle/tick', heavenBossController.tick.bind(heavenBossController));
router.post('/heaven-boss/battle/finish', heavenBossController.finishBattle.bind(heavenBossController));

// Monthly Card (月卡)
router.post('/monthly-card/purchase', monthlyCardController.purchase.bind(monthlyCardController));
router.get('/monthly-card/status', monthlyCardController.status.bind(monthlyCardController));

// Tower (通天塔)
router.get('/tower/progress', towerController.progress.bind(towerController));
router.get('/tower/floor/:floor', towerController.floorInfo.bind(towerController));
router.post('/tower/start', towerController.start.bind(towerController));
router.post('/tower/tick', towerController.tick.bind(towerController));
router.post('/tower/skill', towerController.useSkill.bind(towerController));
router.post('/tower/finish', towerController.finish.bind(towerController));

// Farm (灵田)
router.get('/farm/info', farmController.info.bind(farmController));
router.post('/farm/plant', farmController.plant.bind(farmController));
router.post('/farm/harvest', farmController.harvest.bind(farmController));
router.post('/farm/expand', farmController.expand.bind(farmController));
router.post('/farm/irrigate', farmController.irrigate.bind(farmController));
router.get('/farm/herbs', farmController.herbs.bind(farmController));

// Alchemy (炼丹)
router.get('/alchemy/info', alchemyController.info.bind(alchemyController));
router.post('/alchemy/start', alchemyController.start.bind(alchemyController));
router.post('/alchemy/start-single', alchemyController.startSingle.bind(alchemyController));
router.post('/alchemy/collect', alchemyController.collect.bind(alchemyController));
router.post('/alchemy/buy-furnace', alchemyController.buyFurnace.bind(alchemyController));
router.post('/alchemy/release-fire', alchemyController.releaseFire.bind(alchemyController));
router.get('/alchemy/recipes', alchemyController.recipes.bind(alchemyController));

// Daily Checkin (每日签到)
router.get('/daily-checkin/status', checkinController.getStatus.bind(checkinController));
router.post('/daily-checkin/sign', checkinController.sign.bind(checkinController));
router.post('/daily-checkin/makeup', checkinController.makeup.bind(checkinController));

// Achievement (成就)
router.get('/achievements', achievementController.list.bind(achievementController));
router.post('/achievements/claim', achievementController.claim.bind(achievementController));

// Quest (任务)
router.get('/quests', questController.list.bind(questController));
router.post('/quests/claim', questController.claim.bind(questController));
// 任务进度由服务端各业务系统自动追踪（战斗/炼丹/修炼等），
// 不开放客户端手动上报接口，防止伪造进度。
// 见 QuestService.reportProgress() 被各 Service 内部调用。

// Skill Tree (技能树)
router.get('/skill-tree', skillTreeController.getInfo.bind(skillTreeController));
router.post('/skill-tree/allocate', skillTreeController.allocate.bind(skillTreeController));
router.post('/skill-tree/reset', skillTreeController.reset.bind(skillTreeController));

export default router;
