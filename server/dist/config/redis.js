"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRedis = getRedis;
exports.closeRedis = closeRedis;
const ioredis_1 = __importDefault(require("ioredis"));
const index_1 = require("./index");
let redis = null;
function getRedis() {
    if (!redis) {
        redis = new ioredis_1.default(index_1.config.redisUrl, {
            maxRetriesPerRequest: 3,
            retryStrategy(times) {
                if (times > 3) {
                    console.error('[Redis] Max retries reached');
                    return null;
                }
                return Math.min(times * 200, 2000);
            },
        });
        redis.on('connect', () => console.log('[Redis] Connected'));
        redis.on('error', (err) => {
            console.error('[Redis] Error:', err.message);
            // If connection is broken, set redis to null so getRedis() retries fresh
            if (redis && redis.status === 'end') {
                redis = null;
            }
        });
        redis.on('end', () => {
            console.log('[Redis] Connection closed');
            redis = null;
        });
    }
    return redis;
}
async function closeRedis() {
    if (redis) {
        await redis.quit();
        redis = null;
    }
}
//# sourceMappingURL=redis.js.map