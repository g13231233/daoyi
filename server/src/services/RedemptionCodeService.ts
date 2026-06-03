import mongoose from 'mongoose';
import { RedemptionCode, Character } from '../models';
import { AppError } from '../middleware';
import { ALL_SKILLS, PILL_CONFIG, ITEM_TYPES } from '../types/game';
import { mailService } from './MailService';

export class RedemptionCodeService {
  async redeemCode(characterId: mongoose.Types.ObjectId, code: string): Promise<any> {
    const doc = await RedemptionCode.findOne({ code: code.toUpperCase() });
    if (!doc) throw new AppError(6001, '兑换码不存在');

    if (doc.expiresAt < new Date()) throw new AppError(6002, '兑换码已过期');

    if (doc.usedBy.some(id => id.equals(characterId))) {
      throw new AppError(6003, '该兑换码已使用过');
    }

    if (doc.usedCount >= doc.maxUses) throw new AppError(6004, '兑换码已达使用上限');

    const character = await Character.findById(characterId);
    if (!character) throw new AppError(6005, '角色不存在');

    // Send rewards via mail instead of direct application
    const attachments = doc.rewards.map(r => ({
      type: r.type,
      itemId: r.itemId,
      name: r.name,
      quantity: r.quantity,
      quality: r.quality,
    }));

    await mailService.sendMail(
      characterId,
      '兑换码奖励',
      `恭喜！您已成功兑换仙令【${doc.code}】，附件奖励请查收。`,
      attachments,
    );

    doc.usedBy.push(characterId);
    doc.usedCount += 1;

    await doc.save();

    return {
      rewards: doc.rewards,
    };
  }

  async generateCode(
    adminId: mongoose.Types.ObjectId,
    data: {
      code: string;
      rewards: { type: string; name: string; quantity: number; quality?: string }[];
      maxUses: number;
      expiresAt: Date;
    }
  ) {
    const doc = new RedemptionCode({
      code: data.code.toUpperCase(),
      rewards: data.rewards,
      maxUses: data.maxUses || 1,
      expiresAt: data.expiresAt,
      createdBy: adminId,
    });
    await doc.save();
    return doc;
  }

  async listCodes(page = 1, pageSize = 50) {
    const skip = (page - 1) * pageSize;
    const [items, total] = await Promise.all([
      RedemptionCode.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
      RedemptionCode.countDocuments(),
    ]);
    return { items, total, page, pageSize };
  }

  async getItemOptions() {
    const materials = [
      { name: '灵石', defaultQuantity: 1000 },
      { name: '灵铁', defaultQuantity: 1 },
    ];

    const pills = Object.keys(PILL_CONFIG).map(name => ({
      name,
      defaultQuantity: 1,
    }));

    const skills = Object.keys(ALL_SKILLS).map(name => ({
      name,
      defaultQuantity: 1,
    }));

    const items = ITEM_TYPES.map(name => ({
      name,
      defaultQuantity: 1,
    }));

    return { material: materials, pill: pills, skill: skills, item: items };
  }
}

export const redemptionCodeService = new RedemptionCodeService();
