import { getRedis } from '../config/redis';
import { Character, Mail, TreasureRecord } from '../models';
import { AppError } from '../middleware';
import { ALL_SKILLS, PILL_CONFIG } from '../types/game';
import { randomInt } from '../utils';
import { getIO } from '../socket';
import { notificationService } from './NotificationService';
import mongoose from 'mongoose';

const JOIN_SCRIPT = `
  local data = redis.call('GET', KEYS[1])
  if not data then return {0, 0} end
  local item = cjson.decode(data)
  local participants = item.participants
  for i, v in ipairs(participants) do
    if v == ARGV[1] then
      return {2, #participants}
    end
  end
  participants[#participants + 1] = ARGV[1]
  item.participants = participants
  redis.call('SET', KEYS[1], cjson.encode(item), 'KEEPTTL')
  return {1, #participants}
`;

interface TreasureItem {
  id: string;
  name: string;
  type: 'skill' | 'pill';
  quality?: string;
  participants: string[];
  displayName?: string;
  endTime: number;        // 本轮结束时间戳，前端据此倒计时
}

const PILL_QUALITIES: Record<string, string> = {
  '疏经丹': '白色', '活血丹': '白色',
  '攻法丹': '绿色', '防法丹': '绿色', '金鼎丹': '绿色',
  '辟邪丹': '蓝色', '体力丹': '蓝色',
  '龙涎丹': '紫色', '突破丹': '紫色',
  '云虚丹': '金色', '浩元丹': '金色',
  '玄清丹': '红色', '涅槃丹': '红色',
  '混元丹': '彩色', '鸿蒙丹': '彩色',
};

export class TreasureService {
  private redisKey = 'treasure:current';

  async getCurrentItem(characterId?: mongoose.Types.ObjectId): Promise<TreasureItem & { hasJoined: boolean } | { closed: true; endTime: number }> {
    const redis = getRedis();

    // 休市期
    const closedTTL = await redis.ttl('treasure:closed');
    if (closedTTL > 0) {
      return { closed: true, endTime: Date.now() + closedTTL * 1000 };
    }

    const data = await redis.get(this.redisKey);

    if (data) {
      const item = JSON.parse(data) as TreasureItem;

      // 本轮已过期 → 当场开奖，换下一轮
      if (Date.now() >= item.endTime) {
        await this.tryDrawAndReplace(item);
        // 递归调用，返回新轮或休市状态
        return this.getCurrentItem(characterId);
      }

      return {
        ...item,
        endTime: item.endTime,
        hasJoined: characterId ? item.participants.includes(characterId.toString()) : false,
      };
    }

    // 无数据 → 生成第一轮
    const item = this.createRound();
    await redis.set(this.redisKey, JSON.stringify(item), 'EX', 600);
    return { ...item, hasJoined: false };
  }

  async joinTreasure(characterId: mongoose.Types.ObjectId) {
    const redis = getRedis();

    const closed = await redis.exists('treasure:closed');
    if (closed) throw new AppError(7004, '灵宝阁当前休市中，请稍后再来');

    const result = await redis.eval(
      JOIN_SCRIPT, 1, this.redisKey, characterId.toString(),
    ) as [number, number];

    const [status, totalParticipants] = result;

    if (status === 0) throw new AppError(7003, '当前没有可夺宝的物品');

    if (status === 1) {
      try { getIO().emit('treasure:participantUpdate', { count: totalParticipants }); } catch { /* ignore */ }
    }

    return { joined: true, totalParticipants, winChance: 1 / Math.max(1, totalParticipants) };
  }

  /** 尝试开奖（并发安全：SET NX 锁） */
  private async tryDrawAndReplace(expiredItem: TreasureItem) {
    const redis = getRedis();
    const lockKey = 'treasure:drawing';

    // 抢锁，防止多人同时开奖
    const locked = await redis.set(lockKey, '1', 'EX', 10, 'NX');
    if (!locked) return;

    try {
      // 二次确认：当前数据没有被别人换掉
      const current = await redis.get(this.redisKey);
      if (!current) return;
      const item = JSON.parse(current) as TreasureItem;
      if (item.id !== expiredItem.id) return;

      // === 正式开奖 ===
      if (expiredItem.participants.length === 0) {
        try {
          getIO().emit('chat:message', {
            channel: 'world', from: '系统',
            content: `灵宝阁本期宝物 ${expiredItem.name} 无人参与，休市1分钟后刷新新宝物！`,
            time: new Date().toISOString(),
            segments: [
              { text: '灵宝阁本期宝物 ' },
              { text: expiredItem.name, color: expiredItem.quality || undefined },
              { text: ' 无人参与，休市1分钟后刷新新宝物！' },
            ],
          });
        } catch { /* ignore */ }
      } else {
        await this.awardWinner(expiredItem);
      }

      // 休市 60s，清除旧数据
      await redis.set('treasure:closed', '1', 'EX', 60);
      await redis.del(this.redisKey);
    } finally {
      await redis.del(lockKey);
    }
  }

