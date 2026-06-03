"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.treasureService = exports.TreasureService = void 0;
const redis_1 = require("../config/redis");
const models_1 = require("../models");
const middleware_1 = require("../middleware");
const game_1 = require("../types/game");
const utils_1 = require("../utils");
const socket_1 = require("../socket");
const mongoose_1 = __importDefault(require("mongoose"));
// Pill quality mapping (mirrors client-side PILL_QUALITIES)
const PILL_QUALITIES = {
    '疏经丹': '白色',
    '活血丹': '白色',
    '攻法丹': '绿色',
    '防法丹': '绿色',
    '金鼎丹': '绿色',
    '辟邪丹': '蓝色',
    '体力丹': '蓝色',
    '龙涎丹': '紫色',
    '突破丹': '紫色',
    '云虚丹': '金色',
    '浩元丹': '金色',
    '玄清丹': '红色',
    '混元丹': '彩色',
};
// Weighted probability for pill quality in treasure pool
// Rare qualities have much lower chance of appearing
const PILL_QUALITY_WEIGHTS = [
    { quality: '白色', weight: 35 },
    { quality: '绿色', weight: 30 },
    { quality: '蓝色', weight: 18 },
    { quality: '紫色', weight: 10 },
    { quality: '金色', weight: 5 },
    { quality: '红色', weight: 1.5 },
    { quality: '彩色', weight: 0.5 },
];
class TreasureService {
    getRedisKey() {
        return 'treasure:current';
    }
    /**
     * Get current treasure item
     */
    async getCurrentItem(characterId) {
        const redis = (0, redis_1.getRedis)();
        const data = await redis.get(this.getRedisKey());
        if (data) {
            const item = JSON.parse(data);
            const ttl = await redis.ttl(this.getRedisKey());
            const endTime = Date.now() + (ttl > 0 ? ttl : 0) * 1000;
            const hasJoined = characterId ? item.participants.includes(characterId.toString()) : false;
            return { ...item, endTime, hasJoined };
        }
        // Generate a new item if none exists
        const item = this.generateTreasureItem();
        await redis.set(this.getRedisKey(), JSON.stringify(item), 'EX', 300); // 5 minutes
        return { ...item, endTime: Date.now() + 300000, hasJoined: false };
    }
    /**
     * Join treasure contest
     */
    async joinTreasure(characterId) {
        const today = new Date().toISOString().split('T')[0];
        let dailyRecord = await models_1.DailyRecord.findOne({ characterId, date: today });
        if (!dailyRecord) {
            dailyRecord = new models_1.DailyRecord({ characterId, date: today });
        }
        if (dailyRecord.treasureChallenges >= 10) {
            throw new middleware_1.AppError(7001, '今日夺宝次数已达上限');
        }
        // Check stamina
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        if (character.stamina < 1)
            throw new middleware_1.AppError(7002, '体力不足');
        const redis = (0, redis_1.getRedis)();
        const data = await redis.get(this.getRedisKey());
        if (!data)
            throw new middleware_1.AppError(7003, '当前没有可夺宝的物品');
        const item = JSON.parse(data);
        // Add participant if not already in
        const charIdStr = characterId.toString();
        const alreadyJoined = item.participants.includes(charIdStr);
        if (!alreadyJoined) {
            item.participants.push(charIdStr);
            await redis.set(this.getRedisKey(), JSON.stringify(item), 'EX', 300);
            // Deduct stamina only when first joining this round
            character.stamina -= 1;
            dailyRecord.treasureChallenges += 1;
            await character.save();
            await dailyRecord.save();
        }
        const totalParticipants = item.participants.length;
        const winChance = 1 / totalParticipants;
        return {
            joined: true,
            totalParticipants,
            winChance,
        };
    }
    /**
     * Auto draw winner - called by cron job every 5 minutes
     * Returns null if no participants, otherwise awards the item
     */
    async autoDrawWinner() {
        const redis = (0, redis_1.getRedis)();
        const data = await redis.get(this.getRedisKey());
        if (!data) {
            // Generate next item even if no one joined
            const newItem = this.generateTreasureItem();
            await redis.set(this.getRedisKey(), JSON.stringify(newItem), 'EX', 300);
            return null;
        }
        const item = JSON.parse(data);
        // Generate the next item immediately (so next get won't race)
        const nextItem = this.generateTreasureItem();
        await redis.set(this.getRedisKey(), JSON.stringify(nextItem), 'EX', 300);
        if (item.participants.length === 0) {
            // No participants, broadcast that no one won
            try {
                const io = (0, socket_1.getIO)();
                io.emit('chat:message', {
                    channel: 'world',
                    from: '系统',
                    content: `灵宝阁本期宝物 ${item.name} 无人参与，已刷新新宝物！`,
                    time: new Date().toISOString(),
                });
            }
            catch { /* ignore */ }
            return null;
        }
        // Pick random winner
        const winnerIndex = (0, utils_1.randomInt)(0, item.participants.length - 1);
        const winnerId = item.participants[winnerIndex];
        // Award the item to the winner via mail
        try {
            const winnerObjectId = new mongoose_1.default.Types.ObjectId(winnerId);
            const character = await models_1.Character.findById(winnerObjectId);
            const winnerName = character?.name || '未知修士';
            // Send the item based on type
            if (item.type === 'pill') {
                // Add pill to inventory
                if (character) {
                    const currentQty = character.pillInventory?.get(item.name) || 0;
                    character.pillInventory.set(item.name, currentQty + 1);
                    await character.save();
                }
            }
            else if (item.type === 'skill') {
                // item.name is the base skill name, item.displayName has quality prefix for display
                const displayName = item.displayName || `${item.quality || ''}${item.name}`;
                const mail = new models_1.Mail({
                    characterId: winnerObjectId,
                    sender: '灵宝阁',
                    title: '灵宝阁夺宝奖励',
                    content: `恭喜你在灵宝阁夺宝中获得 ${displayName}！`,
                    attachments: [{
                            type: 'skill',
                            itemId: item.name, // base name
                            name: displayName,
                            quantity: 1,
                            quality: item.quality,
                        }],
                    expiredAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                });
                await mail.save();
            }
            // Broadcast winner announcement
            try {
                const io = (0, socket_1.getIO)();
                const displayName = item.displayName || item.name;
                const content = `恭喜 ${winnerName} 在灵宝阁夺宝成功，获得 ${displayName}！`;
                io.emit('chat:message', {
                    channel: 'world',
                    from: '系统',
                    content,
                    time: new Date().toISOString(),
                    segments: [
                        { text: `恭喜 ${winnerName} 在灵宝阁夺宝成功，获得 ` },
                        { text: displayName, color: item.quality || undefined },
                        { text: '！' },
                    ],
                });
            }
            catch { /* ignore */ }
            // Save snatch record to Redis list (keep last 10)
            try {
                const record = {
                    winnerName,
                    itemName: item.name,
                    itemType: item.type,
                    quality: item.quality || null,
                    time: new Date().toISOString(),
                    totalParticipants: item.participants.length,
                };
                const recordKey = 'treasure:records';
                await redis.lpush(recordKey, JSON.stringify(record));
                await redis.ltrim(recordKey, 0, 9);
            }
            catch { /* ignore */ }
            return {
                winnerId,
                winnerName,
                item,
                totalParticipants: item.participants.length,
            };
        }
        catch (error) {
            console.error('[Treasure] Draw winner error:', error);
            return null;
        }
    }
    /**
     * Generate a random treasure item
     */
    generateTreasureItem() {
        const type = Math.random() < 0.5 ? 'skill' : 'pill';
        const qualities = ['白色', '绿色', '蓝色', '紫色', '金色', '红色', '彩色'];
        if (type === 'skill') {
            const skillNames = Object.keys(game_1.ALL_SKILLS);
            const name = skillNames[(0, utils_1.randomInt)(0, skillNames.length - 1)];
            const quality = qualities[(0, utils_1.randomInt)(0, 2)]; // White to Blue
            return {
                id: `skill_${Date.now()}`,
                name, // base name, no quality prefix
                displayName: `${quality}${name}`,
                type: 'skill',
                quality,
                participants: [],
            };
        }
        else {
            // Weighted quality selection: rare qualities have lower probability
            const totalWeight = PILL_QUALITY_WEIGHTS.reduce((s, q) => s + q.weight, 0);
            let roll = Math.random() * totalWeight;
            let selectedQuality = PILL_QUALITY_WEIGHTS[0].quality;
            for (const qw of PILL_QUALITY_WEIGHTS) {
                roll -= qw.weight;
                if (roll <= 0) {
                    selectedQuality = qw.quality;
                    break;
                }
            }
            // Pick a random pill of the selected quality
            const qualityPills = Object.entries(PILL_QUALITIES)
                .filter(([_, q]) => q === selectedQuality)
                .map(([name]) => name);
            const name = qualityPills[(0, utils_1.randomInt)(0, qualityPills.length - 1)];
            return {
                id: `pill_${Date.now()}`,
                name,
                type: 'pill',
                quality: selectedQuality,
                participants: [],
            };
        }
    }
    /**
     * Get treasure pool — all possible items that can appear
     */
    getPool() {
        const skills = Object.entries(game_1.ALL_SKILLS).map(([name, config]) => ({
            name,
            type: config.type === 'active' ? '主动' : '被动',
        }));
        const ALLOWED_QUALITIES = new Set(['白色', '绿色', '蓝色']);
        const pills = Object.entries(game_1.PILL_CONFIG)
            .filter(([name]) => ALLOWED_QUALITIES.has(PILL_QUALITIES[name] || '白色'))
            .map(([name, config]) => ({
            name,
            description: config.description,
            type: config.type,
            quality: PILL_QUALITIES[name] || '白色',
        }));
        return {
            skills,
            pills,
            qualityRange: { min: '白色', max: '蓝色' },
        };
    }
    /**
     * Get snatch records (last 10)
     */
    async getRecords() {
        const redis = (0, redis_1.getRedis)();
        const recordKey = 'treasure:records';
        const records = await redis.lrange(recordKey, 0, 9);
        return records.map((r) => JSON.parse(r));
    }
}
exports.TreasureService = TreasureService;
exports.treasureService = new TreasureService();
