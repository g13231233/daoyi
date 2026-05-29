"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const controllers_1 = require("../controllers");
const router = (0, express_1.Router)();
router.post('/register', controllers_1.authController.register.bind(controllers_1.authController));
router.post('/login', controllers_1.authController.login.bind(controllers_1.authController));
router.post('/forgot-password', controllers_1.authController.forgotPassword.bind(controllers_1.authController));
exports.default = router;
//# sourceMappingURL=auth.js.map