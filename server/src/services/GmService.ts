import mongoose from 'mongoose';
import { User, Character, ItemPrice, GmOrder, Mail, Equipment, Skill, Alchemy, Farm } from '../models';
import { AppError } from '../middleware';
import { hashPassword } from '../utils';
import {
  PILL_CONFIG, ITEM_TYPES, ALL_SKILLS, FARM_HERBS,
  ENCHANT_MATERIAL_MAP, PILL_QUALITIES, EQUIPMENT_SLOTS,
  SET_THEMES, EQUIPMENT_QUALITIES, SKILL_ID_MAP,
  ENCHANT_MATERIALS,
} from '../types/game';
import { getCardConfig } from './MonthlyCardService';

// ════════════════════════════════════════
// Helper: 品质索引 → 中文名
// ════════════════════════════════════════
const QUALITY_NAMES = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色'];

// ════════════════════════════════════════
// 所有可发放物品类型定义
// ════════════════════════════════════════
export const ITEM_CATEGORIES = {
  material: [
    { name: '灵石', defaultQuantity: 1000, unit: '个' },
    { name: '灵铁', defaultQuantity: 10, unit: '个' },
  ],
  currency: [
    { name: '仙玉', defaultQuantity: 100, unit: '个' },
    { name: '体力', defaultQuantity: 100, unit: '点' },
    { name: '天界令牌', defaultQuantity: 1, unit: '个' },
  ],
  pill: Object.keys(PILL_CONFIG).map(name => ({
    name,
    defaultQuantity: 1,
    quality: PILL_QUALITIES[name] !== undefined ? QUALITY_NAMES[PILL_QUALITIES[name] as number] || '白色' : '白色',
    unit: '颗',
  })),
  skill: Object.keys(ALL_SKILLS).map(name => ({
    name,
    defaultQuantity: 1,
    qualities: [...EQUIPMENT_QUALITIES],
    unit: '本',
  })),
  item: ITEM_TYPES.map(name => ({
    name,
    defaultQuantity: 1,
    unit: '个',
  })),
  herb: FARM_HERBS.map(h => ({
    name: h.name,
    defaultQuantity: 5,
    unit: '株',
  })),
  farm: [
    { name: '灵田地块', defaultQuantity: 1, unit: '块' },
  ],
  enchant: ENCHANT_MATERIALS.map(m => ({
    name: m.materialName,
    defaultQuantity: 1,
    unit: '个',
  })),
  card: [
    { name: '月卡', defaultQuantity: 1, unit: '张' },
    { name: '季卡', defaultQuantity: 1, unit: '张' },
    { name: '年卡', defaultQuantity: 1, unit: '张' },
  ],
  furnace: [
    { name: '炼丹炉', defaultQuantity: 1, unit: '个' },
  ],
};

export class GmService {
  // ════════════════════════════════════════
  // 玩家搜索
  // ════════════════════════════════════════
  async searchPlayer(query: string) {
    // 按角色名或用户名搜索
    const charRegex = new RegExp(query, 'i');
    const characters = await Character.find({ name: charRegex })
      .select('name userId realm realmLevel spiritStones jade currentHp maxHp totalPower cardType')
      .limit(20)
      .lean();

    if (characters.length === 0) return [];

    const userIds = characters.map(c => c.userId);
    const users = await User.find({ _id: { $in: userIds } })
      .select('username isBanned')
      .lean();
    const userMap = new Map(users.map(u => [u._id.toString(), u]));

    return characters.map(c => ({
      characterId: c._id,
      characterName: c.name,
      userId: c.userId,
      playerName: userMap.get(c.userId.toString())?.username || '未知',
      isBanned: userMap.get(c.userId.toString())?.isBanned || false,
      realm: c.realm,
      realmLevel: c.realmLevel,
      spiritStones: c.spiritStones,
      jade: c.jade,
      totalPower: c.totalPower,
      cardType: c.cardType,
    }));
  }

  // ════════════════════════════════════════
  // 玩家详细信息
  // ════════════════════════════════════════
  async getPlayerDetail(characterId: string) {
    const character = await Character.findById(characterId)
      .select('-adventureLog -adventureItems')
      .lean();
    if (!character) throw new AppError(2004, '角色不存在');

    const user = await User.findById(character.userId)
      .select('username role isBanned bannedReason bannedAt contact createdAt')
      .lean();

    // 统计订单
    const orderCount = await GmOrder.countDocuments({ characterId });
    const totalSpent = await GmOrder.aggregate([
      { $match: { characterId: new mongoose.Types.ObjectId(characterId), status: 'completed' } },
      { $group: { _id: null, total: { $sum: '$totalPrice' } } },
    ]);

    return {
      character,
      user,
      orderCount,
      totalSpent: totalSpent.length > 0 ? totalSpent[0].total : 0,
    };
  }

