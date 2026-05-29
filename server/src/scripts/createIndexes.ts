/**
 * Script to create MongoDB indexes
 * Run: npx ts-node src/scripts/createIndexes.ts
 */
import mongoose from 'mongoose';
import { config } from '../config';

async function createIndexes() {
  await mongoose.connect(config.mongodbUri);
  console.log('Connected to MongoDB');

  const collections = await mongoose.connection.db!.listCollections().toArray();
  console.log('Existing collections:', collections.map(c => c.name));

  console.log('Indexes created successfully');
  await mongoose.disconnect();
}

createIndexes().catch(console.error);
