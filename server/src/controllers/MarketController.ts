import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { marketService } from '../services';
import { requireCharacter } from '../utils';
import { AppError } from '../middleware';

/** 校验是否为有效 MongoDB ObjectId 字符串 */
function isValidObjectId(id: any): id is string {
  return typeof id === 'string' && /^[a-fA-F0-9]{24}$/.test(id);
}

export class MarketController {
  async listItem(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { itemType, itemId, quantity, price } = req.body;
      const result = await marketService.listItem(characterId, itemType, itemId, quantity || 1, price);
      res.json({ code: 0, message: '上架成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async cancel(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { listingId } = req.body;
      if (!isValidObjectId(listingId)) throw new AppError(1005, '参数错误：无效的 listingId');
      const result = await marketService.cancelListing(characterId, listingId);
      res.json({ code: 0, message: '下架成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async buy(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const { listingId, quantity } = req.body;
      if (!isValidObjectId(listingId)) throw new AppError(1005, '参数错误：无效的 listingId');
      const result = await marketService.buyItem(characterId, listingId, quantity);
      res.json({ code: 0, message: '购买成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async listings(req: Request, res: Response, next: NextFunction) {
    try {
      const character = await requireCharacter(req.user!.userId);
      const { itemType, quality, search, sortBy, page, pageSize } = req.query;
      const result = await marketService.getListings({
        itemType: itemType as string,
        quality: quality as string,
        search: search as string,
        sortBy: sortBy as string,
        page: page ? parseInt(page as string) : undefined,
        pageSize: pageSize ? parseInt(pageSize as string) : undefined,
      }, character._id.toString());
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async myListings(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await marketService.getMyListings(characterId);
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async marketInfo(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await marketService.getMarketInfo(characterId);
      res.json({ code: 0, message: '成功', data: result });
    } catch (error) {
      next(error);
    }
  }

  async expandSlot(req: Request, res: Response, next: NextFunction) {
    try {
      const characterId = (await requireCharacter(req.user!.userId))._id;
      const result = await marketService.expandSlot(characterId);
      res.json({ code: 0, message: '货架扩展成功', data: result });
    } catch (error) {
      next(error);
    }
  }

}

export const marketController = new MarketController();
