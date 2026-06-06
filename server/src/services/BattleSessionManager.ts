import { processTick, useSkill, PlayerBattleState, MonsterState, SkillState, BattleTickResult } from './BattleShared';

export interface BattleSession {
  player: PlayerBattleState;
  monsters: MonsterState[];
  skills: SkillState[];
  startedAt: number;
}

class BattleSessionManager {
  private sessions = new Map<string, BattleSession>();
  private readonly TTL = 10 * 60 * 1000; // 10 分钟过期

  get(id: string): BattleSession | null {
    const session = this.sessions.get(id);
    if (!session) return null;
    if (Date.now() - session.startedAt > this.TTL) {
      this.sessions.delete(id);
      return null;
    }
    return session;
  }

  set(id: string, session: BattleSession): void {
    this.sessions.set(id, session);
  }

  delete(id: string): void {
    this.sessions.delete(id);
  }

  /** 服务端 tick：使用存储的战斗状态，客户端只传 skillIndex */
  processTick(id: string, skillIndex?: number): BattleTickResult | null {
    const session = this.get(id);
    if (!session) return null;
    return processTick(session.player, session.monsters, session.skills, skillIndex);
  }

  /** 服务端 useSkill：使用存储的战斗状态，客户端只传 skillIndex */
  useSkill(id: string, skillIndex: number) {
    const session = this.get(id);
    if (!session) return null;
    return useSkill(skillIndex, session.player, session.monsters, session.skills);
  }
}

export const battleSessionManager = new BattleSessionManager();
