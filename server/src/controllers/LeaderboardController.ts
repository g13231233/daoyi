import { Request, Response, NextFunction } from 'express';
import { leaderboardService } from '../services';

export class LeaderboardController {
  async ranking(req: Request, res: Response, next: NextFunction) {
    try {
      const { type = 'cultivation' } = req.query;
      let result;
      if (type === 'wealth') {
        result = await leaderboardService.getWealthRanking();
      } else if (type === 'tower') {
        result = await leaderboardService.getTowerRanking();
      } else if (type === 'power') {
        result = await leaderboardService.getPowerRanking();
      } else if (type === 'sect') {
        result = await leaderboardService.getSectRanking();
      } else if (type === 'arena') {
        result = await leaderboardService.getArenaRanking();
      } else {
        result = await leaderboardService.getCultivationRanking();
      }
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }
}

export const leaderboardController = new LeaderboardController();
