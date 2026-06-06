import mongoose from 'mongoose';
import { Character, Mail, Skill, Equipment } from '../models';
import { AppError } from '../middleware';
import { notificationService } from './NotificationService';
import { bagService } from './BagService';
import { withLock } from '../utils';
import { ALL_SKILLS, SKILL_ID_MAP, FARM_HERBS, ENCHANT_MATERIAL_MAP } from '../types/game';

const HERB_NAMES = new Set(FARM_HERBS.map(h => h.name));

export class MailService {
  /**
   * List mail for a character
   */
  async listMails(characterId: mongoose.Types.ObjectId) {
    const [mails, unreadCount, character] = await Promise.all([
      Mail.find({
        characterId,
        expiredAt: { $gt: new Date() },
      }).sort({ createdAt: -1 }).limit(50),
      Mail.countDocuments({
        characterId,
        isRead: false,
        expiredAt: { $gt: new Date() },
      }),
      Character.findById(characterId).select('bagCapacity pillInventory materialInventory'),
    ]);

    // Use BagService as single source of truth for bag capacity
    const { usedCount, capacity } = await bagService.getBagUsage(characterId);

    return {
      mails,
      unreadCount,
      bagCapacity: capacity,
      bagUsed: usedCount,
    };
  }

  /**
   * Send a mail to a character
   */
  async sendMail(
    characterId: mongoose.Types.ObjectId,
    title: string,
    content: string,
    attachments: any[] = [],
    sender: string = '系统',
  ) {
    const mail = new Mail({
      characterId,
      sender,
      title,
      content,
      attachments,
      expiredAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });
    await mail.save();
    await notificationService.pushMailNotification(characterId);
    return mail;
  }

