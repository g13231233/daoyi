/**
 * Migration script: fix characterId fields across all collections.
 *
 * Previously, controllers incorrectly used the User's _id as the "characterId"
 * when storing data in Skill, Equipment, Mail, etc. collections.
 * The Character model has its own _id, with userId referencing the User.
 *
 * This script updates all collections so their characterId fields point
 * to the actual Character._id instead of the User._id.
 *
 * Run: npx ts-node src/scripts/migrateCharacterIds.ts
 */
import mongoose from 'mongoose';
import { config } from '../config';

async function migrate() {
  await mongoose.connect(config.mongodbUri);
  console.log('Connected to MongoDB');

  // Step 1: Build a mapping of userId → characterId
  const characters = await mongoose.connection.db!
    .collection('characters')
    .find({})
    .project({ _id: 1, userId: 1 })
    .toArray();

  console.log(`Found ${characters.length} characters`);

  const userToCharMap = new Map<string, string>();
  for (const char of characters) {
    if (char.userId) {
      userToCharMap.set(char.userId.toString(), char._id.toString());
    }
  }

  console.log(`Built ${userToCharMap.size} userId → characterId mappings`);

  if (userToCharMap.size === 0) {
    console.log('No characters found, nothing to migrate.');
    await mongoose.disconnect();
    return;
  }

  // Step 2: Build bulk update operations for each collection
  const collections = [
    { name: 'skills', field: 'characterId' },
    { name: 'equipment', field: 'characterId' },
    { name: 'mail', field: 'characterId' },
    { name: 'dailyrecords', field: 'characterId' },
    { name: 'mapprogression', field: 'characterId' },
    { name: 'arenarankings', field: 'characterId' },
    { name: 'attributes', field: 'characterId' },
  ];

  let totalUpdated = 0;

  for (const { name, field } of collections) {
    const docs = await mongoose.connection.db!
      .collection(name)
      .find({})
      .project({ _id: 1, [field]: 1 })
      .toArray();

    let updated = 0;
    for (const doc of docs) {
      const oldId = doc[field]?.toString();
      if (!oldId) continue;

      const newId = userToCharMap.get(oldId);
      if (newId) {
        await mongoose.connection.db!.collection(name).updateOne(
          { _id: doc._id },
          { $set: { [field]: new mongoose.Types.ObjectId(newId) } },
        );
        updated++;
      }
    }

    if (updated > 0) {
      console.log(`  ${name}: updated ${updated} documents`);
    }
    totalUpdated += updated;
  }

  // Step 3: Update TeamRoom (leaderId and members array)
  const teamRooms = await mongoose.connection.db!
    .collection('teamrooms')
    .find({})
    .toArray();

  let teamUpdated = 0;
  for (const room of teamRooms) {
    const updates: Record<string, any> = {};

    // Update leaderId
    if (room.leaderId) {
      const newLeaderId = userToCharMap.get(room.leaderId.toString());
      if (newLeaderId) {
        updates.leaderId = new mongoose.Types.ObjectId(newLeaderId);
      }
    }

    // Update members array
    if (room.members?.length) {
      const newMembers = room.members
        .map((m: any) => {
          const newId = userToCharMap.get(m.toString());
          return newId ? new mongoose.Types.ObjectId(newId) : null;
        })
        .filter(Boolean);
      if (newMembers.length > 0) {
        updates.members = newMembers;
      }
    }

    if (Object.keys(updates).length > 0) {
      await mongoose.connection.db!.collection('teamrooms').updateOne(
        { _id: room._id },
        { $set: updates },
      );
      teamUpdated++;
    }
  }

  if (teamUpdated > 0) {
    console.log(`  teamrooms: updated ${teamUpdated} documents`);
  }

  totalUpdated += teamUpdated;

  console.log(`\nMigration complete. Total documents updated: ${totalUpdated}`);
  await mongoose.disconnect();
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
