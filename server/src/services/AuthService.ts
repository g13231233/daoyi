import { Character, User, Counter } from '../models';
import { hashPassword, comparePassword, signToken } from '../utils';
import { AppError } from '../middleware';

const LOCK_THRESHOLD = 5;
const LOCK_DURATION_MINUTES = 15;

export class AuthService {
  private async getNextUid(): Promise<number> {
    const counter = await Counter.findByIdAndUpdate(
      'uid',
      { $inc: { seq: 1 } },
      { new: true, upsert: true },
    );
    return counter.seq;
  }

  async register(username: string, password: string, contact: string = '') {
    // Check if username exists
    const existingUser = await User.findOne({ username: username.toLowerCase() });
    if (existingUser) {
      throw new AppError(1001, '用户名已存在');
    }

    // Create user
    const hashedPassword = await hashPassword(password);
    const uid = await this.getNextUid();
    const user = new User({
      username: username.toLowerCase(),
      password: hashedPassword,
      uid,
      contact,
      tokenVersion: 0,
    });
    await user.save();

    // Generate token
    const token = signToken({ userId: user._id.toString(), username: user.username, role: user.role, tokenVersion: 0 });

    return {
      token,
      userId: user._id.toString(),
      uid,
      role: user.role,
      hasCharacter: false,
    };
  }

  async login(username: string, password: string) {
    const user = await User.findOne({ username: username.toLowerCase() });
    if (!user) {
      throw new AppError(1002, '用户名或密码错误');
    }

    // Check if account is locked
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new AppError(1003, '账号已被锁定，请15分钟后再试');
    }

    // Verify password
    const isPasswordValid = await comparePassword(password, user.password);
    if (!isPasswordValid) {
      user.loginAttempts += 1;

      if (user.loginAttempts >= LOCK_THRESHOLD) {
        user.lockedUntil = new Date(Date.now() + LOCK_DURATION_MINUTES * 60 * 1000);
      }

      await user.save();
      throw new AppError(1002, '用户名或密码错误');
    }

    // Reset login attempts on successful login
    user.loginAttempts = 0;
    user.lockedUntil = null;

    // Assign uid for legacy users who don't have one
    if (!user.uid) {
      user.uid = await this.getNextUid();
    }

    // Increment tokenVersion to invalidate previous sessions
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save();

    // Check if character exists
    const character = await Character.findOne({ userId: user._id });

    const token = signToken({ userId: user._id.toString(), username: user.username, role: user.role, tokenVersion: user.tokenVersion });

    return {
      token,
      userId: user._id.toString(),
      uid: user.uid,
      role: user.role,
      hasCharacter: !!character,
      characterName: character?.name || null,
    };
  }

  async forgotPassword(username: string, contact: string, newPassword: string) {
    const user = await User.findOne({ username: username.toLowerCase() });
    if (!user) {
      throw new AppError(1002, '用户名不存在');
    }

    // Verify contact matches
    if (!user.contact || user.contact !== contact) {
      throw new AppError(1006, '预留联系方式不匹配');
    }

    // Validate new password
    if (!newPassword || newPassword.length < 6 || newPassword.length > 20) {
      throw new AppError(1005, '新密码需要6-20位');
    }

    // Update password
    const hashedPassword = await hashPassword(newPassword);
    user.password = hashedPassword;
    user.loginAttempts = 0;
    user.lockedUntil = null;
    await user.save();

    return { message: '密码修改成功' };
  }
}

export const authService = new AuthService();
