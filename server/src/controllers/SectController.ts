import { Request, Response, NextFunction } from 'express';
import { sectService } from '../services/SectService';
import { sectWorkshopService } from '../services/SectWorkshopService';
import { Character } from '../models';
import { AppError } from '../middleware';
import { requireCharacter } from '../utils/character';

class SectController {
  // ─── Helper ──────────────────────────────────────
  private async getChar(userId: string) {
    return requireCharacter(userId);
  }

  // ─── 宗门基础 ─────────────────────────────────────
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const { page = '1', pageSize = '20', search = '' } = req.query;
      const result = await sectService.getSectList(parseInt(page as string), parseInt(pageSize as string), search as string);
      res.json({ code: 0, message: 'ok', data: result });
    } catch (error) { next(error); }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { name } = req.body;
      if (!name || name.length < 2 || name.length > 8) throw new AppError(1005, '宗门名称需2-8个汉字');
      const result = await sectService.createSect(char._id, name, char.realm, char.spiritStones, char.name);
      res.json({ code: 0, message: '创建成功', data: result });
    } catch (error) { next(error); }
  }

  async info(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId } = req.query;
      if (!sectId) throw new AppError(1005, '缺少宗门ID');
      const result = await sectService.getSectInfo(sectId as string, char._id);
      res.json({ code: 0, message: 'ok', data: result });
    } catch (error) { next(error); }
  }

  async apply(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId } = req.body;
      if (!sectId) throw new AppError(1005, '缺少宗门ID');
      const result = await sectService.applyJoin(char._id, sectId, char.realm, char.name);
      res.json({ code: 0, message: '申请成功', data: result });
    } catch (error) { next(error); }
  }

  async approve(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, characterId } = req.body;
      if (!sectId || !characterId) throw new AppError(1005, '缺少参数');
      const result = await sectService.approveJoin(char._id, characterId, sectId, char.name);
      res.json({ code: 0, message: '已批准', data: result });
    } catch (error) { next(error); }
  }

  async leave(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const result = await sectService.leaveSect(char._id, char.name);
      res.json({ code: 0, message: '已退出宗门', data: result });
    } catch (error) { next(error); }
  }

  async kick(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, characterId } = req.body;
      if (!sectId || !characterId) throw new AppError(1005, '缺少参数');
      const result = await sectService.kickMember(char._id, characterId, sectId, char.name);
      res.json({ code: 0, message: '已踢出', data: result });
    } catch (error) { next(error); }
  }

  async transfer(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, characterId } = req.body;
      if (!sectId || !characterId) throw new AppError(1005, '缺少参数');
      const result = await sectService.transferLeader(char._id, characterId, sectId, char.name);
      res.json({ code: 0, message: '转让成功', data: result });
    } catch (error) { next(error); }
  }

  async dismiss(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId } = req.body;
      if (!sectId) throw new AppError(1005, '缺少宗门ID');
      const result = await sectService.dismissSect(char._id, sectId, char.name);
      res.json({ code: 0, message: '宗门已解散', data: result });
    } catch (error) { next(error); }
  }

  // ─── 宗门管理 ─────────────────────────────────────
  async upgrade(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId } = req.body;
      if (!sectId) throw new AppError(1005, '缺少宗门ID');
      const result = await sectService.upgradeSect(char._id, sectId, char.name);
      res.json({ code: 0, message: '升级成功', data: result });
    } catch (error) { next(error); }
  }

  async facilityUpgrade(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, facility } = req.body;
      if (!sectId || !facility) throw new AppError(1005, '缺少参数');
      const result = await sectService.upgradeFacility(char._id, sectId, facility, char.name);
      res.json({ code: 0, message: '升级成功', data: result });
    } catch (error) { next(error); }
  }

  async declaration(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, text } = req.body;
      if (!sectId) throw new AppError(1005, '缺少宗门ID');
      const result = await sectService.updateDeclaration(char._id, sectId, text);
      res.json({ code: 0, message: '更新成功', data: result });
    } catch (error) { next(error); }
  }

  async appoint(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, characterId, role } = req.body;
      if (!sectId || !characterId || !role) throw new AppError(1005, '缺少参数');
      const result = await sectService.appointRole(char._id, characterId, sectId, role, char.name);
      res.json({ code: 0, message: '任命成功', data: result });
    } catch (error) { next(error); }
  }

  async joinMode(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId } = req.body;
      if (!sectId) throw new AppError(1005, '缺少宗门ID');
      const result = await sectService.toggleJoinMode(char._id, sectId);
      res.json({ code: 0, message: '切换成功', data: result });
    } catch (error) { next(error); }
  }

  async pendingApps(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId } = req.query;
      if (!sectId) throw new AppError(1005, '缺少宗门ID');
      const result = await sectService.getPendingApplications(sectId as any, char._id);
      res.json({ code: 0, message: 'ok', data: result });
    } catch (error) { next(error); }
  }

  // ─── 捐献与任务 ───────────────────────────────────
  async donate(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, amount } = req.body;
      if (!sectId || typeof amount !== 'number' || amount < 1 || !Number.isInteger(amount)) throw new AppError(1005, '缺少参数或贡献值无效');
      const result = await sectService.donate(char._id, sectId, amount, char.name, char.spiritStones);
      res.json({ code: 0, message: '捐献成功', data: result });
    } catch (error) { next(error); }
  }

  async missions(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId } = req.query;
      if (!sectId) throw new AppError(1005, '缺少宗门ID');
      const result = await sectService.getMissions(char._id, sectId as any);
      res.json({ code: 0, message: 'ok', data: result });
    } catch (error) { next(error); }
  }

  async claimMission(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, missionId } = req.body;
      if (!sectId || missionId === undefined) throw new AppError(1005, '缺少参数');
      const result = await sectService.claimMission(char._id, sectId, missionId);
      res.json({ code: 0, message: '领取成功', data: result });
    } catch (error) { next(error); }
  }

  // ─── 签到 ─────────────────────────────────────────
  async checkIn(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId } = req.body;
      if (!sectId) throw new AppError(1005, '缺少宗门ID');
      const result = await sectService.checkIn(char._id, sectId, char.name);
      res.json({ code: 0, message: '签到成功', data: result });
    } catch (error) { next(error); }
  }

  async checkInStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId } = req.query;
      if (!sectId) throw new AppError(1005, '缺少宗门ID');
      const result = await sectService.getCheckInStatus(char._id, sectId as any);
      res.json({ code: 0, message: 'ok', data: result });
    } catch (error) { next(error); }
  }

  // ─── 宗门日志 ─────────────────────────────────────
  async logs(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, page = '1', pageSize = '20' } = req.query;
      if (!sectId) throw new AppError(1005, '缺少宗门ID');
      const result = await sectService.getLogs(sectId as any, char._id, parseInt(page as string), parseInt(pageSize as string));
      res.json({ code: 0, message: 'ok', data: result });
    } catch (error) { next(error); }
  }

  // ─── 弹劾 ─────────────────────────────────────────
  async impeach(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId } = req.body;
      if (!sectId) throw new AppError(1005, '缺少宗门ID');
      const result = await sectService.initiateImpeachment(char._id, sectId, char.name);
      res.json({ code: 0, message: '弹劾已发起', data: result });
    } catch (error) { next(error); }
  }

  async voteImpeach(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, vote } = req.body;
      if (!sectId || !vote) throw new AppError(1005, '缺少参数');
      const result = await sectService.voteImpeachment(char._id, sectId, vote, char.name);
      res.json({ code: 0, message: '投票成功', data: result });
    } catch (error) { next(error); }
  }

  // ─── 宗门商店 ─────────────────────────────────────
  async shopList(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId } = req.query;
      if (!sectId) throw new AppError(1005, '缺少宗门ID');
      const result = await sectService.getShopList(char._id, sectId as any);
      res.json({ code: 0, message: 'ok', data: result });
    } catch (error) { next(error); }
  }

  async buyShopItem(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, itemId } = req.body;
      if (!sectId || itemId === undefined) throw new AppError(1005, '缺少参数');
      const result = await sectService.buyShopItem(char._id, sectId, itemId, char.name);
      res.json({ code: 0, message: '购买成功', data: result });
    } catch (error) { next(error); }
  }

  // ─── 排行榜 ───────────────────────────────────────
  async leaderboard(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await sectService.getPrestigeLeaderboard();
      res.json({ code: 0, message: 'ok', data: result });
    } catch (error) { next(error); }
  }

  // ─── 我的宗门信息 ─────────────────────────────────
  async mySect(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const result = await sectService.getMySect(char._id);
      res.json({ code: 0, message: 'ok', data: result });
    } catch (error) { next(error); }
  }

  // ═════════════════════════════════════════════════════
  // 宗门工坊
  // ═════════════════════════════════════════════════════

  /** 工坊信息 */
  async workshopInfo(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId } = req.query;
      if (!sectId) throw new AppError(1005, '缺少宗门ID');
      const result = await sectWorkshopService.getWorkshopInfo(sectId as any, char._id);
      res.json({ code: 0, message: 'ok', data: result });
    } catch (error) { next(error); }
  }

  /** 设置工坊价格（仅宗主） */
  async workshopSetPrice(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, facility, price } = req.body;
      if (!sectId || !facility || price === undefined) throw new AppError(1005, '缺少参数');
      const result = await sectWorkshopService.setPrice(sectId, char._id, facility, price);
      res.json({ code: 0, message: '设置成功', data: result });
    } catch (error) { next(error); }
  }

  /** 升级工坊设施（仅宗主） */
  async workshopUpgrade(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, facility } = req.body;
      if (!sectId || !facility) throw new AppError(1005, '缺少参数');
      const result = await sectWorkshopService.upgradeFacility(sectId, char._id, facility, char.name);
      res.json({ code: 0, message: '升级成功', data: result });
    } catch (error) { next(error); }
  }

  /** 化灵台 - 分解装备 */
  async workshopDecompose(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, equipmentIds } = req.body;
      if (!sectId || !equipmentIds) throw new AppError(1005, '缺少参数');
      const result = await sectWorkshopService.decompose(sectId, char._id, equipmentIds);
      res.json({ code: 0, message: '分解完成', data: result });
    } catch (error) { next(error); }
  }

  /** 凝宝坛 - 合成功法（单次） */
  async workshopSynthesize(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, skillIds } = req.body;
      if (!sectId || !skillIds) throw new AppError(1005, '缺少参数');
      const result = await sectWorkshopService.synthesize(sectId, char._id, skillIds);
      res.json({ code: 0, message: result.success ? '合成成功' : '合成失败', data: result });
    } catch (error) { next(error); }
  }

  /** 凝宝坛 - 一键合成（勾选功法批量合成） */
  async workshopBatchSynthesize(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, skillIds } = req.body;
      if (!sectId || !skillIds) throw new AppError(1005, '缺少参数');
      const result = await sectWorkshopService.batchSynthesize(sectId, char._id, skillIds);
      res.json({ code: 0, message: '一键合成完成', data: result });
    } catch (error) { next(error); }
  }

  /** 淬灵鼎 - 强化装备 */
  async workshopEnhance(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, equipmentId } = req.body;
      if (!sectId || !equipmentId) throw new AppError(1005, '缺少参数');
      const result = await sectWorkshopService.enhance(sectId, char._id, equipmentId);
      res.json({ code: 0, message: result.success ? '强化成功' : '强化失败', data: result });
    } catch (error) { next(error); }
  }

  /** 绘符案 - 获取附魔材料列表 */
  async workshopEnchantMaterials(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const result = await sectWorkshopService.getEnchantMaterials(char._id);
      res.json({ code: 0, message: 'ok', data: result });
    } catch (error) { next(error); }
  }

  /** 绘符案 - 附魔装备 */
  async workshopEnchant(req: Request, res: Response, next: NextFunction) {
    try {
      const char = await this.getChar(req.user!.userId);
      const { sectId, equipmentId, materialName } = req.body;
      if (!sectId || !equipmentId || !materialName) throw new AppError(1005, '缺少参数');
      const result = await sectWorkshopService.enchant(sectId, char._id, equipmentId, materialName);
      res.json({ code: 0, message: '附魔成功', data: result });
    } catch (error) { next(error); }
  }
}

export const sectController = new SectController();
