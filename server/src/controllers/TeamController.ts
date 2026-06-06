import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { teamService } from '../services/TeamService';
import { requireCharacter } from '../utils';

export class TeamController {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { mapId } = req.body;
      const result = await teamService.createTeam(characterId, mapId);
      res.json({ code: 0, message: '队伍创建成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async info(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ code: 8003, message: '队伍不存在', data: null });
      }
      const result = await teamService.getTeamInfo(id);
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async current(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await teamService.getCurrentTeam(characterId);
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const mapId = req.query.mapId ? parseInt(req.query.mapId as string) : undefined;
      const result = await teamService.listTeams(mapId);
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async join(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { teamId } = req.body;
      const result = await teamService.joinTeam(characterId, teamId);
      res.json({ code: 0, message: '加入成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async leave(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { teamId } = req.body;
      const result = await teamService.leaveTeam(characterId, teamId);
      res.json({ code: 0, message: '退出成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async startBattle(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { teamId } = req.body;
      const result = await teamService.startBattle(characterId, teamId);
      res.json({ code: 0, message: result.victory ? '战斗胜利' : '战斗失败', data: result });
    } catch (error) {
      next(error);
    }
  }
}

export const teamController = new TeamController();
