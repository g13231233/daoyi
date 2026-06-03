---
name: debugging-check-removed-features
description: 排查 Bug 前先核实相关功能是否已被移除，避免在废弃代码上做无用功
metadata:
  type: feedback
---

排查 Bug 前，先确认相关的 UI 入口/功能按钮是否仍然存在。

**Why:** 用户多次遇到这种情况——我在废弃代码（如已移除的单人战斗按钮对应的 `BattleService`）上修 Bug，但实际代码路径早已不走那里了，结果白忙一场。

**How to apply:** 涉及已有系统的 Bug 或功能，先检查前端路由、按钮、导航入口是否还存在。如果用户说"某个按钮去掉了"，要**信以为真**，直接去查替代路径，而不是在原路径上绕圈。
