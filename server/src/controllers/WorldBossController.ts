import { Request, Response, NextFunction } from 'express';
import { worldBossService } from '../services/WorldBossService';
import { requireCharacter } from '../utils';

export class WorldBossController {
  /**
   * Get current session status (for entrance display)
   */
  async status(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await worldBossService.getSessionStatus();
      res.json({ code: 0, message: '成功', data });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Enter the BOSS battlefield
   */
  async enter(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const data = await worldBossService.enter(characterId.toString(), req.user!.userId);
      res.json({ code: 0, message: '进入战场', data });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Start hunting (click 开始围猎)
   */
  async startHunt(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const data = await worldBossService.startHunt(characterId.toString());
      res.json({ code: 0, message: '开始围猎', data });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Player info (rankings, participant data)
   */
  async playerInfo(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const data = await worldBossService.getPlayerInfo(characterId.toString());
      res.json({ code: 0, message: '成功', data });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Hunt tick - process one round of combat
   */
  async huntTick(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { playerState } = req.body;
      if (!playerState) {
        return res.status(400).json({ code: 1005, message: '缺少战斗状态', data: null });
      }
      const data = await worldBossService.huntTick(characterId.toString(), playerState);
      res.json({ code: 0, message: '成功', data });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Player revive
   */
  async revive(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const data = await worldBossService.playerRevive(characterId.toString());
      res.json({ code: 0, message: '复活成功', data });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Leave battlefield
   */
  async leave(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const data = await worldBossService.leave(characterId.toString());
      res.json({ code: 0, message: '离开战场', data });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin: force start a boss session
   */
  async adminForceStart(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await worldBossService.forceStart();
      res.json({ code: 0, message: 'BOSS战已强制开启', data });
    } catch (error) {
      next(error);
    }
  }
}

export const worldBossController = new WorldBossController();
