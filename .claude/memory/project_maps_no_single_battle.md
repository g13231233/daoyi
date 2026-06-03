---
name: maps-no-single-battle
description: 凡间地图已移除单人战斗按钮，所有战斗均通过组队系统进行
metadata:
  type: project
---

凡间地图（maps 1-12）**没有**单人战斗入口。单人战斗按钮已被移除。

所有凡间地图的战斗都通过「创建队伍/组队」系统进入：
- 前端没有单人 `startBattle` → `battleTick` → `finishBattle` 流程的入口
- 战斗走 `TeamBattleService`（组队战斗），而非 `BattleService`（单人战斗）

**Why:** 用户认为组队系统既可以单人打也可以组队打，所以去掉了冗余的单人按钮。

**How to apply:**
- 涉及凡间地图战斗的 Bug 排查/功能开发，第一反应应该查 `TeamBattleService`，而不是 `BattleService`
- 凡间地图的击杀计数（`kill_monster`）、经验等成就追踪需要在 `TeamBattleService` 的胜利结算中添加，`BattleService` 中的对应逻辑对凡间地图**不生效**
- 仙界地图（如有单人入口）可能仍使用 `BattleService`，但需要先核实
