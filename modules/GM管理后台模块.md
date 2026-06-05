# GM 管理后台系统

## 概述

天道司（GM 管理后台）为运营人员提供完整的后台管理功能，包括玩家管理、物品发放、定价系统、销售统计和兑换码管理。入口为 `/admin`，需角色具有 `admin` 权限。

> **权限控制**：路由守卫 `requireAdmin` 中间件，仅 `role === 'admin'` 的角色可访问。导航栏中仅管理员可见「管理后台」入口。

## 功能模块

### 1. 控制台（Dashboard）
- 今日营收、总订单数、商品种类概览
- 最近发放记录（实时列表）
- 热销排行 TOP 20

### 2. 物品定价（Item Pricing）
- 所有可售物品的统一定价管理
- 支持按类别查看（材料/货币/丹药/功法/道具/草药/附魔材料/月卡/丹炉）
- 每条记录支持动态调整价格
- 价格单位为人民币（元）

### 3. 发放物品（Send Items）
- 按角色名搜索玩家
- 选择物品种类 → 具体物品 → 数量
- 功法支持选择品质（白→彩）
- 实时显示单次发放总计价格
- 可选备注
- 物品**直接发放到玩家账号**（无需邮件领取）
- 发放同时自动记录订单和营收

### 4. 玩家管理（Player Management）
- 角色名模糊搜索
- 查看玩家详细信息（境界、灵石、仙玉、战力、月卡、消费记录等）
- 封禁/解封玩家（填写封禁原因）
- 重置玩家密码（需管理员手动输入新密码）

### 5. 兑换码管理（Redemption Codes）
- 生成新的兑换码（支持材料/丹药/功法/道具）
- 设置过期时间和最大使用次数
- 兑换码列表（含使用状态、过期状态）

### 6. 订单记录（Order History）
- 按角色名、日期范围过滤
- 列表显示：时间、玩家、物品、操作人、金额

## 所有可发放物品种类

| 类别 | 包含 |
|---|---|
| 材料 | 灵石、灵铁 |
| 货币/体力 | 仙玉、体力、天界令牌 |
| 丹药 | 15种丹药（疏经丹→鸿蒙丹） |
| 功法 | 21种功法（主动+被动），支持7种品质 |
| 道具 | 功法残卷、天机密令、仙界令牌、挑战书、灵石、天界令牌 |
| 灵田草药 | 14种草药（凝露草→仙灵果） |
| 灵田地块 | 直接增加灵田地块数量 |
| 附魔材料 | 14种BOSS材料（树妖精魄→混沌真炎） |
| 月卡 | 月卡/季卡/年卡（直接激活，叠加天数） |
| 炼丹炉 | 直接增加炉位 |

## 数据模型

### ItemPrice（物品定价）
- `itemType` — 物品种类（material/currency/pill/skill/item/herb/enchant/card/furnace）
- `itemName` — 物品名称
- `quality` — 品质（可选）
- `price` — 价格（人民币分）
- `currency` — 货币类型（jade/cny）
- `isActive` — 是否启用

### GmOrder（GM发放订单）
- `characterId/characterName` — 接收角色
- `playerName/playerId` — 对应用户
- `items[]` — 发放物品列表（含单价）
- `totalPrice` — 总价
- `operator/operatorName` — 操作管理员
- `status` — 完成/失败

## 文件依赖链

### 新增文件
1. `server/src/models/ItemPrice.ts` → `models/index.ts`
2. `server/src/models/GmOrder.ts` → `models/index.ts`
3. `server/src/services/GmService.ts` → `services/index.ts`
4. `server/src/controllers/GmController.ts` → `controllers/index.ts`
5. `server/src/routes/admin.ts` → `routes/index.ts`
6. `client/src/views/AdminView.vue`（重写）
7. `client/src/services/gameApi.ts`（新增 admin API 函数）

### 修改文件
1. `server/src/models/User.ts` — 添加 `isBanned/bannedReason/bannedAt/bannedBy` 字段
2. `server/src/routes/game.ts` — 移除旧的 admin 路由
3. `client/src/router/index.ts` — 已有 admin 路由保持不变

## API 端点

所有端点位于 `/api/admin/*`，需 admin 权限：

| 方法 | 路径 | 功能 |
|---|---|---|
| GET | /admin/player/search?q= | 搜索玩家 |
| GET | /admin/player/:characterId | 玩家详情 |
| POST | /admin/player/ban | 封禁玩家 |
| POST | /admin/player/unban | 解封玩家 |
| POST | /admin/player/reset-password | 重置密码 |
| GET | /admin/items | 可发放物品列表（含价格） |
| POST | /admin/items/send | 发放物品 |
| GET | /admin/prices | 所有定价 |
| POST | /admin/prices/set | 设置定价 |
| GET | /admin/orders | 订单列表 |
| GET | /admin/stats | 销售统计 |
| POST | /admin/redeem/generate | 生成兑换码 |
| GET | /admin/redeem/list | 兑换码列表 |
| GET | /admin/redeem/items | 兑换码可选物品 |