  /** 抽奖 + 发奖邮件 + 世界公告 + 记录 */
  private async awardWinner(item: TreasureItem) {
    const winnerIndex = randomInt(0, item.participants.length - 1);
    const winnerId = item.participants[winnerIndex];
    const winnerOid = new mongoose.Types.ObjectId(winnerId);
    const character = await Character.findById(winnerOid).catch(() => null);
    const winnerName = character?.name || '未知修士';

    // 发邮件
    try {
      const mail = new Mail({
        characterId: winnerOid, sender: '灵宝阁',
        title: '灵宝阁夺宝奖励',
        content: `恭喜你在灵宝阁夺宝中获得 ${item.name}！`,
        attachments: [{
          type: item.type,
          itemId: item.name,
          name: item.name,
          quantity: 1,
          quality: item.quality,
        }],
        expiredAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });
      await mail.save();
      notificationService.pushMailNotification(winnerOid).catch(() => {});
    } catch (e) { console.error('[Treasure] Mail error:', e); }

    // 世界公告
    try {
      getIO().emit('chat:message', {
        channel: 'world', from: '系统',
        content: `恭喜 ${winnerName} 在灵宝阁夺宝成功，获得 ${item.name}！`,
        time: new Date().toISOString(),
        segments: [
          { text: `恭喜 ${winnerName} 在灵宝阁夺宝成功，获得 ` },
          { text: item.name, color: item.quality || undefined },
          { text: '！' },
        ],
      });
    } catch { /* ignore */ }

    // 记录
    try {
      await TreasureRecord.create({
        winnerName, winnerAvatar: character?.avatar || null, winnerId: winnerOid,
        itemName: item.name, itemType: item.type, quality: item.quality || null,
        totalParticipants: item.participants.length, drawnAt: new Date(),
      });
      try { getIO().emit('treasure:newRecord', { timestamp: Date.now() }); } catch { /* ignore */ }
    } catch { /* ignore */ }

    try { getIO().emit('treasure:roundEnded', { timestamp: Date.now() }); } catch { /* ignore */ }
  }

  /** 生成一轮新宝物 */
  private createRound(): TreasureItem {
    const type: 'skill' | 'pill' = Math.random() < 0.5 ? 'skill' : 'pill';
    const qualities = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色'];
    const endTime = Date.now() + 300000; // 5 分钟后结束

    if (type === 'skill') {
      const names = Object.keys(ALL_SKILLS);
      const name = names[randomInt(0, names.length - 1)];
      const quality = qualities[randomInt(0, 2)];
      return { id: `skill_${Date.now()}`, name, displayName: `${quality}${name}`, type: 'skill', quality, participants: [], endTime };
    }

    const allowedQualities = ['白色', '绿色', '蓝色'];
    const q = allowedQualities[randomInt(0, allowedQualities.length - 1)];
    const pills = Object.entries(PILL_QUALITIES).filter(([_, ql]) => ql === q).map(([n]) => n);
    const name = pills[randomInt(0, pills.length - 1)];
    return { id: `pill_${Date.now()}`, name, type: 'pill', quality: q, participants: [], endTime };
  }

  getPool() {
    const skills = Object.entries(ALL_SKILLS).map(([n, c]) => ({ name: n, type: c.type === 'active' ? '主动' : '被动' }));
    const allowed = new Set(['白色', '绿色', '蓝色']);
    const pills = Object.entries(PILL_CONFIG)
      .filter(([n]) => allowed.has(PILL_QUALITIES[n] || '白色'))
      .map(([n, c]) => ({ name: n, description: c.description, type: c.type, quality: PILL_QUALITIES[n] || '白色' }));
    return { skills, pills, qualityRange: { min: '白色', max: '蓝色' } };
  }

  async getRecords() {
    const records = await TreasureRecord.find().sort({ drawnAt: -1 }).limit(10).lean();
    return records.map(r => ({
      winnerName: r.winnerName, winnerAvatar: r.winnerAvatar,
      itemName: r.itemName, itemType: r.itemType, quality: r.quality,
      time: (r.drawnAt || r.createdAt).toISOString(),
      totalParticipants: r.totalParticipants,
    }));
  }
}

export const treasureService = new TreasureService();
