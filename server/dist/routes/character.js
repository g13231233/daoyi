"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const middleware_1 = require("../middleware");
const controllers_1 = require("../controllers");
const router = (0, express_1.Router)();
// Public endpoint (no auth required) - get basic character info by ID
router.get('/public/:characterId', controllers_1.characterController.publicInfo.bind(controllers_1.characterController));
router.use(middleware_1.authMiddleware);
router.post('/create', controllers_1.characterController.create.bind(controllers_1.characterController));
router.get('/info', controllers_1.characterController.info.bind(controllers_1.characterController));
router.post('/breakthrough', controllers_1.characterController.breakthrough.bind(controllers_1.characterController));
router.post('/toggle-cultivation', controllers_1.characterController.toggleCultivation.bind(controllers_1.characterController));
router.post('/cultivate/sync', controllers_1.characterController.syncCultivation.bind(controllers_1.characterController));
router.get('/online-exp', controllers_1.characterController.claimOfflineExp.bind(controllers_1.characterController));
router.get('/set-bonuses', controllers_1.characterController.setBonuses.bind(controllers_1.characterController));
router.post('/avatar', controllers_1.characterController.uploadAvatar.bind(controllers_1.characterController));
// Adventure routes
router.post('/adventure/start', controllers_1.adventureController.start.bind(controllers_1.adventureController));
router.post('/adventure/end', controllers_1.adventureController.end.bind(controllers_1.adventureController));
router.get('/adventure/status', controllers_1.adventureController.status.bind(controllers_1.adventureController));
exports.default = router;
//# sourceMappingURL=character.js.map