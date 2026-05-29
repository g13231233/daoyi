"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.mapController = exports.MapController = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const models_1 = require("../models");
const game_1 = require("../types/game");
const CharacterService_1 = require("../services/CharacterService");
class MapController {
    /**
     * Find broken links in the map chain (previous map isUnlocked=true but isCleared=false)
     * and repair them. This fixes stuck characters where team battle victories before the
     * TeamService fix never set isCleared, causing all subsequent maps to remain locked.
     */
    async repairBrokenChain(characterId, realmIndex) {
        const allProgress = await models_1.MapProgress.find({ characterId });
        const progressMap = new Map(allProgress.map(p => [p.mapId, p]));
        let repaired = false;
        for (const map of game_1.MAP_CONFIG) {
            if (map.id === 1)
                continue;
            const requiredIndex = game_1.REALMS.indexOf(map.unlockRealm);
            if (requiredIndex > realmIndex)
                break; // Beyond this realm's reach
            const prev = progressMap.get(map.id - 1);
            // If previous map is unlocked (player COULD access it) but not marked cleared,
            // and the current map is not unlocked → chain is likely broken by old team-battle bug
            if (prev && prev.isUnlocked && !prev.isCleared) {
                const current = progressMap.get(map.id);
                if (!current || !current.isUnlocked) {
                    prev.isCleared = true;
                    prev.clearedAt = new Date();
                    prev.markModified('clearedAt');
                    await prev.save();
                    repaired = true;
                }
            }
        }
        return repaired;
    }
    async list(req, res, next) {
        try {
            const characterId = new mongoose_1.default.Types.ObjectId(req.query.characterId);
            const character = await models_1.Character.findById(characterId);
            if (character) {
                const realmIndex = game_1.REALMS.indexOf(character.realm);
                // Step 1: Repair broken chain (team battle isCleared bug)
                await this.repairBrokenChain(characterId, realmIndex);
                // Step 2: Re-evaluate map unlocks now that chain is fixed
                await CharacterService_1.characterService.unlockMapsForRealm(characterId, character.realm);
            }
            const mapProgressList = await models_1.MapProgress.find({
                characterId,
                isUnlocked: true,
            });
            const unlockedMapIds = new Set(mapProgressList.map(m => m.mapId));
            const maps = game_1.MAP_CONFIG.map(m => ({
                ...m,
                isUnlocked: unlockedMapIds.has(m.id),
            }));
            res.json({ code: 0, message: '成功', data: maps });
        }
        catch (error) {
            next(error);
        }
    }
    async monsters(req, res, next) {
        try {
            const mapId = parseInt(req.params.id);
            const monsters = game_1.MONSTER_CONFIG.filter(m => m.mapId === mapId);
            res.json({ code: 0, message: '成功', data: monsters });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.MapController = MapController;
exports.mapController = new MapController();
//# sourceMappingURL=MapController.js.map