import { Character, User, Counter } from '../models';
import { hashPassword, comparePassword, signToken, withLock } from '../utils';
import { AppError } from '../middleware';
import { kickStaleUserSessions } from '../socket';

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

  async register(username: string, password: string, contact: string = '', registerIp: string = '') {
    // Validate password complexity
    if (password.length < 8) {
      throw new AppError(1005, '密码长度至少8位');
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      throw new AppError(1005, '密码必须包含大小写字母和数字');
    }
    const WEAK_PASSWORDS = new Set(['12345678', 'password', 'qwertyui', 'admin123', '11111111', 'abcdefgh']);
    if (WEAK_PASSWORDS.has(password)) {
      throw new AppError(1005, '密码过于简单，请使用更复杂的密码');
    }
    // Check if username exists
    const existingUser = await User.findOne({ username: username.toLowerCase() });
    if (existingUser) {
      throw new AppError(1001, '注册失败');
    }

    // Check IP registration limit (max 5 accounts per IP)
    if (registerIp) {
      const ipCount = await User.countDocuments({ registerIp });
      if (ipCount >= 5) {
        throw new AppError(1007, '注册失败');
      }
    }

    // Create user
    const hashedPassword = await hashPassword(password);
    const uid = await this.getNextUid();
    const user = new User({
      username: username.toLowerCase(),
      password: hashedPassword,
      uid,
      contact,
      registerIp,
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
    return withLock(`login:${username.toLowerCase()}`, async () => {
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
      // 原子自增 loginAttempts，防止并发绕过锁
      const updated = await User.findOneAndUpdate(
        { _id: user._id, loginAttempts: { $lt: LOCK_THRESHOLD } },
        { $inc: { loginAttempts: 1 } },
        { new: true }
      );

      if (updated && updated.loginAttempts >= LOCK_THRESHOLD) {
        // 刚达到阈值，锁定账号
        await User.findByIdAndUpdate(user._id, {
          $set: { lockedUntil: new Date(Date.now() + LOCK_DURATION_MINUTES * 60 * 1000) },
        });
      }

      throw new AppError(1002, '用户名或密码错误');
    }

    // Reset login attempts on successful login
    user.loginAttempts = 0;
    user.lockedUntil = null;

    // Assign uid for legacy users who don't have one
    if (!user.uid) {
      user.uid = await this.getNextUid();
    }

    // Increment tokenVersion atomically to invalidate previous sessions
    const updatedUser = await User.findByIdAndUpdate(
      user._id,
      { $inc: { tokenVersion: 1 } },
      { new: true },
    );
    const newTokenVersion = updatedUser?.tokenVersion ?? (user.tokenVersion ?? 0) + 1;

    // Immediately kick all existing sockets from other devices
    kickStaleUserSessions(user._id.toString(), newTokenVersion);

    // Check if character exists
    const character = await Character.findOne({ userId: user._id });

    const token = signToken({ userId: user._id.toString(), username: user.username, role: user.role, tokenVersion: newTokenVersion });

    return {
      token,
      userId: user._id.toString(),
      uid: user.uid,
      role: user.role,
      hasCharacter: !!character,
      characterName: character?.name || null,
    };
    });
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
    if (!newPassword || newPassword.length < 8 || newPassword.length > 20) {
      throw new AppError(1005, '新密码需要8-20位');
    }
    if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      throw new AppError(1005, '密码必须包含大小写字母和数字');
    }

    // Update password — 同时递增 tokenVersion 使旧 token 失效
    const hashedPassword = await hashPassword(newPassword);
    const updated = await User.findByIdAndUpdate(
      user._id,
      {
        $set: { password: hashedPassword, loginAttempts: 0, lockedUntil: null },
        $inc: { tokenVersion: 1 },
      },
      { new: true },
    );

    // 踢掉所有旧设备
    if (updated) {
      kickStaleUserSessions(user._id.toString(), updated.tokenVersion ?? 0);
    }

    return { message: '密码修改成功' };
  }
}

export const authService = new AuthService();
