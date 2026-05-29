import { Router } from 'express';
import { authMiddleware, requireAdmin } from '../middleware';
import {
  mapController, equipmentController, bagController,
  skillController, mailController, arenaController,
  treasureController, shopController, battleController, teamController,
  enhanceController, leaderboardController, marketController, towerController,
  redemptionCodeController, worldBossController, heavenBossController,
} from '../controllers';

const router = Router();

router.use(authMiddleware);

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

// Bag
router.get('/bag', bagController.getBag.bind(bagController));
router.post('/bag/expand', bagController.expand.bind(bagController));
router.post('/bag/use-item', bagController.useItem.bind(bagController));
router.get('/bag/buffs', bagController.getBuffs.bind(bagController));
router.post('/bag/decompose-pill', bagController.decomposePill.bind(bagController));

// Skills
router.get('/skills', skillController.list.bind(skillController));
router.post('/skills/equip', skillController.equip.bind(skillController));
router.post('/skills/unequip', skillController.unequip.bind(skillController));
router.post('/skills/unequip-all', skillController.unequipAll.bind(skillController));
router.post('/skills/decompose', skillController.decompose.bind(skillController));
router.get('/skills/schemes', skillController.getSchemes.bind(skillController));
router.post('/skills/schemes/save', skillController.saveScheme.bind(skillController));
router.post('/skills/schemes/switch', skillController.switchScheme.bind(skillController));

// Mail
router.get('/mails', mailController.list.bind(mailController));
router.post('/mails/claim/:id', mailController.claim.bind(mailController));
router.post('/mails/claim-all', mailController.claimAll.bind(mailController));
router.delete('/mails/:id', mailController.delete.bind(mailController));
router.post('/mails/delete-read', mailController.deleteRead.bind(mailController));
router.post('/mails/mark-read/:id', mailController.markRead.bind(mailController));

// Arena
router.get('/arena/ranking', arenaController.ranking.bind(arenaController));
router.get('/arena/position/:id', arenaController.positionInfo.bind(arenaController));
router.post('/arena/occupy', arenaController.occupy.bind(arenaController));
router.post('/arena/defense-scheme', arenaController.setDefenseScheme.bind(arenaController));
router.post('/arena/start-battle', arenaController.startBattle.bind(arenaController));
router.post('/arena/tick', arenaController.tick.bind(arenaController));
router.post('/arena/finish-battle', arenaController.finishBattle.bind(arenaController));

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

// Battle
router.post('/battle/start', battleController.start.bind(battleController));
router.post('/battle/tick', battleController.tick.bind(battleController));
router.post('/battle/skill', battleController.useSkill.bind(battleController));
router.post('/battle/finish', battleController.finish.bind(battleController));

// Shop
router.get('/shop/status', shopController.status.bind(shopController));
router.post('/shop/draw/skill', shopController.drawSkill.bind(shopController));
router.post('/shop/draw/pill', shopController.drawPill.bind(shopController));

// Leaderboard
router.get('/leaderboard', leaderboardController.ranking.bind(leaderboardController));

// Market
router.get('/market/listings', marketController.listings.bind(marketController));
router.get('/market/my-listings', marketController.myListings.bind(marketController));
router.post('/market/list', marketController.listItem.bind(marketController));
router.post('/market/cancel', marketController.cancel.bind(marketController));
router.post('/market/buy', marketController.buy.bind(marketController));

// Redemption code
router.post('/redeem', redemptionCodeController.redeem.bind(redemptionCodeController));

// Admin: redemption code management
router.post('/admin/redeem/generate', requireAdmin, redemptionCodeController.generate.bind(redemptionCodeController));
router.get('/admin/redeem/list', requireAdmin, redemptionCodeController.list.bind(redemptionCodeController));
router.get('/admin/redeem/items', requireAdmin, redemptionCodeController.getItems.bind(redemptionCodeController));

// Admin: World BOSS force start
router.post('/admin/world-boss/force-start', requireAdmin, worldBossController.adminForceStart.bind(worldBossController));

// World BOSS (世界BOSS)
router.get('/world-boss/status', worldBossController.status.bind(worldBossController));
router.get('/world-boss/player-info', worldBossController.playerInfo.bind(worldBossController));
router.post('/world-boss/enter', worldBossController.enter.bind(worldBossController));
router.post('/world-boss/start-hunt', worldBossController.startHunt.bind(worldBossController));
router.post('/world-boss/hunt-tick', worldBossController.huntTick.bind(worldBossController));
router.post('/world-boss/revive', worldBossController.revive.bind(worldBossController));
router.post('/world-boss/leave', worldBossController.leave.bind(worldBossController));

// Heaven Boss (仙界首领)
router.get('/heaven-boss/current', heavenBossController.current.bind(heavenBossController));
router.get('/heaven-boss/ranking', heavenBossController.ranking.bind(heavenBossController));
router.get('/heaven-boss/battle-record', heavenBossController.battleRecord.bind(heavenBossController));
router.post('/heaven-boss/battle/start', heavenBossController.startBattle.bind(heavenBossController));
router.post('/heaven-boss/battle/tick', heavenBossController.tick.bind(heavenBossController));
router.post('/heaven-boss/battle/finish', heavenBossController.finishBattle.bind(heavenBossController));

// Tower (通天塔)
router.get('/tower/progress', towerController.progress.bind(towerController));
router.get('/tower/floor/:floor', towerController.floorInfo.bind(towerController));
router.post('/tower/start', towerController.start.bind(towerController));
router.post('/tower/tick', towerController.tick.bind(towerController));
router.post('/tower/skill', towerController.useSkill.bind(towerController));
router.post('/tower/finish', towerController.finish.bind(towerController));

export default router;