  /**
   * Claim attachments from a mail
   */
  async claimMail(characterId: mongoose.Types.ObjectId, mailId: string) {
    return withLock(`mail-claim:${characterId}:${mailId}`, async () => {
    const mail = await Mail.findOne({
      _id: new mongoose.Types.ObjectId(mailId),
      characterId,
    });
    if (!mail) throw new AppError(5001, '邮件不存在');
    if (mail.isClaimed) throw new AppError(5002, '邮件已领取');

    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    // Check bag capacity
    const existingPillKeys = new Set(character.pillInventory?.keys() || []);
    const { usedCount: usedSlots, capacity: bagCapacity } = await bagService.getBagUsage(characterId);

    // Check if mail has any attachment that needs bag space (灵石 is direct to wallet)
    const hasNonSpiritStone = mail.attachments.some(
      (att: any) => !(att.name === '灵石' && att.type === 'material'),
    );

    let newSlots = 0;
    for (const att of mail.attachments) {
      if (att.type === 'equipment') {
        newSlots++;
      } else if (att.type === 'pill' || att.type === 'material' || att.type === 'item') {
        if (att.name !== '灵石' && !existingPillKeys.has(att.name)) newSlots++;
      } else if (att.type === 'skill') {
        newSlots++;
      }
    }
    if (hasNonSpiritStone && (usedSlots >= bagCapacity || usedSlots + newSlots > bagCapacity)) {
      throw new AppError(5003, '背包已满，请先整理包裹');
    }

    // Process attachments

    for (const attachment of mail.attachments) {
      if (attachment.type === 'equipment' && attachment.itemData) {
        const d = attachment.itemData;
        const equip = new Equipment({
          characterId,
          equipSlot: d.equipSlot,
          slotName: d.slotName,
          quality: d.quality,
          setName: d.setName,
          baseAttr: d.baseAttr,
          affixes: d.affixes,
          enhanceLevel: d.enhanceLevel || 0,
          isEquipped: false,
        });
        await equip.save();
      } else if (attachment.type === 'material') {
        if (attachment.name === '灵石') {
          character.spiritStones += attachment.quantity;
        } else if (attachment.name === '灵铁') {
          character.carbon = Math.min((character.carbon || 0) + (attachment.quantity || 1), 9999);
        } else if (HERB_NAMES.has(attachment.name) || ENCHANT_MATERIAL_MAP[attachment.name]) {
          const current = character.materialInventory?.get(attachment.name) || 0;
          character.materialInventory!.set(attachment.name, Math.min(current + (attachment.quantity || 1), 9999));
          character.markModified('materialInventory');
        } else {
          const current = character.pillInventory?.get(attachment.name) || 0;
          character.pillInventory!.set(attachment.name, Math.min(current + (attachment.quantity || 1), 9999));
          character.markModified('pillInventory');
        }
      } else if (attachment.type === 'item') {
        const currentQty = character.pillInventory?.get(attachment.name) || 0;
        character.pillInventory!.set(attachment.name, Math.min(currentQty + (attachment.quantity || 1), 9999));
        character.markModified('pillInventory');
      } else if (attachment.type === 'skill') {
        const skillNames = Object.keys(ALL_SKILLS);

        // Derive base skill name: use itemId, or strip quality prefix from name
        let baseName = attachment.itemId || '';
        if (!baseName && attachment.quality && attachment.name?.startsWith(attachment.quality)) {
          baseName = attachment.name.substring(attachment.quality.length);
        }
        if (!baseName) baseName = attachment.name || '';

        const matchedName = skillNames.find(k => baseName === k || baseName.endsWith(k));
        if (matchedName) {
          const skillId = SKILL_ID_MAP[matchedName] || skillNames.indexOf(matchedName) + 1;
          let skill = await Skill.findOne({
            characterId,
            skillId,
            rarity: attachment.quality,
          });
          if (skill) {
            skill.quantity += attachment.quantity || 1;
            await skill.save();
          } else {
            skill = new Skill({
              characterId,
              skillId,
              skillName: matchedName,
              rarity: attachment.quality,
              quantity: attachment.quantity || 1,
            });
            await skill.save();
          }
        }
      } else if (attachment.type === 'pill') {
        const currentQty = character.pillInventory?.get(attachment.name) || 0;
        character.pillInventory!.set(attachment.name, Math.min(currentQty + (attachment.quantity || 1), 9999));
        character.markModified('pillInventory');
      }
    }

    mail.isClaimed = true;
    mail.isRead = true;
    await mail.save();
    await character.save();

    await notificationService.pushMailNotification(characterId);

    return { claimed: true, attachments: mail.attachments };
    });
  }
  /**
   * Claim all mail attachments at once
   */
  async claimAllMail(characterId: mongoose.Types.ObjectId) {
    return withLock(`mail-claim-all:${characterId}`, async () => {
    const mails = await Mail.find({
      characterId,
      isClaimed: false,
      expiredAt: { $gt: new Date() },
    });

    if (mails.length === 0) return { claimedCount: 0, obtainedStones: 0 };

    let totalStones = 0;
    let claimedCount = 0;

    const skillNames = Object.keys(ALL_SKILLS);
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    // Check bag capacity
    const existingPillKeys = new Set(character.pillInventory?.keys() || []);
    const { usedCount: usedSlots, capacity: bagCapacity } = await bagService.getBagUsage(characterId);

    // Check if any mail has non-灵石 attachments
    const hasNonSpiritStone = mails.some(mail =>
      mail.attachments.some((att: any) => !(att.name === '灵石' && att.type === 'material')),
    );

    let newSlots = 0;
    for (const mail of mails) {
      for (const att of mail.attachments) {
        if (att.type === 'equipment') {
          newSlots++;
        } else if (att.type === 'pill' || att.type === 'material' || att.type === 'item') {
          if (att.name !== '灵石' && !existingPillKeys.has(att.name)) newSlots++;
        } else if (att.type === 'skill') {
          newSlots++;
        }
      }
    }
    if (hasNonSpiritStone && (usedSlots >= bagCapacity || usedSlots + newSlots > bagCapacity)) {
      throw new AppError(5003, '背包已满，请先整理包裹');
    }

    const skillUpdates: Promise<any>[] = [];
    // Accumulate atomic changes separately to prevent lost updates on concurrent claimAllMail
    let totalCarbon = 0;
    const pillAdditions = new Map<string, number>();
    const materialAdditions = new Map<string, number>();

    for (const mail of mails) {
      for (const attachment of mail.attachments) {
        if (attachment.type === 'equipment' && attachment.itemData) {
          const d = attachment.itemData;
          const equip = new Equipment({
            characterId,
            equipSlot: d.equipSlot,
            slotName: d.slotName,
            quality: d.quality,
            setName: d.setName,
            baseAttr: d.baseAttr,
            affixes: d.affixes,
            enhanceLevel: d.enhanceLevel || 0,
            isEquipped: false,
          });
          await equip.save();
        } else if (attachment.type === 'material') {
          if (attachment.name === '灵石') {
            totalStones += attachment.quantity;
          } else if (attachment.name === '灵铁') {
            totalCarbon += attachment.quantity || 1;
          } else if (HERB_NAMES.has(attachment.name) || ENCHANT_MATERIAL_MAP[attachment.name]) {
            const current = materialAdditions.get(attachment.name) || 0;
            materialAdditions.set(attachment.name, Math.min(current + (attachment.quantity || 1), 9999));
          } else {
            const current = pillAdditions.get(attachment.name) || 0;
            pillAdditions.set(attachment.name, Math.min(current + (attachment.quantity || 1), 9999));
          }
        } else if (attachment.type === 'item') {
          const current = pillAdditions.get(attachment.name) || 0;
          pillAdditions.set(attachment.name, Math.min(current + (attachment.quantity || 1), 9999));
        } else if (attachment.type === 'skill') {
          // Derive base skill name
          let baseName = attachment.itemId || '';
          if (!baseName && attachment.quality && attachment.name?.startsWith(attachment.quality)) {
            baseName = attachment.name.substring(attachment.quality.length);
          }
          if (!baseName) baseName = attachment.name || '';

          const matchedName = skillNames.find(k => baseName === k || baseName.endsWith(k));
          if (matchedName) {
            const skillId = SKILL_ID_MAP[matchedName] || skillNames.indexOf(matchedName) + 1;
            skillUpdates.push(
              Skill.findOneAndUpdate(
                { characterId, skillId, rarity: attachment.quality },
                {
                  $inc: { quantity: attachment.quantity || 1 },
                  $setOnInsert: { skillName: matchedName },
                },
                { upsert: true, new: true }
              ).then(() => {}).catch(err => console.error('[MailService] skill upsert error:', err))
            );
          }
        } else if (attachment.type === 'pill') {
          const current = pillAdditions.get(attachment.name) || 0;
          pillAdditions.set(attachment.name, Math.min(current + (attachment.quantity || 1), 9999));
        }
      }
      mail.isClaimed = true;
      mail.isRead = true;
      claimedCount++;
    }

    // Apply atomic field updates first (spiritStones, carbon)
    const atomicInc: Record<string, number> = {};
    if (totalStones > 0) atomicInc.spiritStones = totalStones;
    if (totalCarbon > 0) atomicInc.carbon = totalCarbon;
    if (Object.keys(atomicInc).length > 0) {
      await Character.findByIdAndUpdate(characterId, { $inc: atomicInc });
    }

    // Apply Map-based updates on a fresh character load to reduce lost-update window
    if (pillAdditions.size > 0 || materialAdditions.size > 0) {
      const freshChar = await Character.findById(characterId);
      if (freshChar) {
        for (const [name, qty] of pillAdditions) {
          const current = freshChar.pillInventory?.get(name) || 0;
          freshChar.pillInventory!.set(name, Math.min(current + qty, 9999));
        }
        for (const [name, qty] of materialAdditions) {
          const current = freshChar.materialInventory?.get(name) || 0;
          freshChar.materialInventory!.set(name, Math.min(current + qty, 9999));
        }
        freshChar.markModified('pillInventory');
        freshChar.markModified('materialInventory');
        await freshChar.save();
      }
    }

    await Promise.all([...mails.map(m => m.save()), ...skillUpdates]);

    await notificationService.pushMailNotification(characterId);

    return { claimedCount, obtainedStones: totalStones };
    });
  }

