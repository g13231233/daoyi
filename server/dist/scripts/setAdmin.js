"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Script to set or remove admin role for a user
 * Run: npx ts-node src/scripts/setAdmin.ts <username>        # 设为管理员
 *      npx ts-node src/scripts/setAdmin.ts <username> --remove  # 取消管理员
 */
const mongoose_1 = __importDefault(require("mongoose"));
const config_1 = require("../config");
const models_1 = require("../models");
async function main() {
    const username = process.argv[2];
    const flag = process.argv[3];
    if (!username) {
        console.error('Usage:');
        console.error('  npx ts-node src/scripts/setAdmin.ts <username>             设为管理员');
        console.error('  npx ts-node src/scripts/setAdmin.ts <username> --remove    取消管理员');
        process.exit(1);
    }
    await mongoose_1.default.connect(config_1.config.mongodbUri);
    console.log('Connected to MongoDB');
    const user = await models_1.User.findOne({ username: username.toLowerCase() });
    if (!user) {
        console.error(`User "${username}" not found`);
        await mongoose_1.default.disconnect();
        process.exit(1);
    }
    if (flag === '--remove') {
        user.role = 'user';
        await user.save();
        console.log(`User "${username}" admin role revoked`);
    }
    else {
        user.role = 'admin';
        await user.save();
        console.log(`User "${username}" is now admin`);
    }
    await mongoose_1.default.disconnect();
}
main().catch(console.error);
//# sourceMappingURL=setAdmin.js.map