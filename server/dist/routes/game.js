"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const middleware_1 = require("../middleware");
const controllers_1 = require("../controllers");
const router = (0, express_1.Router)();
router.use(middleware_1.authMiddleware);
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
// Bag
router.get('/bag', controllers_1.bagController.getBag.bind(controllers_1.bagController));
router.post('/bag/expand', controllers_1.bagController.expand.bind(controllers_1.bagController));
router.post('/bag/use-item', controllers_1.bagController.useItem.bind(controllers_1.bagController));
router.get('/bag/buffs', controllers_1.bagController.getBuffs.bind(controllers_1.bagController));
router.post('/bag/decompose-pill', controllers_1.bagController.decomposePill.bind(controllers_1.bagController));
// Skills
router.get('/skills', controllers_1.skillController.list.bind(controllers_1.skillController));
router.post('/skills/equip', controllers_1.skillController.equip.bind(controllers_1.skillController));
router.post('/skills/unequip', controllers_1.skillController.unequip.bind(controllers_1.skillController));
router.post('/skills/unequip-all', controllers_1.skillController.unequipAll.bind(controllers_1.skillController));
router.post('/skills/decompose', controllers_1.skillController.decompose.bind(controllers_1.skillController));
router.get('/skills/schemes', controllers_1.skillController.getSchemes.bind(controllers_1.skillController));
router.post('/skills/schemes/save', controllers_1.skillController.saveScheme.bind(controllers_1.skillController));
router.post('/skills/schemes/switch', controllers_1.skillController.switchScheme.bind(controllers_1.skillController));
// Mail
router.get('/mails', controllers_1.mailController.list.bind(controllers_1.mailController));
router.post('/mails/claim/:id', controllers_1.mailController.claim.bind(controllers_1.mailController));
router.post('/mails/claim-all', controllers_1.mailController.claimAll.bind(controllers_1.mailController));
router.delete('/mails/:id', controllers_1.mailController.delete.bind(controllers_1.mailController));
router.post('/mails/delete-read', controllers_1.mailController.deleteRead.bind(controllers_1.mailController));
router.post('/mails/mark-read/:id', controllers_1.mailController.markRead.bind(controllers_1.mailController));
// Arena
router.get('/arena/ranking', controllers_1.arenaController.ranking.bind(controllers_1.arenaController));
router.get('/arena/position/:id', controllers_1.arenaController.positionInfo.bind(controllers_1.arenaController));
router.post('/arena/occupy', controllers_1.arenaController.occupy.bind(controllers_1.arenaController));
router.post('/arena/defense-scheme', controllers_1.arenaController.setDefenseScheme.bind(controllers_1.arenaController));
router.post('/arena/start-battle', controllers_1.arenaController.startBattle.bind(controllers_1.arenaController));
router.post('/arena/tick', controllers_1.arenaController.tick.bind(controllers_1.arenaController));
router.post('/arena/finish-battle', controllers_1.arenaController.finishBattle.bind(controllers_1.arenaController));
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
// Redemption code
router.post('/redeem', controllers_1.redemptionCodeController.redeem.bind(controllers_1.redemptionCodeController));
// Admin: redemption code management
router.post('/admin/redeem/generate', middleware_1.requireAdmin, controllers_1.redemptionCodeController.generate.bind(controllers_1.redemptionCodeController));
router.get('/admin/redeem/list', middleware_1.requireAdmin, controllers_1.redemptionCodeController.list.bind(controllers_1.redemptionCodeController));
router.get('/admin/redeem/items', middleware_1.requireAdmin, controllers_1.redemptionCodeController.getItems.bind(controllers_1.redemptionCodeController));
// World BOSS (世界BOSS)
router.get('/world-boss/status', controllers_1.worldBossController.status.bind(controllers_1.worldBossController));
router.get('/world-boss/player-info', controllers_1.worldBossController.playerInfo.bind(controllers_1.worldBossController));
router.post('/world-boss/enter', controllers_1.worldBossController.enter.bind(controllers_1.worldBossController));
router.post('/world-boss/start-hunt', controllers_1.worldBossController.startHunt.bind(controllers_1.worldBossController));
router.post('/world-boss/hunt-tick', controllers_1.worldBossController.huntTick.bind(controllers_1.worldBossController));
router.post('/world-boss/revive', controllers_1.worldBossController.revive.bind(controllers_1.worldBossController));
router.post('/world-boss/leave', controllers_1.worldBossController.leave.bind(controllers_1.worldBossController));
// Tower (通天塔)
router.get('/tower/progress', controllers_1.towerController.progress.bind(controllers_1.towerController));
router.get('/tower/floor/:floor', controllers_1.towerController.floorInfo.bind(controllers_1.towerController));
router.post('/tower/start', controllers_1.towerController.start.bind(controllers_1.towerController));
router.post('/tower/tick', controllers_1.towerController.tick.bind(controllers_1.towerController));
router.post('/tower/skill', controllers_1.towerController.useSkill.bind(controllers_1.towerController));
router.post('/tower/finish', controllers_1.towerController.finish.bind(controllers_1.towerController));
exports.default = router;
//# sourceMappingURL=game.js.map