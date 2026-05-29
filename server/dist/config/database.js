"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectDatabase = connectDatabase;
const mongoose_1 = __importDefault(require("mongoose"));
const index_1 = require("./index");
async function connectDatabase() {
    try {
        await mongoose_1.default.connect(index_1.config.mongodbUri);
        console.log('[DB] MongoDB connected successfully');
    }
    catch (error) {
        console.error('[DB] MongoDB connection failed:', error);
        process.exit(1);
    }
    mongoose_1.default.connection.on('error', (err) => {
        console.error('[DB] MongoDB connection error:', err);
    });
    mongoose_1.default.connection.on('disconnected', () => {
        console.log('[DB] MongoDB disconnected, attempting reconnect...');
        // Mongoose has auto-reconnect by default, but explicit retry adds resilience
        setTimeout(async () => {
            if (mongoose_1.default.connection.readyState !== 1) { // not connected
                try {
                    await mongoose_1.default.connect(index_1.config.mongodbUri);
                    console.log('[DB] MongoDB reconnected successfully');
                }
                catch (err) {
                    console.error('[DB] MongoDB reconnect failed:', err);
                }
            }
        }, 5000);
    });
}
//# sourceMappingURL=database.js.map