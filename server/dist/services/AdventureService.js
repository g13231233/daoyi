"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.adventureService = exports.AdventureService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const models_1 = require("../models");
const middleware_1 = require("../middleware");
const utils_1 = require("../utils");
const game_1 = require("../types/game");
const MailService_1 = require("./MailService");
const AchievementService_1 = require("./AchievementService");
const ADVENTURE_TICK = 600; // 10 分钟一个 tick（用于离线补算）
const MAX_ADVENTURE_SECONDS = 28800; // 8 小时上限
const MIN_ADVENTURE_SECONDS = 10;
const MAX_LOG_ENTRIES = 50;
// 境界 → 品质上限（0白1绿2蓝3紫4金5红6彩）
const REALM_QUALITY_CAP = {
    '练气': 2, '筑基': 3, '金丹': 4, '元婴': 4, '化神': 5,
    '炼虚': 5, '合体': 5, '大乘': 5, '渡劫': 6,
    '仙尊': 6, '圣尊': 6, '道尊': 6,
};
function getRealmQualityCap(realm) {
    return REALM_QUALITY_CAP[realm] ?? 5;
}
const REALM_REWARD_MAP = {
    '练气': { stoneRange: [50, 500], expRange: [50, 500] },
    '筑基': { stoneRange: [100, 1000], expRange: [100, 1000] },
    '金丹': { stoneRange: [200, 2000], expRange: [200, 2000] },
    '元婴': { stoneRange: [300, 3000], expRange: [300, 3000] },
    '化神': { stoneRange: [500, 5000], expRange: [500, 5000] },
};
function getRealmRewardRange(realm) {
    return REALM_REWARD_MAP[realm] || {
        stoneRange: [1000, 8000],
        expRange: [1000, 10000],
    };
}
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
const QUALITY_ORDER = ['白色', '绿色', '蓝色', '紫色', '金色', '红色'];
class AdventureService {
    // ==================== Public API ====================
    async startAdventure(userId) {
        const character = await models_1.Character.findOne({ userId: new mongoose_1.default.Types.ObjectId(userId) });
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        if (character.isCultivating) {
            throw new middleware_1.AppError(3005, '正在修炼中，请先止息');
        }
        if (character.isInBattle) {
            throw new middleware_1.AppError(3010, '战斗中无法开始历练');
        }
        if (character.isAdventuring) {
            throw new middleware_1.AppError(3006, '已在历练中');
        }
        character.isAdventuring = true;
        character.adventureStartedAt = new Date();
        character.adventureItems = [];
        character.adventureLog = [];
        await character.save();
        return { isAdventuring: true };
    }
    async endAdventure(userId) {
        const character = await models_1.Character.findOne({ userId: new mongoose_1.default.Types.ObjectId(userId) });
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        if (!character.isAdventuring)
            throw new middleware_1.AppError(3007, '未在历练中');
        // 补完所有 pending tick
        await this.processPendingTicks(character);
        const elapsed = character.adventureStartedAt
            ? Math.floor((Date.now() - character.adventureStartedAt.getTime()) / 1000)
            : 0;
        if (elapsed < MIN_ADVENTURE_SECONDS) {
            throw new middleware_1.AppError(3008, '历练时间过短，请至少历练10秒');
        }
        // 背包检查
        const items = character.adventureItems || [];
        const bagCapacity = character.bagCapacity || 100;
        const existingEquipCount = await models_1.Equipment.countDocuments({ characterId: character._id, isEquipped: false });
        const existingSkillCount = await models_1.Skill.countDocuments({ characterId: character._id });
        const pillSlots = character.pillInventory?.size || 0;
        const materialSlots = character.materialInventory?.size || 0;
        const usedSlots = existingEquipCount + existingSkillCount + pillSlots + materialSlots + items.length;
        if (usedSlots > bagCapacity) {
            throw new middleware_1.AppError(3009, '背包空间不足，请先整理包裹');
        }
        // 转移物品
        const itemNames = [];
        for (const item of items) {
            if (item.type === 'equipment' && item.data) {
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
            else if (item.type === 'material') {
                if (item.name === '灵铁') {
                    character.carbon = Math.min((character.carbon || 0) + (item.quantity || 1), 9999);
                }
                else {
                    const current = character.materialInventory?.get(item.name) || 0;
                    character.materialInventory.set(item.name, Math.min(current + (item.quantity || 1), 9999));
                }
            }
            else if (item.type === 'item') {
                // 道具类（功法残卷、天机密令等）存入 pillInventory（前端通过 ITEM_NAMES 区分）
                const current = character.pillInventory?.get(item.name) || 0;
                character.pillInventory.set(item.name, Math.min(current + (item.quantity || 1), 9999));
            }
            else if (item.type === 'skill') {
                // 功法类 → 存入 materialInventory
                const current = character.materialInventory?.get(item.name) || 0;
                character.materialInventory.set(item.name, Math.min(current + (item.quantity || 1), 9999));
            }
            itemNames.push(item.name);
        }
        const logExp = character.adventureLog?.reduce((sum, entry) => sum + (entry.rewards?.exp || 0), 0) || 0;
        const logStones = character.adventureLog?.reduce((sum, entry) => sum + (entry.rewards?.spiritStones || 0), 0) || 0;
        character.isAdventuring = false;
        character.adventureStartedAt = null;
        character.adventureItems = [];
        character.adventureLog = [];
        await character.save();
        // 成就追踪：历练次数和总经验
        try {
            await AchievementService_1.achievementService.updateProgress(character._id.toString(), 'adventure_count', 1);
            if (logExp > 0) {
                await AchievementService_1.achievementService.updateProgress(character._id.toString(), 'total_exp', logExp);
            }
        }
        catch (e) {
            console.error('[Achievement] Failed to update adventure progress:', e);
        }
        return {
            totalExp: logExp,
            totalStones: logStones,
            itemCount: items.length,
            items: itemNames,
        };
    }
    async getStatus(userId) {
        const character = await models_1.Character.findOne({ userId: new mongoose_1.default.Types.ObjectId(userId) });
        if (!character)
            throw new middleware_1.AppError(2004, '角色不存在');
        if (!character.isAdventuring || !character.adventureStartedAt) {
            return {
                isAdventuring: false,
                adventureStartedAt: null,
                adventureItems: [],
                adventureLog: [],
                autoStopped: false,
            };
        }
        // 补 tick，可能触发自动结束
        const hitMax = await this.processPendingTicks(character);
        if (hitMax) {
            return this.autoStopAndReturn(character);
        }
        return {
            isAdventuring: true,
            adventureStartedAt: character.adventureStartedAt.getTime(),
            adventureItems: character.adventureItems || [],
            adventureLog: (character.adventureLog || []).slice().reverse(),
            autoStopped: false,
        };
    }
    // ==================== Tick 系统 ====================
    /**
     * 计算并补发所有未处理的 tick
     * @returns hitMax — 是否已达 8 小时上限
     */
    async processPendingTicks(character) {
        const now = Date.now();
        const elapsed = Math.floor((now - character.adventureStartedAt.getTime()) / 1000);
        const capped = Math.min(elapsed, MAX_ADVENTURE_SECONDS);
        const hitMax = capped >= MAX_ADVENTURE_SECONDS;
        const expectedTicks = Math.floor(capped / ADVENTURE_TICK);
        const processedTicks = character.adventureLog?.length || 0;
        const missed = expectedTicks - processedTicks;
        if (missed <= 0)
            return hitMax;
        const range = getRealmRewardRange(character.realm);
        for (let i = 0; i < missed; i++) {
            const result = this.generateTickRewards(character, range);
            character.exp += result.exp;
            character.spiritStones += result.stones;
            for (const item of result.items) {
                character.adventureItems.push(item);
            }
            const logEntry = {
                timestamp: new Date(),
                timeLabel: getTimeLabel(),
                location: '云游四方',
                title: '云游收获',
                description: result.description,
                rewards: {
                    exp: result.exp || undefined,
                    spiritStones: result.stones || undefined,
                    items: result.items.length > 0 ? result.items.map(i => i.name) : undefined,
                },
                eventType: 'tick',
            };
            character.adventureLog.push(logEntry);
        }
        // 限制日志条数
        if (character.adventureLog.length > MAX_LOG_ENTRIES) {
            character.adventureLog = character.adventureLog.slice(-MAX_LOG_ENTRIES);
        }
        await character.save();
        return hitMax;
    }
    // ==================== 丰富事件系统 ====================
    EVENTS = [
        { id: 'beast', name: '击败妖兽', weight: 10,
            desc: ['行至{location}，忽闻腥风扑面，一头{monster}从暗处扑出。激战数十回合后终将其斩于剑下。',
                '夜宿{location}时被窸窣声惊醒，原是{monster}趁夜偷袭。反手一剑将其击毙。'],
            locations: ['密林深处', '乱石岗', '幽暗峡谷', '废弃洞府', '荒山野岭'],
            monsters: ['青风狼', '铁背熊', '幽冥豹', '赤焰蛇', '石甲蝎', '噬金鼠'] },
        { id: 'discuss', name: '散修论道', weight: 10,
            desc: ['在路边茶摊歇脚时，一位{realm}散修主动搭话。二人从天地大道聊到修炼心得，互有启发。',
                '山间凉亭中偶遇一位{realm}道友，正对着一盘残局沉思。上前攀谈后相谈甚欢。'] },
        { id: 'herb', name: '采摘灵药', weight: 12,
            desc: ['在{location}的崖壁上发现一株{herb}，历经风霜已有百年药龄。小心翼翼地将其采下。',
                '雨后的{location}空气中弥漫着泥土清香，在一片腐木旁发现了{herb}，长势喜人。'],
            locations: ['悬崖绝壁', '幽谷深处', '古木之下', '溪涧之畔', '云雾山巅'] },
        { id: 'relic', name: '前辈遗宝', weight: 8,
            desc: ['行至{location}见一石洞隐于飞瀑之后，入内发现一具枯骨端坐蒲团之上，身侧有一枚储物戒指出尘不染。',
                '于{location}古树下察觉灵气异常，掘地三尺得一玉匣，上书"赠有缘人"四字。'],
            locations: ['青木林', '幽谷深处', '落日崖', '飞瀑洞', '古战场', '荒山野径'] },
        { id: 'windfall', name: '意外之财', weight: 8,
            desc: ['路边草丛中踢到一个硬物，拨开一看是个鼓鼓囊囊的布袋——不知是哪位粗心道友遗落的灵石袋。',
                '在一棵老榕树的树洞里发现了一小袋灵石，上面覆满了灰尘。'] },
        { id: 'nothing', name: '一无所获', weight: 8,
            desc: ['翻过几座山头，除了寻常草木外一无所获。虽有些失望，但权当锻炼脚力。',
                '在山中转了大半天，只见到几只野兔和一片荒芜。今日运气不佳。'] },
        { id: 'vein', name: '发现矿脉', weight: 6,
            desc: ['在山体崩塌的断面处看到闪烁的光点，走近细察发现是一条小型灵石矿脉！连忙开采了一番。',
                '路过一处废弃矿洞，深入后发现仍有残余灵矿未被采尽，收获颇丰。'] },
        { id: 'mentor', name: '前辈指点', weight: 6,
            desc: ['在{location}偶遇一位仙风道骨的老者。老者一眼看穿你的修为，指点了几句修炼要诀，令你茅塞顿开。',
                '一位神秘修士拦住去路，扔来一本古籍："此法与你有缘，好生研习。"转身便消失在云雾中。'],
            locations: ['山间古道', '云雾山巅', '古渡口岸边', '石桥之上'] },
        { id: 'wonder', name: '洞天福地', weight: 5,
            desc: ['云雾缭绕间误入一处洞天福地，此地灵气浓郁如水，草木皆泛灵光。连忙盘膝吸纳这充沛灵气。',
                '循着溪流而上，忽见豁然开朗，竟是藏于群山之中的灵脉汇聚之地。深吸一口便觉神清气爽。'] },
        { id: 'demon', name: '驱退魔修', weight: 5,
            desc: ['前方传来打斗声，走近一看是一名魔修正要残害无辜凡人。出手将其击退后，凡人感激涕零。',
                '在{location}偶遇一名行迹诡秘的魔修，对方抢先出手。将其击退后从他遗落的包裹中发现不少好东西。'],
            locations: ['古道', '密林', '山谷', '破庙', '渡口'] },
        { id: 'trade', name: '交易买卖', weight: 5,
            desc: ['路遇一位云游商人，摊位上摆满了各种物件。"道友看看可有中意的？价钱好商量。"',
                '在渡口遇到一位急于出手的修士，声称急需灵石，愿意低价出售几件随身之物。'] },
        { id: 'spring', name: '灵泉洗礼', weight: 4,
            desc: ['在{location}发现一眼灵泉，泉水碧透如玉，散发着氤氲灵气。浸入泉中，顿觉四肢百骸被灵气洗刷。',
                '循着水声找到一处隐藏的灵泉瀑布，飞泻而下的泉水蕴含浓郁的灵气。在泉眼处打坐片刻，修为大进。'],
            locations: ['云雾山', '翠微谷', '青崖涧', '天池峰', '隐龙潭'] },
        { id: 'destiny', name: '天降机缘', weight: 3,
            desc: ['一道流光自天际划过，坠落于前方山坳。赶去查看，竟是一块天外陨铁，通体流溢彩光。',
                '晴空万里忽起风雷，一道金光自九霄落下，正中身前青石。青石碎裂处露出一卷古帛。'] },
        { id: 'secret', name: '秘境入口', weight: 3,
            desc: ['在一处集市中听闻附近有一秘境即将开启的消息。多方打探后确定了位置，前往一看，果然感应到空间波动。',
                '一位醉醺醺的老道拉住你，说附近山中藏着一处古修洞府，禁制已经松动。'] },
        { id: 'lost', name: '迷路', weight: 3,
            desc: ['不知何时走入一片迷阵般的山林，四周景象如出一辙。绕了大半天才找到出路。',
                '本想抄近路，结果误入沼泽地带，费了好大功夫才脱身。衣袍沾满污泥，狼狈不堪。'] },
        { id: 'beastGift', name: '灵兽赠宝', weight: 2,
            desc: ['林中听闻悲鸣之声，寻声而去见一只白狐被藤蔓所困。出手相救后，白狐衔来一枚灵果置于你面前。',
                '路过溪涧时见一头幼鹿被妖兽围攻，出手驱退后，幼鹿引你至一处隐秘洞穴。'] },
        { id: 'scare', name: '虚惊一场', weight: 2,
            desc: ['远处山壁上闪烁着奇异的光，兴奋地赶过去，却发现是某种会发光的苔藓。空欢喜一场。',
                '隐约听到前方有金铁交击之声，以为有宝物出世。悄悄靠近才发现是两伙人在争斗，赶紧退走。'] },
    ];
    pickEvent() {
        const totalWeight = this.EVENTS.reduce((s, e) => s + e.weight, 0);
        let roll = Math.random() * totalWeight;
        for (const ev of this.EVENTS) {
            roll -= ev.weight;
            if (roll <= 0)
                return ev;
        }
        return this.EVENTS[0];
    }
    /** 按境界选取合适品质的草药 */
    pickHerbByRealm(realm) {
        const qualityIdx = this.rollQualityByRealm(realm);
        const qualityName = QUALITY_ORDER[qualityIdx] || '白色';
        const candidates = game_1.FARM_HERBS.filter(h => h.rarity === qualityIdx);
        if (candidates.length === 0)
            return null;
        const herb = candidates[(0, utils_1.randomInt)(0, candidates.length - 1)];
        return { name: herb.name, quality: qualityName };
    }
    /** 按境界限制的品质roll — 产草药/物品用 */
    rollQualityByRealm(realm) {
        const cap = getRealmQualityCap(realm);
        const raw = Math.floor(Math.random() * (cap + 2));
        return Math.min(raw, cap);
    }
    /**
     * 单个 tick —— 丰富事件 + 新奖励表
     */
    generateTickRewards(character, range) {
        const ev = this.pickEvent();
        const exp = (0, utils_1.randomInt)(range.expRange[0], range.expRange[1]);
        const stones = (0, utils_1.randomInt)(range.stoneRange[0], range.stoneRange[1]);
        const items = [];
        const realm = character.realm || '练气';
        const isProductive = ev.id !== 'nothing' && ev.id !== 'lost' && ev.id !== 'scare';
        let expMult = 1, stoneMult = 1;
        // 有收获的事件才出物品
        if (isProductive) {
            // 灵铁 30%
            if ((0, utils_1.rollChance)(0.30)) {
                items.push({ type: 'material', itemId: '', name: '灵铁', quantity: (0, utils_1.randomInt)(1, 5) });
            }
            // 草药 15% — 联动炼丹
            if ((0, utils_1.rollChance)(0.15)) {
                const herb = this.pickHerbByRealm(realm);
                if (herb)
                    items.push({ type: 'material', itemId: '', name: herb.name, quantity: 1, quality: herb.quality });
            }
            // 挑战书 5%
            if ((0, utils_1.rollChance)(0.05)) {
                items.push({ type: 'item', itemId: '', name: '挑战书', quantity: 1 });
            }
            // 功法残卷 5%
            if ((0, utils_1.rollChance)(0.05)) {
                items.push({ type: 'item', itemId: '', name: '功法残卷', quantity: (0, utils_1.randomInt)(1, 2) });
            }
            // 天机密令 3%
            if ((0, utils_1.rollChance)(0.03)) {
                items.push({ type: 'item', itemId: '', name: '天机密令', quantity: 1 });
            }
            // 灵泉 3% — 联动灵田
            if ((0, utils_1.rollChance)(0.03)) {
                items.push({ type: 'item', itemId: '', name: '灵泉', quantity: 1 });
            }
            // 异火 2% — 联动炼丹
            if ((0, utils_1.rollChance)(0.02)) {
                items.push({ type: 'item', itemId: '', name: '异火', quantity: 1 });
            }
            // 事件类型特殊加成
            switch (ev.id) {
                case 'vein':
                    items.push({ type: 'material', itemId: '', name: '灵铁', quantity: (0, utils_1.randomInt)(2, 6) });
                    break;
                case 'herb': {
                    const herb = this.pickHerbByRealm(realm);
                    if (herb)
                        items.push({ type: 'material', itemId: '', name: herb.name, quantity: 1, quality: herb.quality });
                    break;
                }
                case 'spring':
                    items.push({ type: 'item', itemId: '', name: '灵泉', quantity: 1 });
                    expMult = 2;
                    break;
                case 'wonder':
                    expMult = 1.5;
                    break;
                case 'destiny':
                    stoneMult = 2;
                    break;
            }
        }
        // 生成描述
        const description = this.buildEventDescription(ev, realm, items);
        return { exp: Math.floor(exp * expMult), stones: Math.floor(stones * stoneMult), items, description };
    }
    /**
     * 生成事件文案 + 收获摘要
     */
    buildEventDescription(ev, realm, items) {
        const tpl = ev.desc[(0, utils_1.randomInt)(0, ev.desc.length - 1)];
        let desc = tpl
            .replace(/\{realm\}/g, realm)
            .replace(/\{location\}/g, ev.locations?.[(0, utils_1.randomInt)(0, ev.locations?.length - 1)] || '云游四方')
            .replace(/\{monster\}/g, ev.monsters?.[(0, utils_1.randomInt)(0, ev.monsters?.length - 1)] || '妖兽');
        if (desc.includes('{herb}')) {
            const herbItem = items.find(i => i.type === 'material' && i.name !== '灵铁');
            desc = desc.replace(/\{herb\}/g, herbItem?.name || '灵药');
        }
        const rewardParts = items.map(i => `${i.name}${i.quantity > 1 ? `×${i.quantity}` : ''}`);
        if (rewardParts.length > 0) {
            desc += ` 收获：${rewardParts.join('，')}。`;
        }
        return desc;
    }
    // ==================== 自动结束（满 8 小时） ====================
    async autoStopAndReturn(character) {
        const items = character.adventureItems || [];
        const log = character.adventureLog || [];
        const logExp = log.reduce((sum, entry) => sum + (entry.rewards?.exp || 0), 0) || 0;
        const logStones = log.reduce((sum, entry) => sum + (entry.rewards?.spiritStones || 0), 0) || 0;
        const totalEvents = log.length;
        // 按类型分组发邮件
        const itemGroups = {};
        for (const item of items) {
            if (!itemGroups[item.type])
                itemGroups[item.type] = [];
            itemGroups[item.type].push(item);
        }
        const typeLabels = {
            equipment: '装备', pill: '丹药', skill: '功法', material: '材料', item: '道具',
        };
        const mailService = new MailService_1.MailService();
        for (const [type, typeItems] of Object.entries(itemGroups)) {
            const label = typeLabels[type] || type;
            const attachments = typeItems.map((item) => {
                const base = {
                    type: item.type === 'equipment' ? 'equipment'
                        : item.type === 'skill' ? 'skill'
                            : item.type === 'pill' ? 'pill'
                                : item.type === 'material' ? 'material'
                                    : 'item',
                    itemId: item.itemId || undefined,
                    name: item.name,
                    quantity: item.quantity,
                    quality: item.quality || undefined,
                };
                if (item.type === 'equipment' && item.data) {
                    base.itemData = {
                        equipSlot: item.data.equipSlot,
                        slotName: item.data.slotName,
                        quality: item.quality,
                        setName: item.data.setName,
                        baseAttr: item.data.baseAttr,
                        affixes: item.data.affixes,
                        enhanceLevel: item.data.enhanceLevel || 0,
                    };
                }
                return base;
            });
            await mailService.sendMail(character._id, `云游归来——${label}`, `本次历练共经历 ${totalEvents} 次收益，获得修为 ${logExp}，灵石 ${logStones}。附件为历练所得${label}。`, attachments);
        }
        character.isAdventuring = false;
        character.adventureStartedAt = null;
        character.adventureItems = [];
        character.adventureLog = [];
        await character.save();
        return {
            isAdventuring: false,
            adventureStartedAt: null,
            adventureItems: items,
            adventureLog: log.slice().reverse(),
            autoStopped: true,
        };
    }
}
exports.AdventureService = AdventureService;
exports.adventureService = new AdventureService();
//# sourceMappingURL=AdventureService.js.map