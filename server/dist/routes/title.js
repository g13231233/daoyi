"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const middleware_1 = require("../middleware");
const TitleController_1 = require("../controllers/TitleController");
const router = (0, express_1.Router)();
router.use(middleware_1.authMiddleware);
router.get('/list', TitleController_1.titleController.list.bind(TitleController_1.titleController));
router.get('/owned', TitleController_1.titleController.owned.bind(TitleController_1.titleController));
router.post('/activate', TitleController_1.titleController.activate.bind(TitleController_1.titleController));
router.post('/deactivate', TitleController_1.titleController.deactivate.bind(TitleController_1.titleController));
exports.default = router;
//# sourceMappingURL=title.js.map