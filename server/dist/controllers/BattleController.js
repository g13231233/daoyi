"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.battleController = exports.BattleController = void 0;
const BattleService_1 = require("../services/BattleService");
const BattleShared_1 = require("../services/BattleShared");
const CharacterService_1 = require("../services/CharacterService");
const models_1 = require("../models");
const game_1 = require("../types/game");
const utils_1 = require("../utils");
class BattleController {
    async start(req, res, next) {
        try {
            const character = await (0, utils_1.requireCharacter)(req.user.userId);
            const characterId = character._id;
            const { mapId } = req.body;
            if (!mapId) {
                return res.status(400).json({ code: 1005, message: '缺少地图ID', data: null });
            }
            if (character.stamina < 5) {
                return res.json({ code: 7002, message: '体力不足，需要5点体力', data: null });
            }
            const battle = await BattleService_1.battleService.initBattle(characterId, mapId);
            // Attach currentWave = 1 for the client
            res.json({ code: 0, message: '战斗开始', data: { ...battle, currentWave: 1 } });
        }
        catch (error) {
            next(error);
        }
    }
    async tick(req, res, next) {
        try {
            const { player, monsters, skills, skillIndex, mapId, currentWave } = req.body;
            if (!player || !monsters) {
                return res.status(400).json({ code: 1005, message: '缺少战斗状态', data: null });
            }
            const result = (0, BattleShared_1.processTick)(player, monsters, skills || [], skillIndex);
            const wave = currentWave || 1;
            // If all monsters in current wave are dead, check for next wave
            if (result.finished && result.victory) {
                const mapConfig = mapId ? game_1.MAP_CONFIG.find(m => m.id === mapId) : null;
                // Solo 凡间: only 1 wave, no elite/boss, return victory directly
                if (mapConfig?.type === '凡间') {
                    return res.json({ code: 0, message: '成功', data: { ...result, currentWave: wave, finished: true, victory: true } });
                }
                const nextWave = wave + 1;
                const waveIds = mapConfig?.waves?.[nextWave];
                if (waveIds && waveIds.length > 0) {
                    const waveConfigs = game_1.MONSTER_CONFIG.filter(m => waveIds.includes(m.id));
                    const newMonsters = (0, BattleShared_1.buildMonsterStates)(waveConfigs);
                    // Carry over player state (HP, buffs, etc.), spawn next wave
                    return res.json({
                        code: 0, message: '下一波',
                        data: {
                            player: result.player,
                            monsters: newMonsters,
                            skills: skills || [],
                            finished: false,
                            victory: false,
                            currentWave: nextWave,
                            skillCooldowns: (skills || []).map((s) => ({ index: s.index, remaining: s.remainingCooldown })),
                        },
                    });
                }
            }
            res.json({ code: 0, message: '成功', data: { ...result, currentWave: wave } });
        }
        catch (error) {
            next(error);
        }
    }
    async useSkill(req, res, next) {
        try {
            const { skillIndex, player, monsters, skills } = req.body;
            const result = (0, BattleShared_1.useSkill)(skillIndex, player, monsters, skills);
            if (!result) {
                return res.json({ code: 4005, message: '技能冷却中或无效', data: null });
            }
            res.json({ code: 0, message: '技能释放', data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async finish(req, res, next) {
        try {
            const characterId = (await (0, utils_1.requireCharacter)(req.user.userId))._id;
            const { mapId, victory, extraExpPct = 0, currentHp } = req.body;
            if (!mapId) {
                return res.status(400).json({ code: 1005, message: '缺少地图ID', data: null });
            }
            const result = await BattleService_1.battleService.finishBattle(characterId, mapId, victory, extraExpPct, currentHp);
            if (result.victory) {
                const existing = await models_1.MapProgress.findOne({ characterId, mapId });
                if (existing) {
                    existing.isCleared = true;
                    existing.clearedAt = new Date();
                    await existing.save();
                }
                const char = await models_1.Character.findById(characterId);
                if (char) {
                    await CharacterService_1.characterService.unlockMapsForRealm(characterId, char.realm);
                }
            }
            res.json({ code: 0, message: result.victory ? '战斗胜利' : '战斗失败', data: result });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.BattleController = BattleController;
exports.battleController = new BattleController();
//# sourceMappingURL=BattleController.js.map