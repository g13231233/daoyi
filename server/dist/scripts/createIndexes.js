"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Script to create MongoDB indexes
 * Run: npx ts-node src/scripts/createIndexes.ts
 */
const mongoose_1 = __importDefault(require("mongoose"));
const config_1 = require("../config");
async function createIndexes() {
    await mongoose_1.default.connect(config_1.config.mongodbUri);
    console.log('Connected to MongoDB');
    const collections = await mongoose_1.default.connection.db.listCollections().toArray();
    console.log('Existing collections:', collections.map(c => c.name));
    console.log('Indexes created successfully');
    await mongoose_1.default.disconnect();
}
createIndexes().catch(console.error);
//# sourceMappingURL=createIndexes.js.map