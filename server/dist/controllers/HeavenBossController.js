"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.heavenBossController = exports.HeavenBossController = void 0;
const models_1 = require("../models");
const game_1 = require("../types/game");
const heavenBossService = __importStar(require("../services/HeavenBossService"));
const services_1 = require("../services");
const utils_1 = require("../utils");
class HeavenBossController {
    /**
     * GET /game/heaven-boss/ranking
     */
    async ranking(req, res) {
        try {
            const data = heavenBossService.getRankings();
            return res.json({ code: 0, message: '成功', data });
        }
        catch (e) {
            return res.json({ code: 2, message: e.message || '服务器错误', data: null });
        }
    }
    /**
     * GET /game/heaven-boss/battle-record
     */
    async battleRecord(req, res) {
        try {
            const data = heavenBossService.getLastBattleRecord();
            return res.json({ code: 0, message: '成功', data });
        }
        catch (e) {
            return res.json({ code: 2, message: e.message || '服务器错误', data: null });
        }
    }
    /**
     * GET /game/heaven-boss/current
     */
    async current(req, res) {
        try {
            const character = await (0, utils_1.requireCharacter)(req.user.userId);
            // 计算全服平均境界，动态生成对应阶级的首领
            const allChars = await models_1.Character.find({}).select('realm');
            const totalPlayers = allChars.length;
            const avgRealmIndex = totalPlayers > 0
                ? Math.round(allChars.reduce((sum, c) => {
                    const idx = game_1.REALMS.indexOf(c.realm);
                    return sum + (idx >= 0 ? idx : 0);
                }, 0) / totalPlayers)
                : Math.max(0, game_1.REALMS.indexOf(character.realm));
            const boss = heavenBossService.getOrCreateBoss(avgRealmIndex, totalPlayers);
            return res.json({
                code: 0,
                data: {
                    id: boss.id,
                    name: boss.name,
                    tier: boss.tier,
                    minRealm: boss.minRealm,
                    hp: boss.hp,
                    maxHp: boss.maxHp,
                    attack: boss.attack,
                    skill: boss.skill,
                    defense: boss.defense,
                    speed: boss.speed,
                    critRate: boss.critRate,
                    critDmg: boss.critDmg,
                    dodge: boss.dodge,
                    passives: boss.passives,
                    activeSkills: boss.activeSkills,
                    expReward: boss.expReward,
                    stoneReward: boss.stoneReward,
                    spawnTime: boss.spawnTime,
                    defeated: boss.defeated,
                    defeatedAt: boss.defeatedAt,
                    killedByName: boss.killedByName,
                    participantCount: heavenBossService.getParticipantCount(),
                    progress: heavenBossService.getBossProgress(),
                },
            });
        }
        catch (e) {
            return res.json({ code: 2, message: e.message || '服务器错误', data: null });
        }
    }
    /**
     * POST /game/heaven-boss/battle/start
     */
    async startBattle(req, res) {
        try {
            const character = await (0, utils_1.requireCharacter)(req.user.userId);
            const characterIdStr = character._id.toString();
            let boss = heavenBossService.getCurrentBoss();
            if (!boss) {
                // 首领不存在（如服务器重启后首次），自动计算境界生成
                const allChars = await models_1.Character.find({}).select('realm');
                const totalPlayers = allChars.length;
                const avgRealmIndex = totalPlayers > 0
                    ? Math.round(allChars.reduce((sum, c) => {
                        const idx = game_1.REALMS.indexOf(c.realm);
                        return sum + (idx >= 0 ? idx : 0);
                    }, 0) / totalPlayers)
                    : Math.max(0, game_1.REALMS.indexOf(character.realm));
                boss = heavenBossService.getOrCreateBoss(avgRealmIndex, totalPlayers);
            }
            if (boss.defeated) {
                return res.json({ code: 1, message: '首领已被讨伐，等待刷新', data: null });
            }
            // 首次免费，死亡后再次讨伐消耗1本挑战书
            if (heavenBossService.hasPlayerAttempted(characterIdStr)) {
                if (!character.pillInventory) {
                    character.pillInventory = new Map();
                }
                const pillInv = character.pillInventory;
                const qty = pillInv.get('挑战书') || 0;
                if (qty < 1) {
                    return res.json({ code: 1, message: '挑战书数量不足', data: null });
                }
                if (qty <= 1) {
                    pillInv.delete('挑战书');
                }
                else {
                    pillInv.set('挑战书', qty - 1);
                }
                character.markModified('pillInventory');
                await character.save();
            }
            heavenBossService.markPlayerAttempted(characterIdStr);
            const attrs = await services_1.attributeService.getEffectiveAttributes(character._id);
            const passiveEffects = await services_1.attributeService.getPassiveEffects(character._id);
            const activeSkills = [];
            if (character.equippedSkills?.length) {
                const skills = await models_1.Skill.find({ _id: { $in: character.equippedSkills } });
                for (const sk of skills) {
                    if (game_1.ACTIVE_SKILLS[sk.skillName]) {
                        activeSkills.push({ name: sk.skillName, rarity: sk.rarity });
                    }
                }
            }
            const result = heavenBossService.startBattle(characterIdStr, character, attrs, passiveEffects, activeSkills, boss);
            return res.json({ code: 0, data: result });
        }
        catch (e) {
            return res.json({ code: 2, message: e.message || '服务器错误', data: null });
        }
    }
    /**
     * POST /game/heaven-boss/battle/tick
     */
    async tick(req, res) {
        try {
            const character = await (0, utils_1.requireCharacter)(req.user.userId);
            const characterIdStr = character._id.toString();
            const { skillIndex } = req.body;
            const result = heavenBossService.processBattleTick(characterIdStr, character.name, character.nameEffect || '', skillIndex);
            if (!result) {
                return res.json({ code: 1, message: '战斗状态已失效，请重新开始', data: null });
            }
            return res.json({ code: 0, data: result });
        }
        catch (e) {
            return res.json({ code: 2, message: e.message || '服务器错误', data: null });
        }
    }
    /**
     * POST /game/heaven-boss/battle/finish
     */
    async finishBattle(req, res) {
        try {
            const character = await (0, utils_1.requireCharacter)(req.user.userId);
            const characterIdStr = character._id.toString();
            const { victory } = req.body;
            const boss = heavenBossService.getCurrentBoss();
            // Try to claim pending rewards (based on damage ranking)
            const claimed = await heavenBossService.claimPendingRewards(characterIdStr, character);
            if (claimed) {
                await character.save();
                heavenBossService.clearBattleSession(characterIdStr);
                // If this is the killer, also mark last hit
                const isKiller = boss?.killedBy === characterIdStr;
                return res.json({
                    code: 0,
                    data: {
                        victory: true,
                        lastHit: isKiller,
                        rewards: {
                            exp: claimed.exp,
                            spiritStones: claimed.spiritStones,
                            items: claimed.items,
                            rank: claimed.rank,
                        },
                    },
                });
            }
            // No pending rewards — check if boss was killed by someone else
            heavenBossService.clearBattleSession(characterIdStr);
            const stolen = boss?.defeated && boss.killedBy !== characterIdStr;
            return res.json({
                code: 0,
                data: { victory: false, killStolen: !!stolen, rewards: null },
            });
        }
        catch (e) {
            return res.json({ code: 2, message: e.message || '服务器错误', data: null });
        }
    }
    async generateBossDrops(character) {
        const items = [];
        // Reload character to get pillInventory
        const freshChar = await models_1.Character.findById(character._id);
        if (!freshChar)
            return items;
        if (!freshChar.pillInventory)
            freshChar.pillInventory = new Map();
        // Drop pool: guaranteed to drop 2-4 random items
        const dropPool = ['功法残卷', '天机密令', '仙界令牌', '挑战书'];
        const dropCount = 2 + Math.floor(Math.random() * 3); // 2-4
        for (let i = 0; i < dropCount; i++) {
            const name = dropPool[Math.floor(Math.random() * dropPool.length)];
            const qty = 1 + Math.floor(Math.random() * 3); // 1-3 each
            const current = freshChar.pillInventory.get(name) || 0;
            freshChar.pillInventory.set(name, current + qty);
            items.push({ type: 'item', name, quantity: qty });
        }
        await freshChar.save();
        return items;
    }
}
exports.HeavenBossController = HeavenBossController;
exports.heavenBossController = new HeavenBossController();
//# sourceMappingURL=HeavenBossController.js.map