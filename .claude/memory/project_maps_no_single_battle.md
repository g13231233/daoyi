---
name: maps-no-single-battle
description: 单人挑战功能已移除，所有地图通过组队系统进入
metadata:
  type: project
---

单人挑战功能已于 2026-06-04 完全移除。所有地图（凡间/仙界/圣墟）的战斗都通过组队系统进入。

移除的内容：
- MapView.vue: "单人挑战"按钮、handleSoloBattle 函数、showSoloDrops toggle 及 solo 掉落 UI
- Router: `/battle/:mapId` 路由
- BattleView.vue 文件
- gameApi.ts: startBattle/battleTick/finishBattle/battleUseSkill 函数
- 后端 game.ts: `/battle/start`、`/battle/tick`、`/battle/skill`、`/battle/finish` 路由

**Why:** 组队系统既可以单人打也可以组队打，去掉冗余的单人按钮和配套代码。

**How to apply:**
- 涉及地图战斗的 Bug 排查/功能开发，第一反应查 `TeamBattleService`，而不是 `BattleService`
- 地图击杀计数、经验等成就追踪在 `TeamBattleService` 的胜利结算中处理
- 后端 `BattleService` 和 `BattleController` 文件仍保留（死代码），但已无路由引用
