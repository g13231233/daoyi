"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.adventureService = exports.AdventureService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const models_1 = require("../models");
const middleware_1 = require("../middleware");
const socket_1 = require("../socket");
const utils_1 = require("../utils");
const game_1 = require("../types/game");
const MailService_1 = require("./MailService");
const redis_1 = require("../config/redis");
const EVENT_TYPES = [
    // 奇遇
    { id: '前辈遗宝', category: '奇遇', name: '前辈遗宝', weight: 8,
        locations: ['青木林', '幽谷深处', '落日崖', '飞瀑洞', '古战场', '荒山野径'],
        descriptions: [
            '行至 {location}，见一石洞隐于飞瀑之后，入内发现一具枯骨端坐蒲团之上，身侧有一枚储物戒指出尘不染。想必是某位前辈坐化于此，遗物留待有缘。',
            '于 {location} 古树下察觉灵气异常，掘地三尺得一玉匣，上书「赠有缘人」四字。开启霎时霞光满室，内藏珍物。',
        ] },
    { id: '洞天福地', category: '奇遇', name: '洞天福地', weight: 5,
        locations: ['云雾山', '翠微谷', '青崖涧', '天池峰', '隐龙潭'],
        descriptions: [
            '云雾缭绕间误入一处洞天福地，此地灵气浓郁如水，草木皆泛灵光。心中大喜，连忙盘膝吸纳这充沛灵气。',
            '循着溪流而上，忽见豁然开朗，竟是藏于群山之中的灵脉汇聚之地。空气中灵气稠密如雾，深吸一口便觉神清气爽。',
        ] },
    { id: '天降机缘', category: '奇遇', name: '天降机缘', weight: 3,
        locations: ['山坳', '青石台', '古树之巅', '断崖边', '荒原'],
        descriptions: [
            '一道流光自天际划过，坠落于前方山坳。赶去查看，竟是一块天外陨铁，通体流溢彩光，绝非凡品。',
            '晴空万里忽起风雷，一道金光自九霄落下，正中身前青石。青石碎裂处露出一卷古帛，气息苍茫悠远。',
        ] },
    { id: '灵兽赠宝', category: '奇遇', name: '灵兽赠宝', weight: 2,
        locations: ['密林深处', '溪涧之畔', '幽谷之中', '月华坡', '翠竹林'],
        descriptions: [
            '林中听闻悲鸣之声，寻声而去见一只白狐被藤蔓所困。出手相救后，白狐衔来一枚灵果置于你面前，点头三下后化作流光离去。',
            '路过溪涧时见一头幼鹿被妖兽围攻，出手驱退后，幼鹿引你至一处隐秘洞穴，内藏前辈遗珍。',
        ] },
    // 战斗
    { id: '击败妖兽', category: '战斗', name: '击败妖兽', weight: 10,
        locations: ['密林深处', '乱石岗', '幽暗峡谷', '废弃洞府', '荒山野岭'],
        descriptions: [
            '行至 {location}，忽闻腥风扑面，一头 {monster} 从暗处扑出。激战数十回合后终将其斩于剑下，在巢穴中发现了一些战利品。',
            '夜宿 {location} 时被窸窣声惊醒，原是 {monster} 趁夜偷袭。反手一剑将其击毙，搜得身上携带之物。',
        ] },
    { id: '驱退魔修', category: '战斗', name: '驱退魔修', weight: 5,
        locations: ['古道边', '废弃驿站', '山间小路', '破庙中', '密林深处'],
        descriptions: [
            '前方传来打斗声，走近一看是一名魔修正要残害无辜凡人。出手将其击退后，凡人感激涕零，将其珍藏之物赠予恩公。',
            '在 {location} 偶遇一名行迹诡秘的魔修，对方察觉你后竟抢先出手。将其击退后从他遗落的包裹中发现不少好东西。',
        ] },
    // 机缘
    { id: '采摘灵药', category: '机缘', name: '采摘灵药', weight: 12,
        locations: ['悬崖绝壁', '幽谷深处', '古木之下', '溪涧之畔', '云雾山巅'],
        descriptions: [
            '在 {location} 的崖壁上发现一株 {herb}，历经风霜已有百年药龄。小心翼翼地将其采下，妥善收好。',
            '雨后的 {location} 空气中弥漫着泥土清香，在一片腐木旁发现了 {herb}，长势喜人。',
        ] },
    { id: '发现矿脉', category: '机缘', name: '发现矿脉', weight: 6,
        locations: ['山体断崖', '废弃矿洞', '地裂峡谷', '河床之下', '荒山野岭'],
        descriptions: [
            '在山体崩塌的断面处看到闪烁的光点，走近细察发现是一条小型灵石矿脉！连忙开采了一番。',
            '路过一处废弃矿洞，本不抱期望，深入后发现仍有残余灵矿未被采尽，收获颇丰。',
        ] },
    { id: '灵泉洗礼', category: '机缘', name: '灵泉洗礼', weight: 4,
        locations: ['云雾山', '翠微谷', '青崖涧', '天池峰', '隐龙潭'],
        descriptions: [
            '在 {location} 发现一眼灵泉，泉水碧透如玉，散发着氤氲灵气。脱去外袍浸入泉中，顿觉四肢百骸被灵气洗刷，舒畅难言。',
            '循着水声找到一处隐藏的灵泉瀑布，飞泻而下的泉水蕴含浓郁的灵气。在泉眼处打坐片刻，修为大有进益。',
        ] },
    // 社交
    { id: '散修论道', category: '社交', name: '散修论道', weight: 10,
        locations: ['路边茶摊', '山间凉亭', '渡口', '石桥之上', '古道旁'],
        descriptions: [
            '在路边茶摊歇脚时，一位 {realm} 散修主动搭话。二人从天地大道聊到修炼心得，虽观点不同却也互有启发。',
            '山间凉亭中偶遇一位 {realm} 道友，正对着一盘残局沉思。上前攀谈后相谈甚欢，交流了各自的心得体会。',
        ] },
    { id: '前辈指点', category: '社交', name: '前辈指点', weight: 6,
        locations: ['山间古道', '云雾缭绕的山巅', '古渡口岸边', '石桥之上'],
        descriptions: [
            '在 {location} 偶遇一位仙风道骨的老者。老者一眼看穿你的修为，微笑道：「小友根骨不错，可惜方法有误。」随后指点了几句修炼要诀，令你茅塞顿开。',
            '一位神秘修士拦住你的去路，你正要戒备，对方却扔来一本古籍：「此法与你有缘，好生研习。」转身便消失在云雾中。',
        ] },
    { id: '秘境入口', category: '社交', name: '秘境入口', weight: 3,
        locations: ['集镇集市', '山间古道', '破旧道观', '古树之下', '溪涧源头'],
        descriptions: [
            '在一处集市中听闻附近有一秘境即将开启的消息。多方打探后确定了位置，前往一看，果然感应到空间波动。',
            '一位醉醺醺的老道拉住你，说「我看你骨骼清奇，告诉你个秘密」——原来附近山中藏着一处古修洞府，禁制已经松动。',
        ] },
    // 收获
    { id: '意外之财', category: '收获', name: '意外之财', weight: 8,
        locations: ['路边草丛', '老榕树下', '石缝之间', '古井旁', '荒废庭院'],
        descriptions: [
            '路边草丛中踢到一个硬物，拨开一看是个鼓鼓囊囊的布袋——不知是哪位粗心道友遗落的灵石袋。',
            '在一棵老榕树的树洞里发现了一小袋灵石，上面覆满了灰尘，显然已经存放了很久。',
        ] },
    { id: '交易买卖', category: '收获', name: '交易买卖', weight: 5,
        locations: ['路边', '渡口', '小镇集市', '山神庙前', '凉亭中'],
        descriptions: [
            '路遇一位云游商人，摊位上杂七杂八摆满了各种物件。商人目光精明，笑着招呼：「道友看看可有中意的？价钱好商量。」',
            '在渡口遇到一位急于出手的修士，声称急需灵石，愿意低价出售几件随身之物。',
        ] },
    // 空手
    { id: '一无所获', category: '空手', name: '一无所获', weight: 8,
        locations: ['荒山野岭', '密林深处', '乱石坡', '枯木林', '野草丛'],
        descriptions: [
            '翻过几座山头，除了寻常草木外一无所获。虽有些失望，但权当锻炼脚力。',
            '在 {location} 转了大半天，只见到几只野兔和一片荒芜。今日运气不佳，空手而归。',
        ] },
    { id: '迷路', category: '空手', name: '迷路', weight: 3,
        locations: ['迷阵山林', '沼泽地带', '迷雾谷', '盘蛇岭', '枯木林'],
        descriptions: [
            '不知何时走入一片迷阵般的山林，四周景象如出一辙。绕了大半天才找到出路，白白耗费了不少时间。',
            '本想抄近路，结果误入沼泽地带，费了好大功夫才脱身。衣袍沾满污泥，狼狈不堪。',
        ] },
    { id: '虚惊一场', category: '空手', name: '虚惊一场', weight: 2,
        locations: ['山壁前', '幽谷中', '废弃建筑旁', '古墓入口', '石窟前'],
        descriptions: [
            '远处山壁上闪烁着奇异的光，兴奋地赶过去，却发现是某种会发光的苔藓。空欢喜一场。',
            '隐约听到前方有金铁交击之声，以为有宝物出世。小心靠近后才发现是两伙人在争斗，赶紧悄悄退走。',
        ] },
];
const MONSTERS = ['青风狼', '铁背熊', '幽冥豹', '赤焰蛇', '石甲蝎', '噬金鼠'];
const HERBS = ['千年灵芝', '血玉参', '凝露草', '紫纹花', '龙须藤', '菩提子'];
const REALM_NAMES = ['练气', '筑基', '金丹', '元婴', '化神'];
const TWELVE_PERIODS = [
    { hour: 23, label: '子时' }, { hour: 1, label: '丑时' }, { hour: 3, label: '寅时' },
    { hour: 5, label: '卯时' }, { hour: 7, label: '辰时' }, { hour: 9, label: '巳时' },
    { hour: 11, label: '午时' }, { hour: 13, label: '未时' }, { hour: 15, label: '申时' },
    { hour: 17, label: '酉时' }, { hour: 19, label: '戌时' }, { hour: 21, label: '亥时' },
];
function getTimeLabel() {
    const h = new Date().getHours();
    for (let i = TWELVE_PERIODS.length - 1; i >= 0; i--) {
        const tl = TWELVE_PERIODS[i];
        if (tl.hour === 23) {
            if (h >= 23 || h < 1)
                return tl.label;
        }
        else {
            const next = TWELVE_PERIODS[i + 1] || TWELVE_PERIODS[0];
            const endH = next.hour <= tl.hour ? next.hour + 24 : next.hour;
            const curH = h < tl.hour ? h + 24 : h;
            if (curH >= tl.hour && curH < endH)
                return tl.label;
        }
    }
    return '子时';
}
const REALM_REWARD_MAP = {
    '练气': { equipQualities: ['白色', '绿色', '蓝色'], stoneRange: [50, 500], expRange: [50, 500] },
    '筑基': { equipQualities: ['白色', '绿色', '蓝色', '紫色'], stoneRange: [100, 1000], expRange: [100, 1000] },
    '金丹': { equipQualities: ['绿色', '蓝色', '紫色', '金色'], stoneRange: [200, 2000], expRange: [200, 2000] },
    '元婴': { equipQualities: ['蓝色', '紫色', '金色'], stoneRange: [300, 3000], expRange: [300, 3000] },
    '化神': { equipQualities: ['蓝色', '紫色', '金色', '红色'], stoneRange: [500, 5000], expRange: [500, 5000] },
};
function getRealmRewardRange(realm) {
    // Default: fallback for higher realms
    return REALM_REWARD_MAP[realm] || {
        equipQualities: ['紫色', '金色', '红色', '彩色'],
        stoneRange: [1000, 8000],
        expRange: [1000, 10000],
    };
}
function pickRandom(arr) {
    return arr[(0, utils_1.randomInt)(0, arr.length - 1)];
}
function formatDescription(template, replacements) {
    let result = template;
    for (const [key, value] of Object.entries(replacements)) {
        result = result.replace(`{${key}}`, value);
    }
    return result;
}
class AdventureService {
    // Track active adventure timeout IDs per characterId (string)
    adventureTimers = new Map();
    /**
     * Start adventuring
     */
    async startAdventure(userId) {
        const character = await models_1.Character.findOne({ userId: new mongoose_1.default.Types.ObjectId(userId) });
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        if (character.isCultivating) {
            throw new middleware_1.AppError(3005, '正在修炼中，请先止息');
        }
        if (character.isAdventuring) {
            throw new middleware_1.AppError(3006, '已在历练中');
        }
        character.isAdventuring = true;
        character.adventureStartedAt = new Date();
        character.adventureItems = [];
        character.adventureLog = [];
        await character.save();
        // Schedule first event
        this.scheduleNextEvent(character._id.toString());
        return { isAdventuring: true };
    }
    /**
     * End adventuring manually — items go to bag
     */
    async endAdventure(userId) {
        const character = await models_1.Character.findOne({ userId: new mongoose_1.default.Types.ObjectId(userId) });
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        if (!character.isAdventuring)
            throw new middleware_1.AppError(3007, '未在历练中');
        // Cancel pending timer
        this.cancelTimer(character._id.toString());
        // Validate at least 60 seconds of adventure
        const elapsed = character.adventureStartedAt
            ? Math.floor((Date.now() - character.adventureStartedAt.getTime()) / 1000)
            : 0;
        if (elapsed < 60) {
            throw new middleware_1.AppError(3008, '历练时间过短，请至少历练60秒');
        }
        // Process items into bag
        const items = character.adventureItems || [];
        const bagCapacity = character.bagCapacity || 100;
        // Count existing bag items
        const existingEquipCount = await models_1.Equipment.countDocuments({ characterId: character._id });
        const pillCount = character.pillInventory?.size || 0;
        const usedSlots = existingEquipCount + pillCount + items.length;
        if (usedSlots > bagCapacity) {
            throw new middleware_1.AppError(3009, '背包空间不足，请先整理包裹');
        }
        // Process items
        let totalExp = 0;
        let totalStones = 0;
        const itemNames = [];
        for (const item of items) {
            if (item.type === 'equipment' && item.data) {
                // Re-create equipment document from stored data
                const equip = new models_1.Equipment({
                    characterId: character._id,
                    equipSlot: item.data.equipSlot || 0,
                    slotName: item.data.slotName || '',
                    quality: item.quality || '白色',
                    setName: item.data.setName || '粗布套装',
                    baseAttr: item.data.baseAttr || {},
                    affixes: item.data.affixes || [],
                    isEquipped: false,
                });
                await equip.save();
            }
            else if (item.type === 'pill') {
                const current = character.pillInventory?.get(item.name) || 0;
                character.pillInventory.set(item.name, Math.min(current + item.quantity, 9999));
            }
            else if (item.type === 'material' || item.type === 'item') {
                if (item.name === '灵铁') {
                    character.carbon = Math.min((character.carbon || 0) + (item.quantity || 1), 9999);
                }
                else {
                    const current = character.pillInventory?.get(item.name) || 0;
                    character.pillInventory.set(item.name, Math.min(current + (item.quantity || 1), 9999));
                }
            }
            itemNames.push(item.name);
        }
        // Exp and stones are already added during event generation, but track for summary
        // Actually, let's get them from the log
        const logExp = character.adventureLog?.reduce((sum, entry) => sum + (entry.rewards?.exp || 0), 0) || 0;
        const logStones = character.adventureLog?.reduce((sum, entry) => sum + (entry.rewards?.spiritStones || 0), 0) || 0;
        // Clear adventure state
        character.isAdventuring = false;
        character.adventureStartedAt = null;
        character.adventureItems = [];
        character.adventureLog = [];
        await character.save();
        return {
            totalExp: logExp,
            totalStones: logStones,
            itemCount: items.length,
            items: itemNames,
        };
    }
    /**
     * Auto-stop adventure — items go to mail
     */
    async autoStopAdventure(characterId) {
        const character = await models_1.Character.findById(characterId);
        if (!character || !character.isAdventuring)
            return;
        this.cancelTimer(character._id.toString());
        const items = character.adventureItems || [];
        const log = character.adventureLog || [];
        const logExp = log.reduce((sum, entry) => sum + (entry.rewards?.exp || 0), 0) || 0;
        const logStones = log.reduce((sum, entry) => sum + (entry.rewards?.spiritStones || 0), 0) || 0;
        const totalEvents = log.length;
        // Group items by type for mail
        const itemGroups = {};
        for (const item of items) {
            if (!itemGroups[item.type])
                itemGroups[item.type] = [];
            itemGroups[item.type].push(item);
        }
        // Send one mail per item type
        const typeLabels = {
            equipment: '装备', pill: '丹药', skill: '功法', material: '材料', item: '道具',
        };
        const mailService = new MailService_1.MailService();
        for (const [type, typeItems] of Object.entries(itemGroups)) {
            const label = typeLabels[type] || type;
            const attachments = typeItems.map((item) => ({
                type: item.type === 'equipment' ? 'equipment' : item.type === 'skill' ? 'skill' : item.type === 'pill' ? 'pill' : item.type === 'material' ? 'material' : 'item',
                itemId: item.itemId || undefined,
                name: item.name,
                quantity: item.quantity,
                quality: item.quality || undefined,
            }));
            await mailService.sendMail(character._id, `云游归来——${label}`, `本次历练共经历 ${totalEvents} 次事件，获得修为 ${logExp}，灵石 ${logStones}。附件为历练所得${label}。`, attachments);
        }
        // Clear adventure state
        character.isAdventuring = false;
        character.adventureStartedAt = null;
        character.adventureItems = [];
        character.adventureLog = [];
        await character.save();
    }
    /**
     * Get adventure status
     */
    async getStatus(userId) {
        const character = await models_1.Character.findOne({ userId: new mongoose_1.default.Types.ObjectId(userId) });
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        let autoStopped = false;
        // Check if adventure exceeded 8 hours
        if (character.isAdventuring && character.adventureStartedAt) {
            const elapsed = Math.floor((Date.now() - character.adventureStartedAt.getTime()) / 1000);
            if (elapsed >= 28800) {
                // Save snapshot before auto-stop clears data
                const snapshotItems = character.adventureItems || [];
                const snapshotLog = character.adventureLog || [];
                await this.autoStopAdventure(character._id);
                autoStopped = true;
                return {
                    isAdventuring: false,
                    adventureStartedAt: null,
                    adventureItems: snapshotItems,
                    adventureLog: snapshotLog.reverse(),
                    autoStopped: true,
                };
            }
            // Resume timer if lost (e.g. after server restart)
            if (!this.adventureTimers.has(character._id.toString())) {
                this.scheduleNextEvent(character._id.toString());
            }
        }
        return {
            isAdventuring: character.isAdventuring,
            adventureStartedAt: character.adventureStartedAt?.getTime() || null,
            adventureItems: character.adventureItems || [],
            adventureLog: (character.adventureLog || []).reverse(), // newest first
            autoStopped,
        };
    }
    /**
     * Schedule next random event for a character
     */
    scheduleNextEvent(characterIdStr) {
        this.cancelTimer(characterIdStr);
        // Random interval between 1 and 10 minutes (in ms)
        const interval = (0, utils_1.randomInt)(60, 600) * 1000;
        const timer = setTimeout(async () => {
            try {
                const stillActive = await this.triggerEvent(characterIdStr);
                // 只在历练仍进行中时继续调度下一次
                if (stillActive) {
                    this.scheduleNextEvent(characterIdStr);
                }
            }
            catch (err) {
                console.error(`[Adventure] Event error for ${characterIdStr}:`, err);
                // 出错时尝试继续
                this.scheduleNextEvent(characterIdStr);
            }
        }, interval);
        this.adventureTimers.set(characterIdStr, timer);
    }
    /**
     * Trigger a random event for a character. Returns true if adventure is still active.
     */
    async triggerEvent(characterIdStr) {
        const character = await models_1.Character.findById(new mongoose_1.default.Types.ObjectId(characterIdStr));
        if (!character || !character.isAdventuring)
            return false;
        // Check if 8 hours exceeded
        if (character.adventureStartedAt) {
            const elapsed = Math.floor((Date.now() - character.adventureStartedAt.getTime()) / 1000);
            if (elapsed >= 28800) {
                await this.autoStopAdventure(character._id);
                return false;
            }
        }
        // Generate event
        const event = this.generateEvent(character);
        const reward = await this.generateRewards(character, event.type.id);
        // Apply immediate rewards (exp and stones)
        let totalExp = 0;
        let totalStones = 0;
        const rewardItems = [];
        if (reward.exp > 0) {
            character.exp += reward.exp;
            totalExp = reward.exp;
        }
        if (reward.spiritStones > 0) {
            character.spiritStones += reward.spiritStones;
            totalStones = reward.spiritStones;
        }
        // Store item rewards
        if (reward.items.length > 0) {
            for (const item of reward.items) {
                character.adventureItems.push(item);
                rewardItems.push(item);
            }
        }
        // Add log entry
        const logEntry = {
            timestamp: new Date(),
            timeLabel: getTimeLabel(),
            location: event.location,
            title: event.type.name,
            description: event.description,
            rewards: {
                exp: totalExp || undefined,
                spiritStones: totalStones || undefined,
                items: rewardItems.map(i => i.name).length > 0 ? rewardItems.map(i => i.name) : undefined,
            },
            eventType: event.type.id,
        };
        character.adventureLog.push(logEntry);
        // Keep only last 50 logs
        if (character.adventureLog.length > 50) {
            character.adventureLog = character.adventureLog.slice(-50);
        }
        await character.save();
        // Emit socket event
        try {
            const io = (0, socket_1.getIO)();
            // Find the user's socket(s) and emit
            const redis = (0, redis_1.getRedis)();
            const socketIds = await redis.smembers(`user:${character.userId.toString()}:sockets`);
            for (const socketId of socketIds) {
                io.to(socketId).emit('adventure:event', {
                    logEntry: {
                        timestamp: logEntry.timestamp,
                        timeLabel: logEntry.timeLabel,
                        location: logEntry.location,
                        title: logEntry.title,
                        description: logEntry.description,
                        rewards: logEntry.rewards,
                    },
                    rewards: {
                        exp: totalExp,
                        spiritStones: totalStones,
                        items: rewardItems.map(i => ({ type: i.type, name: i.name, quantity: i.quantity, quality: i.quality })),
                    },
                });
            }
        }
        catch (err) {
            console.error('[Adventure] Socket emit error:', err);
        }
        return true;
    }
    /**
     * Generate a random event
     */
    generateEvent(character) {
        // Weighted random event type
        const weightMap = {};
        for (const ev of EVENT_TYPES) {
            weightMap[ev.id] = ev.weight;
        }
        const eventId = (0, utils_1.weightedRandom)(weightMap);
        const eventType = EVENT_TYPES.find(e => e.id === eventId);
        const location = pickRandom(eventType.locations);
        const template = pickRandom(eventType.descriptions);
        const replacements = { location };
        if (template.includes('{monster}')) {
            replacements['monster'] = pickRandom(MONSTERS);
        }
        if (template.includes('{herb}')) {
            replacements['herb'] = pickRandom(HERBS);
        }
        if (template.includes('{realm}')) {
            replacements['realm'] = pickRandom(REALM_NAMES);
        }
        return {
            type: eventType,
            location,
            description: formatDescription(template, replacements),
        };
    }
    /**
     * Generate rewards based on event type and character realm
     */
    async generateRewards(character, eventTypeId) {
        const range = getRealmRewardRange(character.realm);
        let exp = 0;
        let spiritStones = 0;
        const items = [];
        switch (eventTypeId) {
            case '前辈遗宝': {
                exp = (0, utils_1.randomInt)(range.expRange[0], range.expRange[1]);
                // 1-3 items
                const itemCount = (0, utils_1.randomInt)(1, 3);
                for (let i = 0; i < itemCount; i++) {
                    const roll = Math.random();
                    if (roll < 0.3 && character.carbon !== undefined) {
                        // equipment (30%)
                        const equip = await this.createAdventureEquipment(character._id, range.equipQualities);
                        if (equip)
                            items.push(equip);
                    }
                    else if (roll < 0.5) {
                        // skill (20%) - simplified: give a material instead
                        items.push({ type: 'material', itemId: '', name: '功法残卷', quantity: (0, utils_1.randomInt)(1, 3) });
                    }
                    else if (roll < 0.85) {
                        // pill (35%)
                        const pillName = pickRandom(Object.keys(game_1.PILL_CONFIG));
                        items.push({ type: 'pill', itemId: '', name: pillName, quantity: (0, utils_1.randomInt)(1, 3) });
                    }
                    else {
                        // stones (15%)
                        spiritStones += (0, utils_1.randomInt)(500, 5000);
                    }
                }
                break;
            }
            case '洞天福地': {
                exp = (0, utils_1.randomInt)(3000, 10000);
                if ((0, utils_1.rollChance)(0.5)) {
                    items.push({ type: 'material', itemId: '', name: '灵铁', quantity: (0, utils_1.randomInt)(5, 20) });
                }
                break;
            }
            case '天降机缘': {
                exp = (0, utils_1.randomInt)(1000, 5000);
                // Higher quality equipment
                const highQualities = [...range.equipQualities.filter(q => ['金色', '红色', '彩色'].includes(q))];
                if (highQualities.length === 0) {
                    highQualities.push('紫色', '金色');
                }
                const equip = await this.createAdventureEquipment(character._id, highQualities);
                if (equip)
                    items.push(equip);
                break;
            }
            case '灵兽赠宝': {
                const roll = Math.random();
                if (roll < 0.4) {
                    const pillName = pickRandom(Object.keys(game_1.PILL_CONFIG).filter(p => ['龙涎丹', '浩元丹', '玄清丹', '混元丹'].includes(p)));
                    items.push({ type: 'pill', itemId: '', name: pillName, quantity: 1 });
                }
                else if (roll < 0.7) {
                    items.push({ type: 'material', itemId: '', name: '灵铁', quantity: (0, utils_1.randomInt)(3, 10) });
                }
                else {
                    exp += (0, utils_1.randomInt)(500, 3000);
                }
                break;
            }
            case '击败妖兽': {
                exp = (0, utils_1.randomInt)(range.expRange[0], range.expRange[1]);
                const roll = Math.random();
                if (roll < 0.5) {
                    items.push({ type: 'material', itemId: '', name: '灵铁', quantity: (0, utils_1.randomInt)(1, 8) });
                }
                else if (roll < 0.7) {
                    const equip = await this.createAdventureEquipment(character._id, ['白色', '绿色', '蓝色']);
                    if (equip)
                        items.push(equip);
                }
                else {
                    spiritStones += (0, utils_1.randomInt)(100, 800);
                }
                break;
            }
            case '驱退魔修': {
                exp = (0, utils_1.randomInt)(range.expRange[0], range.expRange[1]);
                const roll = Math.random();
                if (roll < 0.6) {
                    spiritStones += (0, utils_1.randomInt)(300, 2000);
                }
                else if (roll < 0.9) {
                    const pillName = pickRandom(Object.keys(game_1.PILL_CONFIG));
                    items.push({ type: 'pill', itemId: '', name: pillName, quantity: (0, utils_1.randomInt)(1, 3) });
                }
                else {
                    items.push({ type: 'material', itemId: '', name: '功法残卷', quantity: (0, utils_1.randomInt)(1, 2) });
                }
                break;
            }
            case '采摘灵药': {
                const pillName = pickRandom(Object.keys(game_1.PILL_CONFIG).filter(p => !['体力丹', '突破丹'].includes(p)));
                items.push({ type: 'pill', itemId: '', name: pillName, quantity: (0, utils_1.randomInt)(1, 3) });
                if ((0, utils_1.rollChance)(0.3)) {
                    items.push({ type: 'material', itemId: '', name: '灵铁', quantity: (0, utils_1.randomInt)(1, 3) });
                }
                break;
            }
            case '发现矿脉': {
                spiritStones += (0, utils_1.randomInt)(500, 3000);
                if ((0, utils_1.rollChance)(0.5)) {
                    items.push({ type: 'material', itemId: '', name: '灵铁', quantity: (0, utils_1.randomInt)(3, 10) });
                }
                break;
            }
            case '灵泉洗礼': {
                exp = (0, utils_1.randomInt)(2000, 8000);
                break;
            }
            case '散修论道': {
                exp = (0, utils_1.randomInt)(300, 2000);
                if ((0, utils_1.rollChance)(0.15)) {
                    items.push({ type: 'pill', itemId: '', name: '玄清丹', quantity: 1 });
                }
                break;
            }
            case '前辈指点': {
                exp = (0, utils_1.randomInt)(1000, 5000);
                if ((0, utils_1.rollChance)(0.25)) {
                    items.push({ type: 'material', itemId: '', name: '功法残卷', quantity: (0, utils_1.randomInt)(1, 3) });
                }
                break;
            }
            case '秘境入口': {
                exp = (0, utils_1.randomInt)(1000, 3000);
                items.push({ type: 'material', itemId: '', name: '天机密令', quantity: 1 });
                break;
            }
            case '意外之财': {
                spiritStones += (0, utils_1.randomInt)(200, 2000);
                break;
            }
            case '交易买卖': {
                // Costs some stones, get an item
                const cost = (0, utils_1.randomInt)(100, 500);
                spiritStones -= cost;
                const equip = await this.createAdventureEquipment(character._id, range.equipQualities);
                if (equip)
                    items.push(equip);
                break;
            }
            // Empty events: no rewards
            case '一无所获':
            case '迷路':
            case '虚惊一场':
            default:
                break;
        }
        return { exp, spiritStones, items };
    }
    /**
     * Create an equipment item during adventure (stored as data, not in DB)
     */
    async createAdventureEquipment(characterId, qualityPool) {
        try {
            const quality = pickRandom(qualityPool);
            const setMapping = {
                '白色': '粗布套装', '绿色': '青铜套装', '蓝色': '精钢套装',
                '紫色': '玄铁套装', '金色': '灵玉套装', '红色': '天罡套装', '彩色': '混沌套装',
            };
            const setName = setMapping[quality] || '粗布套装';
            const setConfig = game_1.EQUIPMENT_SETS[setName];
            if (!setConfig)
                return null;
            const slots = Object.keys(setConfig.slots);
            const slotKey = slots[(0, utils_1.randomInt)(0, slots.length - 1)];
            const slotIndex = ['武器', '头部', '胸部', '手部', '腿部', '脚部', '法器', '披风'].indexOf(slotKey);
            const SLOT_DISPLAY = {
                '武器': '武器', '头部': '头冠', '胸部': '胸甲',
                '手部': '手套', '腿部': '护腿', '脚部': '战靴',
                '法器': '法器', '披风': '披风',
            };
            const slotName = SLOT_DISPLAY[slotKey] || slotKey;
            const pieceName = game_1.EQUIPMENT_PIECE_NAMES[setName]?.[slotKey]
                || `${setName.replace('套装', '')}${slotName}`;
            // Build base attributes with variance by quality
            const baseAttr = {};
            const variance = game_1.EQUIPMENT_ATTR_VARIANCE[quality] || 0.3;
            for (const [key, value] of Object.entries(setConfig.slots[slotKey])) {
                if (key === 'dodge') {
                    const min = value * (1 - variance);
                    const max = value * (1 + variance);
                    const raw = min + Math.random() * (max - min);
                    baseAttr[key] = Math.max(0.01, Math.round(raw * 100) / 100);
                }
                else {
                    const min = Math.max(1, Math.ceil(value * (1 - variance)));
                    const max = Math.floor(value * (1 + variance));
                    baseAttr[key] = (0, utils_1.randomInt)(min, max);
                }
            }
            // Generate random affixes
            const affixes = [];
            const affixPool = ['气血上限', '普攻伤害', '技能伤害', '防御', '暴击率', '暴击伤害', '闪避', '攻击速度'];
            const usedTypes = new Set();
            for (let i = 0; i < setConfig.affixCount; i++) {
                const available = affixPool.filter(t => !usedTypes.has(t));
                if (available.length === 0)
                    break;
                const affixType = available[(0, utils_1.randomInt)(0, available.length - 1)];
                usedTypes.add(affixType);
                let value = (0, utils_1.randomAffixValue)(setConfig.affixRange);
                if (affixType === '暴击率' || affixType === '闪避') {
                    value = Math.round(value / 10);
                }
                affixes.push({ type: affixType, value });
            }
            return {
                type: 'equipment',
                itemId: '',
                name: pieceName,
                quantity: 1,
                quality,
                data: {
                    equipSlot: slotIndex,
                    slotName,
                    setName,
                    baseAttr,
                    affixes,
                },
            };
        }
        catch {
            return null;
        }
    }
    /**
     * Cancel pending timer for a character
     */
    cancelTimer(characterIdStr) {
        const existing = this.adventureTimers.get(characterIdStr);
        if (existing) {
            clearTimeout(existing);
            this.adventureTimers.delete(characterIdStr);
        }
    }
}
exports.AdventureService = AdventureService;
exports.adventureService = new AdventureService();
//# sourceMappingURL=AdventureService.js.map