  // ════════════════════════════════════════
  // 封禁/解封
  // ════════════════════════════════════════
  async banPlayer(adminId: string, characterId: string, reason: string) {
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    const user = await User.findById(character.userId);
    if (!user) throw new AppError(1005, '用户不存在');
    if (user.role === 'admin') throw new AppError(1007, '不能封禁管理员');

    user.isBanned = true;
    user.bannedReason = reason || '违规操作';
    user.bannedAt = new Date();
    user.bannedBy = new mongoose.Types.ObjectId(adminId);
    await user.save();

    return { characterId, characterName: character.name, playerName: user.username, isBanned: true };
  }

  async resetPassword(adminId: string, characterId: string, newPassword: string) {
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    const user = await User.findById(character.userId);
    if (!user) throw new AppError(1005, '用户不存在');

    if (!newPassword || newPassword.length < 6 || newPassword.length > 20) {
      throw new AppError(1005, '新密码需要6-20位');
    }

    user.password = await hashPassword(newPassword);
    user.loginAttempts = 0;
    user.lockedUntil = null;
    await user.save();

    return { characterName: character.name, playerName: user.username };
  }

  async unbanPlayer(adminId: string, characterId: string) {
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    const user = await User.findById(character.userId);
    if (!user) throw new AppError(1005, '用户不存在');

    user.isBanned = false;
    user.bannedReason = '';
    user.bannedAt = null;
    user.bannedBy = null;
    await user.save();

    return { characterId, characterName: character.name, playerName: user.username, isBanned: false };
  }

  // ════════════════════════════════════════
  // 发送物品（直接到账）
  // ════════════════════════════════════════
  async sendItems(
    adminId: string,
    adminName: string,
    characterId: string,
    items: Array<{ type: string; name: string; quantity: number; quality?: string }>,
    note?: string,
  ) {
    const character = await Character.findById(characterId);
    if (!character) throw new AppError(2004, '角色不存在');

    const user = await User.findById(character.userId);
    if (!user) throw new AppError(1005, '用户不存在');
    if (user.isBanned) throw new AppError(1007, '该玩家已被封禁');

    // 计算总价
    let totalPrice = 0;
    const deliveryResults: any[] = [];

    for (const item of items) {
      const price = await this.getItemPrice(item.type, item.name, item.quality);
      const lineTotal = price * item.quantity;
      totalPrice += lineTotal;

      // 执行发放
      await this.deliverItem(character, item.type, item.name, item.quantity, item.quality);
      deliveryResults.push({ type: item.type, name: item.name, quantity: item.quantity, quality: item.quality, price: price, lineTotal });
    }

    await character.save();

    // 记录订单
    const order = new GmOrder({
      characterId: character._id,
      characterName: character.name,
      playerName: user.username,
      playerId: user._id,
      items: items.map((item, i) => ({
        type: item.type,
        name: item.name,
        quantity: item.quantity,
        quality: item.quality,
        price: deliveryResults[i]?.price || 0,
      })),
      totalPrice,
      currency: 'cny',
      status: 'completed',
      operator: new mongoose.Types.ObjectId(adminId),
      operatorName: adminName,
      note: note || '',
    });
    await order.save();

    return {
      orderId: order._id,
      characterName: character.name,
      playerName: user.username,
      items: deliveryResults,
      totalPrice,
    };
  }

