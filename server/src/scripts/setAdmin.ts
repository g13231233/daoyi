/**
 * Script to set or remove admin role for a user
 * Run: npx ts-node src/scripts/setAdmin.ts <username>        # 设为管理员
 *      npx ts-node src/scripts/setAdmin.ts <username> --remove  # 取消管理员
 */
import mongoose from 'mongoose';
import { config } from '../config';
import { User } from '../models';

async function main() {
  const username = process.argv[2];
  const flag = process.argv[3];

  if (!username) {
    console.error('Usage:');
    console.error('  npx ts-node src/scripts/setAdmin.ts <username>             设为管理员');
    console.error('  npx ts-node src/scripts/setAdmin.ts <username> --remove    取消管理员');
    process.exit(1);
  }

  await mongoose.connect(config.mongodbUri);
  console.log('Connected to MongoDB');

  const user = await User.findOne({ username: username.toLowerCase() });
  if (!user) {
    console.error(`User "${username}" not found`);
    await mongoose.disconnect();
    process.exit(1);
  }

  if (flag === '--remove') {
    user.role = 'user';
    await user.save();
    console.log(`User "${username}" admin role revoked`);
  } else {
    user.role = 'admin';
    await user.save();
    console.log(`User "${username}" is now admin`);
  }

  await mongoose.disconnect();
}

main().catch(console.error);
