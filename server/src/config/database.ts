import mongoose from 'mongoose';
import { config } from './index';

export async function connectDatabase(): Promise<void> {
  try {
    await mongoose.connect(config.mongodbUri);
    console.log('[DB] MongoDB connected successfully');
  } catch (error) {
    console.error('[DB] MongoDB connection failed:', error);
    process.exit(1);
  }

  mongoose.connection.on('error', (err) => {
    console.error('[DB] MongoDB connection error:', err);
  });

  mongoose.connection.on('disconnected', () => {
    console.log('[DB] MongoDB disconnected, attempting reconnect...');
    // Mongoose has auto-reconnect by default, but explicit retry adds resilience
    setTimeout(async () => {
      if (mongoose.connection.readyState !== 1) { // not connected
        try {
          await mongoose.connect(config.mongodbUri);
          console.log('[DB] MongoDB reconnected successfully');
        } catch (err) {
          console.error('[DB] MongoDB reconnect failed:', err);
        }
      }
    }, 5000);
  });
}