  // ════════════════════════════════════════
  // 单个物品发放逻辑
  // ════════════════════════════════════════
  private async deliverItem(
    character: any,
    type: string,
    name: string,
    quantity: number,
    quality?: string,
  ) {
    switch (type) {
      case 'material': {
        if (name === '灵石') {
          character.spiritStones += quantity;
        } else if (name === '灵铁') {
          character.carbon = Math.min((character.carbon || 0) + quantity, 9999);
        }
        break;
      }
      case 'currency': {
        if (name === '仙玉') {
          character.jade = (character.jade || 0) + quantity;
        } else if (name === '体力') {
          character.stamina = Math.min((character.stamina || 0) + quantity, character.maxStamina || 200);
        } else if (name === '天界令牌') {
          character.heavenTokens = (character.heavenTokens || 0) + quantity;
        }
        break;
      }
      case 'pill': {
        const current = character.pillInventory?.get(name) || 0;
        character.pillInventory!.set(name, Math.min(current + quantity, 9999));
        character.markModified('pillInventory');
        break;
      }
      case 'skill': {
        const skillNames = Object.keys(ALL_SKILLS);
        const matchedName = skillNames.find(k => name === k);
        if (matchedName) {
          const skillId = SKILL_ID_MAP[matchedName] || (skillNames.indexOf(matchedName) + 1);
          const finalQuality = quality || '白色';
          let skill = await Skill.findOne({
            characterId: character._id,
            skillId,
            rarity: finalQuality,
          });
          if (skill) {
            skill.quantity += quantity;
            await skill.save();
          } else {
            skill = new Skill({
              characterId: character._id,
              skillId,
              skillName: matchedName,
              rarity: finalQuality,
              quantity,
            });
            await skill.save();
          }
        }
        break;
      }
      case 'item': {
        const current = character.pillInventory?.get(name) || 0;
        character.pillInventory!.set(name, Math.min(current + quantity, 9999));
        character.markModified('pillInventory');
        break;
      }
      case 'herb': {
        const current = character.materialInventory?.get(name) || 0;
        character.materialInventory!.set(name, Math.min(current + quantity, 9999));
        character.markModified('materialInventory');
        break;
      }
      case 'enchant': {
        const current = character.materialInventory?.get(name) || 0;
        character.materialInventory!.set(name, Math.min(current + quantity, 9999));
        character.markModified('materialInventory');
        break;
      }
      case 'card': {
        const cardTypeMap: Record<string, 'monthly' | 'quarterly' | 'yearly'> = {
          '月卡': 'monthly',
          '季卡': 'quarterly',
          '年卡': 'yearly',
        };
        const ct = cardTypeMap[name];
        if (ct) {
          // 直接发放月卡，不消耗仙玉
          const config = getCardConfig(ct);
          if (config) {
            // 复用购买逻辑但跳过仙玉检查
            // 这里直接操作角色字段
            const now = Date.now();
            if (character.cardType && character.cardType !== 'none' && character.monthlyCardExpiresAt) {
              // 已有卡 → 叠加天数
              const existingExpiry = character.monthlyCardExpiresAt.getTime();
              const newExpiry = Math.max(existingExpiry, now);
              character.monthlyCardExpiresAt = new Date(newExpiry + config.durationDays * 86400000 * quantity);
            } else {
              character.monthlyCardExpiresAt = new Date(now + config.durationDays * 86400000 * quantity);
            }
            character.cardType = ct;
            character.nameEffect = 'imperial-gold';
          }
        }
        break;
      }
      case 'furnace': {
        let alchemy = await Alchemy.findOne({ characterId: character._id });
        if (!alchemy) {
          // 首次发放：创建炼丹文档
          alchemy = new Alchemy({
            characterId: character._id,
            level: 1,
            exp: 0,
            furnaceCount: 0,
            furnaces: [],
          });
        }
        const startIdx = alchemy.furnaceCount || 0;
        for (let i = 0; i < quantity; i++) {
          alchemy.furnaces.push({
            index: startIdx + i,
            pillName: null,
            herbName: null,
            startedAt: null,
          });
        }
        alchemy.furnaceCount = startIdx + quantity;
        alchemy.markModified('furnaces');
        await alchemy.save();
        break;
      }
      case 'farm': {
        let farm = await Farm.findOne({ characterId: character._id });
        if (!farm) {
          // 首次发放：创建灵田文档
          farm = new Farm({
            characterId: character._id,
            level: 1,
            exp: 0,
            plotCount: 0,
            plots: [],
          });
        }
        const startIdx = farm.plotCount || 0;
        for (let i = 0; i < quantity; i++) {
          farm.plots.push({
            index: startIdx + i,
            herbId: null,
            plantedAt: null,
          });
        }
        farm.plotCount = startIdx + quantity;
        farm.markModified('plots');
        await farm.save();
        break;
      }
    }
  }

