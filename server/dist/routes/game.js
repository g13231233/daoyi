"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const middleware_1 = require("../middleware");
const controllers_1 = require("../controllers");
const router = (0, express_1.Router)();
router.use(middleware_1.authMiddleware);
// Online players
router.get('/online', controllers_1.onlineController.list.bind(controllers_1.onlineController));
// Maps
router.get('/maps', controllers_1.mapController.list.bind(controllers_1.mapController));
router.get('/maps/:id/monsters', controllers_1.mapController.monsters.bind(controllers_1.mapController));
// Equipment
router.get('/equipment/list', controllers_1.equipmentController.list.bind(controllers_1.equipmentController));
router.post('/equipment/equip', controllers_1.equipmentController.equip.bind(controllers_1.equipmentController));
router.post('/equipment/unequip', controllers_1.equipmentController.unequip.bind(controllers_1.equipmentController));
router.post('/equipment/decompose', controllers_1.equipmentController.decompose.bind(controllers_1.equipmentController));
router.post('/equipment/decompose/all', controllers_1.equipmentController.decomposeAll.bind(controllers_1.equipmentController));
router.post('/equipment/enhance', controllers_1.enhanceController.enhance.bind(controllers_1.enhanceController));
router.post('/equipment/inherit', controllers_1.enhanceController.inherit.bind(controllers_1.enhanceController));
router.post('/equipment/toggle-lock', controllers_1.equipmentController.toggleLock.bind(controllers_1.equipmentController));
// Bag
router.get('/bag', controllers_1.bagController.getBag.bind(controllers_1.bagController));
router.post('/bag/expand', controllers_1.bagController.expand.bind(controllers_1.bagController));
router.post('/bag/use-item', controllers_1.bagController.useItem.bind(controllers_1.bagController));
router.get('/bag/buffs', controllers_1.bagController.getBuffs.bind(controllers_1.bagController));
// Skills
router.get('/skills', controllers_1.skillController.list.bind(controllers_1.skillController));
router.post('/skills/equip', controllers_1.skillController.equip.bind(controllers_1.skillController));
router.post('/skills/unequip', controllers_1.skillController.unequip.bind(controllers_1.skillController));
router.post('/skills/unequip-all', controllers_1.skillController.unequipAll.bind(controllers_1.skillController));
router.get('/skills/schemes', controllers_1.skillController.getSchemes.bind(controllers_1.skillController));
router.post('/skills/schemes/save', controllers_1.skillController.saveScheme.bind(controllers_1.skillController));
router.post('/skills/schemes/switch', controllers_1.skillController.switchScheme.bind(controllers_1.skillController));
router.post('/skills/toggle-lock', controllers_1.skillController.toggleLock.bind(controllers_1.skillController));
// Mail
router.get('/mails', controllers_1.mailController.list.bind(controllers_1.mailController));
router.post('/mails/claim/:id', controllers_1.mailController.claim.bind(controllers_1.mailController));
router.post('/mails/claim-all', controllers_1.mailController.claimAll.bind(controllers_1.mailController));
router.delete('/mails/:id', controllers_1.mailController.delete.bind(controllers_1.mailController));
router.post('/mails/delete-read', controllers_1.mailController.deleteRead.bind(controllers_1.mailController));
router.post('/mails/mark-read/:id', controllers_1.mailController.markRead.bind(controllers_1.mailController));
router.post('/mails/mark-all-read', controllers_1.mailController.markAllRead.bind(controllers_1.mailController));
// Arena
router.get('/arena/ranking', controllers_1.arenaController.ranking.bind(controllers_1.arenaController));
router.get('/arena/position/:id', controllers_1.arenaController.positionInfo.bind(controllers_1.arenaController));
router.post('/arena/occupy', controllers_1.arenaController.occupy.bind(controllers_1.arenaController));
router.post('/arena/defense-scheme', controllers_1.arenaController.setDefenseScheme.bind(controllers_1.arenaController));
router.post('/arena/start-battle', controllers_1.arenaController.startBattle.bind(controllers_1.arenaController));
router.post('/arena/tick', controllers_1.arenaController.tick.bind(controllers_1.arenaController));
router.post('/arena/finish-battle', controllers_1.arenaController.finishBattle.bind(controllers_1.arenaController));
// DaoYi Arena (道奕)
router.get('/daoyi/status', controllers_1.daoYiController.status.bind(controllers_1.daoYiController));
router.post('/daoyi/occupy', controllers_1.daoYiController.occupy.bind(controllers_1.daoYiController));
router.post('/daoyi/start-battle', controllers_1.daoYiController.startBattle.bind(controllers_1.daoYiController));
router.post('/daoyi/tick', controllers_1.daoYiController.tick.bind(controllers_1.daoYiController));
router.post('/daoyi/finish-battle', controllers_1.daoYiController.finishBattle.bind(controllers_1.daoYiController));
router.post('/daoyi/exchange', controllers_1.daoYiController.exchange.bind(controllers_1.daoYiController));
// Treasure
router.get('/treasure/current', controllers_1.treasureController.current.bind(controllers_1.treasureController));
router.get('/treasure/pool', controllers_1.treasureController.pool.bind(controllers_1.treasureController));
router.get('/treasure/records', controllers_1.treasureController.records.bind(controllers_1.treasureController));
router.post('/treasure/join', controllers_1.treasureController.join.bind(controllers_1.treasureController));
// Team
router.get('/team/current', controllers_1.teamController.current.bind(controllers_1.teamController));
router.get('/team/list', controllers_1.teamController.list.bind(controllers_1.teamController));
router.get('/team/:id', controllers_1.teamController.info.bind(controllers_1.teamController));
router.post('/team/create', controllers_1.teamController.create.bind(controllers_1.teamController));
router.post('/team/join', controllers_1.teamController.join.bind(controllers_1.teamController));
router.post('/team/leave', controllers_1.teamController.leave.bind(controllers_1.teamController));
router.post('/team/start-battle', controllers_1.teamController.startBattle.bind(controllers_1.teamController));
// Battle
router.post('/battle/start', controllers_1.battleController.start.bind(controllers_1.battleController));
router.post('/battle/tick', controllers_1.battleController.tick.bind(controllers_1.battleController));
router.post('/battle/skill', controllers_1.battleController.useSkill.bind(controllers_1.battleController));
router.post('/battle/finish', controllers_1.battleController.finish.bind(controllers_1.battleController));
// Shop
router.get('/shop/status', controllers_1.shopController.status.bind(controllers_1.shopController));
router.post('/shop/draw/skill', controllers_1.shopController.drawSkill.bind(controllers_1.shopController));
router.post('/shop/draw/pill', controllers_1.shopController.drawPill.bind(controllers_1.shopController));
// Leaderboard
router.get('/leaderboard', controllers_1.leaderboardController.ranking.bind(controllers_1.leaderboardController));
// Market
router.get('/market/listings', controllers_1.marketController.listings.bind(controllers_1.marketController));
router.get('/market/my-listings', controllers_1.marketController.myListings.bind(controllers_1.marketController));
router.post('/market/list', controllers_1.marketController.listItem.bind(controllers_1.marketController));
router.post('/market/cancel', controllers_1.marketController.cancel.bind(controllers_1.marketController));
router.post('/market/buy', controllers_1.marketController.buy.bind(controllers_1.marketController));
router.get('/market/info', controllers_1.marketController.marketInfo.bind(controllers_1.marketController));
router.post('/market/expand-slot', controllers_1.marketController.expandSlot.bind(controllers_1.marketController));
// Redemption code
router.post('/redeem', controllers_1.redemptionCodeController.redeem.bind(controllers_1.redemptionCodeController));
// Heaven Boss (仙界首领)
router.get('/heaven-boss/current', controllers_1.heavenBossController.current.bind(controllers_1.heavenBossController));
router.get('/heaven-boss/ranking', controllers_1.heavenBossController.ranking.bind(controllers_1.heavenBossController));
router.get('/heaven-boss/battle-record', controllers_1.heavenBossController.battleRecord.bind(controllers_1.heavenBossController));
router.post('/heaven-boss/battle/start', controllers_1.heavenBossController.startBattle.bind(controllers_1.heavenBossController));
router.post('/heaven-boss/battle/tick', controllers_1.heavenBossController.tick.bind(controllers_1.heavenBossController));
router.post('/heaven-boss/battle/finish', controllers_1.heavenBossController.finishBattle.bind(controllers_1.heavenBossController));
// Monthly Card (月卡)
router.post('/monthly-card/purchase', controllers_1.monthlyCardController.purchase.bind(controllers_1.monthlyCardController));
router.get('/monthly-card/status', controllers_1.monthlyCardController.status.bind(controllers_1.monthlyCardController));
// Tower (通天塔)
router.get('/tower/progress', controllers_1.towerController.progress.bind(controllers_1.towerController));
router.get('/tower/floor/:floor', controllers_1.towerController.floorInfo.bind(controllers_1.towerController));
router.post('/tower/start', controllers_1.towerController.start.bind(controllers_1.towerController));
router.post('/tower/tick', controllers_1.towerController.tick.bind(controllers_1.towerController));
router.post('/tower/skill', controllers_1.towerController.useSkill.bind(controllers_1.towerController));
router.post('/tower/finish', controllers_1.towerController.finish.bind(controllers_1.towerController));
// Farm (灵田)
router.get('/farm/info', controllers_1.farmController.info.bind(controllers_1.farmController));
router.post('/farm/plant', controllers_1.farmController.plant.bind(controllers_1.farmController));
router.post('/farm/harvest', controllers_1.farmController.harvest.bind(controllers_1.farmController));
router.post('/farm/expand', controllers_1.farmController.expand.bind(controllers_1.farmController));
router.post('/farm/irrigate', controllers_1.farmController.irrigate.bind(controllers_1.farmController));
router.get('/farm/herbs', controllers_1.farmController.herbs.bind(controllers_1.farmController));
// Alchemy (炼丹)
router.get('/alchemy/info', controllers_1.alchemyController.info.bind(controllers_1.alchemyController));
router.post('/alchemy/start', controllers_1.alchemyController.start.bind(controllers_1.alchemyController));
router.post('/alchemy/start-single', controllers_1.alchemyController.startSingle.bind(controllers_1.alchemyController));
router.post('/alchemy/collect', controllers_1.alchemyController.collect.bind(controllers_1.alchemyController));
router.post('/alchemy/buy-furnace', controllers_1.alchemyController.buyFurnace.bind(controllers_1.alchemyController));
router.post('/alchemy/release-fire', controllers_1.alchemyController.releaseFire.bind(controllers_1.alchemyController));
router.get('/alchemy/recipes', controllers_1.alchemyController.recipes.bind(controllers_1.alchemyController));
// Daily Checkin (每日签到)
router.get('/daily-checkin/status', controllers_1.checkinController.getStatus.bind(controllers_1.checkinController));
router.post('/daily-checkin/sign', controllers_1.checkinController.sign.bind(controllers_1.checkinController));
router.post('/daily-checkin/makeup', controllers_1.checkinController.makeup.bind(controllers_1.checkinController));
// Achievement (成就)
router.get('/achievements', controllers_1.achievementController.list.bind(controllers_1.achievementController));
router.post('/achievements/claim', controllers_1.achievementController.claim.bind(controllers_1.achievementController));
// Quest (任务)
router.get('/quests', controllers_1.questController.list.bind(controllers_1.questController));
router.post('/quests/claim', controllers_1.questController.claim.bind(controllers_1.questController));
router.post('/quests/report-progress', controllers_1.questController.reportProgress.bind(controllers_1.questController));
// Skill Tree (技能树)
router.get('/skill-tree', controllers_1.skillTreeController.getInfo.bind(controllers_1.skillTreeController));
router.post('/skill-tree/allocate', controllers_1.skillTreeController.allocate.bind(controllers_1.skillTreeController));
router.post('/skill-tree/reset', controllers_1.skillTreeController.reset.bind(controllers_1.skillTreeController));
exports.default = router;
//# sourceMappingURL=game.js.map