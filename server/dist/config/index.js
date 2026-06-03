"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
exports.config = {
    port: parseInt(process.env.PORT || '3000', 10),
    nodeEnv: process.env.NODE_ENV || 'development',
    mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/daoyi-game',
    redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
    jwtSecret: process.env.JWT_SECRET || 'default-secret',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    isDev: (process.env.NODE_ENV || 'development') === 'development',
    cdnBaseUrl: process.env.CDN_BASE_URL || '',
    // Game config
    game: {
        maxStamina: 200,
        staminaCost: 5,
        staminaPillLimit: 10,
        staminaPillRecovery: 10,
        bagInitialCapacity: 100,
        bagMaxCapacity: 200,
        maxTeamSize: 4,
        caveBaseExp: 20,
        caveOnlineRate: 1.0,
        caveOfflineRate: 0.9,
        hpRecoverPerSecond: 0.01,
        dailyResetHour: 6,
        treasureRefreshMinutes: 5,
        treasureDailyLimit: 10,
        treasureCostStamina: 1,
        arenaDailyLimit: 10,
        arenaExpLoss: 0.01,
        arenaTopBonus: 0.30,
        arenaBottomBonus: 0.01,
        breakthroughBaseFailRate: 0.5,
        breakthroughPillRate: 0.05,
        breakthroughFailBonus: 0.10,
        maxBreakthroughRate: 1.0,
    },
    // Realm definitions
    realms: [
        { name: '练气', baseExp: 2000, breakthroughRate: 1.0, cultivationRate: 20 },
        { name: '筑基', baseExp: 5000, breakthroughRate: 0.90, cultivationRate: 28 },
        { name: '金丹', baseExp: 20000, breakthroughRate: 0.80, cultivationRate: 40 },
        { name: '元婴', baseExp: 60000, breakthroughRate: 0.70, cultivationRate: 55 },
        { name: '化神', baseExp: 200000, breakthroughRate: 0.60, cultivationRate: 75 },
        { name: '炼虚', baseExp: 600000, breakthroughRate: 0.50, cultivationRate: 100 },
        { name: '合体', baseExp: 1000000, breakthroughRate: 0.40, cultivationRate: 135 },
        { name: '大乘', baseExp: 2000000, breakthroughRate: 0.30, cultivationRate: 180 },
        { name: '渡劫', baseExp: 3500000, breakthroughRate: 0.30, cultivationRate: 240 },
        { name: '仙尊', baseExp: 5000000, breakthroughRate: 0.25, cultivationRate: 320 },
        { name: '圣尊', baseExp: 7500000, breakthroughRate: 0.20, cultivationRate: 420 },
        { name: '道尊', baseExp: 12000000, breakthroughRate: 0.15, cultivationRate: 550 },
    ],
};
//# sourceMappingURL=index.js.map