  // ════════════════════════════════════════
  // 物品定价
  // ════════════════════════════════════════
  async getItemPrice(itemType: string, itemName: string, quality?: string): Promise<number> {
    const entry = await ItemPrice.findOne({
      itemType,
      itemName,
      quality: quality || '',
      isActive: true,
    }).lean();
    return entry?.price || 0;
  }

  async setItemPrice(
    adminId: string,
    itemType: string,
    itemName: string,
    price: number,
    quality?: string,
    currency: 'jade' | 'cny' = 'cny',
  ) {
    const result = await ItemPrice.findOneAndUpdate(
      { itemType, itemName, quality: quality || '' },
      {
        itemType,
        itemName,
        quality: quality || '',
        price,
        currency,
        updatedBy: new mongoose.Types.ObjectId(adminId),
        isActive: true,
      },
      { upsert: true, new: true },
    );
    return result;
  }

  async getAllPrices() {
    const prices = await ItemPrice.find().sort({ itemType: 1, itemName: 1 }).lean();
    return prices;
  }

  async getPricesByType(itemType: string) {
    const prices = await ItemPrice.find({ itemType, isActive: true }).lean();
    return prices;
  }

  // ════════════════════════════════════════
  // 可发放物品列表（含价格）
  // ════════════════════════════════════════
  async getDeliverableItems() {
    const prices = await ItemPrice.find({ isActive: true }).lean();
    const priceMap = new Map<string, number>();
    for (const p of prices) {
      const key = `${p.itemType}:${p.itemName}:${p.quality || ''}`;
      priceMap.set(key, p.price);
    }

    const categories: Record<string, any[]> = {};
    for (const [catKey, items] of Object.entries(ITEM_CATEGORIES)) {
      categories[catKey] = items.map((item: any) => {
        const key = `${catKey}:${item.name}:`;
        const keyWithQuality = item.quality ? `${catKey}:${item.name}:${item.quality}` : key;
        return {
          ...item,
          price: priceMap.get(keyWithQuality) || priceMap.get(key) || 0,
        };
      });
    }
    return categories;
  }

  // ════════════════════════════════════════
  // 订单/销售统计
  // ════════════════════════════════════════
  async listOrders(page = 1, pageSize = 50, filter?: { characterName?: string; dateFrom?: string; dateTo?: string }) {
    const query: any = {};
    if (filter?.characterName) {
      query.characterName = new RegExp(filter.characterName, 'i');
    }
    if (filter?.dateFrom || filter?.dateTo) {
      query.createdAt = {};
      if (filter.dateFrom) query.createdAt.$gte = new Date(filter.dateFrom);
      if (filter.dateTo) query.createdAt.$lte = new Date(filter.dateTo);
    }

    const skip = (page - 1) * pageSize;
    const [items, total] = await Promise.all([
      GmOrder.find(query).sort({ createdAt: -1 }).skip(skip).limit(pageSize).lean(),
      GmOrder.countDocuments(query),
    ]);
    return { items, total, page, pageSize };
  }

  async getSalesStats(dateFrom?: string, dateTo?: string) {
    const match: any = { status: 'completed' };
    if (dateFrom || dateTo) {
      match.createdAt = {};
      if (dateFrom) match.createdAt.$gte = new Date(dateFrom);
      if (dateTo) match.createdAt.$lte = new Date(dateTo);
    }

    const [totalRevenue, itemStats, dailyStats, recentOrders] = await Promise.all([
      GmOrder.aggregate([
        { $match: match },
        { $group: { _id: null, total: { $sum: '$totalPrice' }, count: { $sum: 1 } } },
      ]),
      GmOrder.aggregate([
        { $match: match },
        { $unwind: '$items' },
        { $group: { _id: { name: '$items.name', type: '$items.type' }, quantity: { $sum: '$items.quantity' }, revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } } } },
        { $sort: { revenue: -1 } },
        { $limit: 20 },
      ]),
      GmOrder.aggregate([
        { $match: { ...match, createdAt: { $gte: dateFrom ? new Date(dateFrom) : new Date(Date.now() - 30 * 86400000) } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            revenue: { $sum: '$totalPrice' },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      GmOrder.find(match).sort({ createdAt: -1 }).limit(20).lean(),
    ]);

    return {
      totalRevenue: totalRevenue[0]?.total || 0,
      totalOrders: totalRevenue[0]?.count || 0,
      topItems: itemStats,
      dailyStats,
      recentOrders,
    };
  }
}

export const gmService = new GmService();
