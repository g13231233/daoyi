import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { MapProgress, Character } from '../models';
import { MAP_CONFIG, MONSTER_CONFIG, REALMS } from '../types/game';
import { characterService } from '../services/CharacterService';

export class MapController {
  /**
   * Find broken links in the map chain (previous map isUnlocked=true but isCleared=false)
   * and repair them. This fixes stuck characters where team battle victories before the
   * TeamService fix never set isCleared, causing all subsequent maps to remain locked.
   */
  private async repairBrokenChain(characterId: mongoose.Types.ObjectId, realmIndex: number) {
    const allProgress = await MapProgress.find({ characterId });
    const progressMap = new Map(allProgress.map(p => [p.mapId, p]));

    let repaired = false;
    for (const map of MAP_CONFIG) {
      if (map.id === 1) continue;
      const requiredIndex = REALMS.indexOf(map.unlockRealm as any);
      if (requiredIndex > realmIndex) break; // Beyond this realm's reach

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

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = new mongoose.Types.ObjectId(req.query.characterId as string);

      const character = await Character.findById(characterId);
      if (character) {
        const realmIndex = REALMS.indexOf(character.realm as any);

        // Step 1: Repair broken chain (team battle isCleared bug)
        await this.repairBrokenChain(characterId, realmIndex);

        // Step 2: Re-evaluate map unlocks now that chain is fixed
        await characterService.unlockMapsForRealm(characterId, character.realm);
      }

      const mapProgressList = await MapProgress.find({
        characterId,
        isUnlocked: true,
      });

      const unlockedMapIds = new Set(mapProgressList.map(m => m.mapId));

      const maps = MAP_CONFIG.map(m => ({
        ...m,
        isUnlocked: unlockedMapIds.has(m.id),
      }));

      res.json({ code: 0, message: '成功', data: maps });
    } catch (error) {
      next(error);
    }
  }

  async monsters(req: Request, res: Response, next: NextFunction) {
    try {
      const mapId = parseInt(req.params.id);
      const monsters = MONSTER_CONFIG.filter(m => m.mapId === mapId);
      res.json({ code: 0, message: '成功', data: monsters });
    } catch (error) {
      next(error);
    }
  }
}

export const mapController = new MapController();
