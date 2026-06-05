import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createServer } from 'http';
import { config } from './config';
import { errorHandler } from './middleware';
import routes from './routes';
import { initSocket } from './socket';

const app = express();
const httpServer = createServer(app);

// Capture server start timestamp as version identifier
const SERVER_VERSION = Date.now();

// Trust proxy (nginx reverse proxy)
app.set('trust proxy', true);

// Middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Version endpoint (no auth required)
app.get('/api/game/version', (req, res) => {
  res.json({ code: 0, data: { version: SERVER_VERSION } });
});

// Routes
app.use('/api', routes);

// Error handler (must be last)
app.use(errorHandler);

// Initialize Socket.IO
initSocket(httpServer);

export { app, httpServer };
