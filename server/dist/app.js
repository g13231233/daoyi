"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.httpServer = exports.app = void 0;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const http_1 = require("http");
const config_1 = require("./config");
const middleware_1 = require("./middleware");
const routes_1 = __importDefault(require("./routes"));
const socket_1 = require("./socket");
const app = (0, express_1.default)();
exports.app = app;
const httpServer = (0, http_1.createServer)(app);
exports.httpServer = httpServer;
// Capture server start timestamp as version identifier
const SERVER_VERSION = Date.now();
// Middleware
app.use((0, helmet_1.default)({ contentSecurityPolicy: false }));
app.use((0, cors_1.default)({ origin: config_1.config.corsOrigin, credentials: true }));
app.use(express_1.default.json({ limit: '1mb' }));
app.use(express_1.default.urlencoded({ extended: true }));
// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
});
// Version endpoint (no auth required)
app.get('/api/game/version', (req, res) => {
    res.json({ code: 0, data: { version: SERVER_VERSION } });
});
// Routes
app.use('/api', routes_1.default);
// Error handler (must be last)
app.use(middleware_1.errorHandler);
// Initialize Socket.IO
(0, socket_1.initSocket)(httpServer);
//# sourceMappingURL=app.js.map