import mongoose from 'mongoose';
import { Character } from '../models';
import { AppError } from '../middleware';

/**
 * Look up a character by userId (from JWT token).
 * Throws AppError(2004, '角色不存在') if not found.
 * Returns the character document with the actual character._id.
 */
export async function requireCharacter(userId: string) {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError(1005, '无效的用户ID');
  }
  const character = await Character.findOne({ userId: new mongoose.Types.ObjectId(userId) });
  if (!character) throw new AppError(2004, '角色不存在');
  return character;
}
