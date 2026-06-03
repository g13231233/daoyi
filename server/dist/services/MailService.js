"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.mailService = exports.MailService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const models_1 = require("../models");
const middleware_1 = require("../middleware");
const NotificationService_1 = require("./NotificationService");
const BagService_1 = require("./BagService");
const game_1 = require("../types/game");
const HERB_NAMES = new Set(game_1.FARM_HERBS.map(h => h.name));
class MailService {
    /**
     * List mail for a character
     */
    async listMails(characterId) {
        const [mails, unreadCount, character] = await Promise.all([
            models_1.Mail.find({
                characterId,
                expiredAt: { $gt: new Date() },
            }).sort({ createdAt: -1 }).limit(50),
            models_1.Mail.countDocuments({
                characterId,
                isRead: false,
                expiredAt: { $gt: new Date() },
            }),
            models_1.Character.findById(characterId).select('bagCapacity pillInventory materialInventory'),
        ]);
        // Use BagService as single source of truth for bag capacity
        const { usedCount, capacity } = await BagService_1.bagService.getBagUsage(characterId);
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
    async sendMail(characterId, title, content, attachments = [], sender = '系统') {
        const mail = new models_1.Mail({
            characterId,
            sender,
            title,
            content,
            attachments,
            expiredAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        });
        await mail.save();
        await NotificationService_1.notificationService.pushMailNotification(characterId);
        return mail;
    }
    /**
     * Claim attachments from a mail
     */
    async claimMail(characterId, mailId) {
        const mail = await models_1.Mail.findOne({
            _id: new mongoose_1.default.Types.ObjectId(mailId),
            characterId,
        });
        if (!mail)
            throw new middleware_1.AppError(5001, '邮件不存在');
        if (mail.isClaimed)
            throw new middleware_1.AppError(5002, '邮件已领取');
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        // Check bag capacity
        const existingPillKeys = new Set(character.pillInventory?.keys() || []);
        const { usedCount: usedSlots, capacity: bagCapacity } = await BagService_1.bagService.getBagUsage(characterId);
        // Check if mail has any attachment that needs bag space (灵石 is direct to wallet)
        const hasNonSpiritStone = mail.attachments.some((att) => !(att.name === '灵石' && att.type === 'material'));
        let newSlots = 0;
        for (const att of mail.attachments) {
            if (att.type === 'equipment') {
                newSlots++;
            }
            else if (att.type === 'pill' || att.type === 'material' || att.type === 'item') {
                if (att.name !== '灵石' && !existingPillKeys.has(att.name))
                    newSlots++;
            }
            else if (att.type === 'skill') {
                newSlots++;
            }
        }
        if (hasNonSpiritStone && (usedSlots >= bagCapacity || usedSlots + newSlots > bagCapacity)) {
            throw new middleware_1.AppError(5003, '背包已满，请先整理包裹');
        }
        // Process attachments
        for (const attachment of mail.attachments) {
            if (attachment.type === 'equipment' && attachment.itemData) {
                const d = attachment.itemData;
                const equip = new models_1.Equipment({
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
            }
            else if (attachment.type === 'material') {
                if (attachment.name === '灵石') {
                    character.spiritStones += attachment.quantity;
                }
                else if (attachment.name === '灵铁') {
                    character.carbon = Math.min((character.carbon || 0) + (attachment.quantity || 1), 9999);
                }
                else if (HERB_NAMES.has(attachment.name) || game_1.ENCHANT_MATERIAL_MAP[attachment.name]) {
                    const current = character.materialInventory?.get(attachment.name) || 0;
                    character.materialInventory.set(attachment.name, Math.min(current + (attachment.quantity || 1), 9999));
                    character.markModified('materialInventory');
                }
                else {
                    const current = character.pillInventory?.get(attachment.name) || 0;
                    character.pillInventory.set(attachment.name, Math.min(current + (attachment.quantity || 1), 9999));
                }
            }
            else if (attachment.type === 'item') {
                const currentQty = character.pillInventory?.get(attachment.name) || 0;
                character.pillInventory.set(attachment.name, Math.min(currentQty + (attachment.quantity || 1), 9999));
            }
            else if (attachment.type === 'skill') {
                const skillNames = Object.keys(game_1.ALL_SKILLS);
                // Derive base skill name: use itemId, or strip quality prefix from name
                let baseName = attachment.itemId || '';
                if (!baseName && attachment.quality && attachment.name?.startsWith(attachment.quality)) {
                    baseName = attachment.name.substring(attachment.quality.length);
                }
                if (!baseName)
                    baseName = attachment.name || '';
                const matchedName = skillNames.find(k => baseName === k || baseName.endsWith(k));
                if (matchedName) {
                    const skillId = skillNames.indexOf(matchedName) + 1;
                    let skill = await models_1.Skill.findOne({
                        characterId,
                        skillId,
                        rarity: attachment.quality,
                    });
                    if (skill) {
                        skill.quantity += attachment.quantity || 1;
                        await skill.save();
                    }
                    else {
                        skill = new models_1.Skill({
                            characterId,
                            skillId,
                            skillName: matchedName,
                            rarity: attachment.quality,
                            quantity: attachment.quantity || 1,
                        });
                        await skill.save();
                    }
                }
            }
            else if (attachment.type === 'pill') {
                const currentQty = character.pillInventory?.get(attachment.name) || 0;
                character.pillInventory.set(attachment.name, Math.min(currentQty + (attachment.quantity || 1), 9999));
            }
        }
        mail.isClaimed = true;
        mail.isRead = true;
        await mail.save();
        await character.save();
        await NotificationService_1.notificationService.pushMailNotification(characterId);
        return { claimed: true, attachments: mail.attachments };
    }
    /**
     * Claim all mail attachments at once
     */
    async claimAllMail(characterId) {
        const mails = await models_1.Mail.find({
            characterId,
            isClaimed: false,
            expiredAt: { $gt: new Date() },
        });
        if (mails.length === 0)
            return { claimedCount: 0, obtainedStones: 0 };
        let totalStones = 0;
        let claimedCount = 0;
        const skillNames = Object.keys(game_1.ALL_SKILLS);
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        // Check bag capacity
        const existingPillKeys = new Set(character.pillInventory?.keys() || []);
        const { usedCount: usedSlots, capacity: bagCapacity } = await BagService_1.bagService.getBagUsage(characterId);
        // Check if any mail has non-灵石 attachments
        const hasNonSpiritStone = mails.some(mail => mail.attachments.some((att) => !(att.name === '灵石' && att.type === 'material')));
        let newSlots = 0;
        for (const mail of mails) {
            for (const att of mail.attachments) {
                if (att.type === 'equipment') {
                    newSlots++;
                }
                else if (att.type === 'pill' || att.type === 'material' || att.type === 'item') {
                    if (att.name !== '灵石' && !existingPillKeys.has(att.name))
                        newSlots++;
                }
                else if (att.type === 'skill') {
                    newSlots++;
                }
            }
        }
        if (hasNonSpiritStone && (usedSlots >= bagCapacity || usedSlots + newSlots > bagCapacity)) {
            throw new middleware_1.AppError(5003, '背包已满，请先整理包裹');
        }
        const skillUpdates = [];
        for (const mail of mails) {
            for (const attachment of mail.attachments) {
                if (attachment.type === 'equipment' && attachment.itemData) {
                    const d = attachment.itemData;
                    const equip = new models_1.Equipment({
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
                }
                else if (attachment.type === 'material') {
                    if (attachment.name === '灵石') {
                        totalStones += attachment.quantity;
                    }
                    else if (attachment.name === '灵铁') {
                        character.carbon = Math.min((character.carbon || 0) + (attachment.quantity || 1), 9999);
                    }
                    else if (HERB_NAMES.has(attachment.name) || game_1.ENCHANT_MATERIAL_MAP[attachment.name]) {
                        const current = character.materialInventory?.get(attachment.name) || 0;
                        character.materialInventory.set(attachment.name, Math.min(current + (attachment.quantity || 1), 9999));
                    }
                    else {
                        const current = character.pillInventory?.get(attachment.name) || 0;
                        character.pillInventory.set(attachment.name, Math.min(current + (attachment.quantity || 1), 9999));
                    }
                }
                else if (attachment.type === 'item') {
                    const currentQty = character.pillInventory?.get(attachment.name) || 0;
                    character.pillInventory.set(attachment.name, Math.min(currentQty + (attachment.quantity || 1), 9999));
                }
                else if (attachment.type === 'skill') {
                    // Derive base skill name
                    let baseName = attachment.itemId || '';
                    if (!baseName && attachment.quality && attachment.name?.startsWith(attachment.quality)) {
                        baseName = attachment.name.substring(attachment.quality.length);
                    }
                    if (!baseName)
                        baseName = attachment.name || '';
                    const matchedName = skillNames.find(k => baseName === k || baseName.endsWith(k));
                    if (matchedName) {
                        const skillId = skillNames.indexOf(matchedName) + 1;
                        skillUpdates.push(models_1.Skill.findOneAndUpdate({ characterId, skillId, rarity: attachment.quality }, {
                            $inc: { quantity: attachment.quantity || 1 },
                            $setOnInsert: { skillName: matchedName },
                        }, { upsert: true, new: true }).then(() => { }).catch(err => console.error('[MailService] skill upsert error:', err)));
                    }
                }
                else if (attachment.type === 'pill') {
                    const currentQty = character.pillInventory?.get(attachment.name) || 0;
                    character.pillInventory.set(attachment.name, Math.min(currentQty + (attachment.quantity || 1), 9999));
                }
            }
            mail.isClaimed = true;
            mail.isRead = true;
            claimedCount++;
        }
        character.spiritStones += totalStones;
        await Promise.all([...mails.map(m => m.save()), character.save(), ...skillUpdates]);
        await NotificationService_1.notificationService.pushMailNotification(characterId);
        return { claimedCount, obtainedStones: totalStones };
    }
    /**
     * Delete a mail
     */
    async deleteMail(characterId, mailId) {
        const result = await models_1.Mail.deleteOne({
            _id: new mongoose_1.default.Types.ObjectId(mailId),
            characterId,
        });
        if (result.deletedCount === 0)
            throw new middleware_1.AppError(5001, '邮件不存在');
        await NotificationService_1.notificationService.pushMailNotification(characterId);
        return { deleted: true };
    }
    /**
     * Batch delete all read and claimed mails
     */
    async deleteReadMails(characterId) {
        const result = await models_1.Mail.deleteMany({
            characterId,
            isRead: true,
            $or: [
                { isClaimed: true },
                { $or: [{ attachments: { $exists: false } }, { attachments: { $size: 0 } }] },
            ],
        });
        await NotificationService_1.notificationService.pushMailNotification(characterId);
        return { deletedCount: result.deletedCount };
    }
    /**
     * Mark a single mail as read
     */
    async markMailRead(characterId, mailId) {
        const mail = await models_1.Mail.findOneAndUpdate({ _id: new mongoose_1.default.Types.ObjectId(mailId), characterId }, { isRead: true }, { new: true });
        if (!mail)
            throw new middleware_1.AppError(5001, '邮件不存在');
        await NotificationService_1.notificationService.pushMailNotification(characterId);
        return { success: true };
    }
    /**
     * Mark all unread mails as read
     */
    async markAllMailRead(characterId) {
        const result = await models_1.Mail.updateMany({ characterId, isRead: false }, { isRead: true });
        await NotificationService_1.notificationService.pushMailNotification(characterId);
        return { modifiedCount: result.modifiedCount };
    }
}
exports.MailService = MailService;
exports.mailService = new MailService();
//# sourceMappingURL=MailService.js.map