  /**
   * Delete a mail
   */
  async deleteMail(characterId: mongoose.Types.ObjectId, mailId: string) {
    const result = await Mail.deleteOne({
      _id: new mongoose.Types.ObjectId(mailId),
      characterId,
    });
    if (result.deletedCount === 0) throw new AppError(5001, '邮件不存在');
    await notificationService.pushMailNotification(characterId);
    return { deleted: true };
  }

  /**
   * Batch delete all read and claimed mails
   */
  async deleteReadMails(characterId: mongoose.Types.ObjectId) {
    const result = await Mail.deleteMany({
      characterId,
      isRead: true,
      $or: [
        { isClaimed: true },
        { $or: [{ attachments: { $exists: false } }, { attachments: { $size: 0 } }] },
      ],
    });
    await notificationService.pushMailNotification(characterId);
    return { deletedCount: result.deletedCount };
  }

  /**
   * Mark a single mail as read
   */
  async markMailRead(characterId: mongoose.Types.ObjectId, mailId: string) {
    const mail = await Mail.findOneAndUpdate(
      { _id: new mongoose.Types.ObjectId(mailId), characterId },
      { isRead: true },
      { new: true },
    );
    if (!mail) throw new AppError(5001, '邮件不存在');
    await notificationService.pushMailNotification(characterId);
    return { success: true };
  }

  /**
   * Mark all unread mails as read
   */
  async markAllMailRead(characterId: mongoose.Types.ObjectId) {
    const result = await Mail.updateMany(
      { characterId, isRead: false },
      { isRead: true },
    );
    await notificationService.pushMailNotification(characterId);
    return { modifiedCount: result.modifiedCount };
  }
}

export const mailService = new MailService();
