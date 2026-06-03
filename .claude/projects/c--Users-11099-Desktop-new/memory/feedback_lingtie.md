---
name: feedback-lingtie
description: 装备分解产出物叫灵铁，不是碳元素
metadata:
  type: feedback
---

装备分解产出物叫「灵铁」，不是碳元素/碳。

**Why:** 用户明确指定使用修仙风格名词。

**How to apply:** 所有与装备分解、强化消耗相关的文案、注释、变量命名（显示层），都使用「灵铁」称呼。DB字段 `carbon` 可保留（不改表结构），但显示给用户的文字必须用「灵铁」。
