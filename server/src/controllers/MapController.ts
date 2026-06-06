import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { MapProgress, Character } from '../models';
import { MAP_CONFIG, MONSTER_CONFIG, REALMS } from '../types/game';
import { characterService } from '../services/CharacterService';
import { requireCharacter } from '../utils';

export class MapController {
  /**
   * Fix maps that are unlocked but not cleared — both chain breaks and individual
   * maps missed by the old team-battle isCleared bug.
   */
  private async repairBrokenChain(characterId: mongoose.Types.ObjectId, realmIndex: number) {
    const allProgress = await MapProgress.find({ characterId });
    const progressMap = new Map(allProgress.map(p => [p.mapId, p]));

    let repaired = false;

    // Repair 1: chain break — previous map uncleared blocks next map
    for (const map of MAP_CONFIG) {
      if (map.id === 1) continue;
      const requiredIndex = REALMS.indexOf(map.unlockRealm as any);
      if (requiredIndex > realmIndex) break;

      const prev = progressMap.get(map.id - 1);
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

    // Repair 2: individual maps unlocked but not cleared (team battle bug)
    // When previous map in chain is cleared, this map's clearing was likely missed
    for (const map of MAP_CONFIG) {
      if (map.id === 1) continue;
      const requiredIndex = REALMS.indexOf(map.unlockRealm as any);
      if (requiredIndex > realmIndex) break;

      const current = progressMap.get(map.id);
      if (!current || current.isCleared || !current.isUnlocked) continue;

      const prev = progressMap.get(map.id - 1);
      if (prev && prev.isCleared) {
        current.isCleared = true;
        current.clearedAt = new Date();
        current.markModified('clearedAt');
        await current.save();
        repaired = true;
      }
    }

    return repaired;
  }

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const characterId = character._id;
      const realmIndex = REALMS.indexOf(character.realm as any);

      // Step 1: Repair broken chain (team battle isCleared bug)
      await this.repairBrokenChain(characterId, realmIndex);

      // Step 2: Re-evaluate map unlocks now that chain is fixed
      await characterService.unlockMapsForRealm(characterId, character.realm);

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
      const character = await requireCharacter(req.user!.userId);
      const mapId = parseInt(req.params.id);

      // 检查地图是否已解锁
      const mapConfig = MAP_CONFIG.find(m => m.id === mapId);
      if (!mapConfig) {
        return res.status(404).json({ code: 1005, message: '地图不存在', data: null });
      }
      const progress = await MapProgress.findOne({ characterId: character._id, mapId, isUnlocked: true });
      if (!progress) {
        return res.status(403).json({ code: 1005, message: '地图未解锁', data: null });
      }

      const monsters = MONSTER_CONFIG.filter(m => m.mapId === mapId);
      res.json({ code: 0, message: '成功', data: monsters });
    } catch (error) {
      next(error);
    }
  }
}

export const mapController = new MapController();
