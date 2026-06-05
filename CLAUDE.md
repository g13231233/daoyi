## 前端主题
<game_ui_theme>
始终使用以下风格设计游戏 UI：
- 游戏类型：仙侠/修仙
- 配色：深色背景（#0a0a0f），玉青色主色（#6ee7b7 偏青），金色为辅（#d4a574），灵气光晕用半透明青白渐变
- 字体：标题用衬线/书法感字体，正文用清秀字体
- UI 风格：水墨留白 + 古卷质感，边框用毛笔笔触感，背景用云雾/山水的淡入效果
- 避免：紫渐变、圆角卡片、现代扁平风格
</game_ui_theme>

## 语言

始终使用中文（简体中文）与用户交流，包括思考过程、代码注释和所有输出。

## 项目架构

道弈（Daoyi）—— Vue 3 + Pinia SPA 前端 + Express/Mongoose/Socket.IO 后端修仙游戏。

```
client/src/          Vue 3 前端
server/src/          Express 后端
  config/            配置（数据库、Redis、游戏常量）
  middleware/         JWT 鉴权、admin 校验、错误处理
  models/            Mongoose 模型（26 个），统一在 models/index.ts 导出
  services/          业务逻辑层（28 个），统一在 services/index.ts 导出
  controllers/       请求处理层（27 个），统一在 controllers/index.ts 导出
  routes/            路由注册：auth / character / game / title / sect
  socket/            Socket.IO 事件处理
  jobs/              Cron 定时任务（含 autoBreakthrough 每2分钟扫描年卡用户）
  types/game.ts      游戏核心常量（境界、品质、地图、怪物、技能、丹药、套装）
  data/titles.ts     称号配置
modules/             功能文档（40+ 篇，做功能前先查阅）
```

## 文件依赖链（新增功能时一并修改）

### 新增后端功能（如新系统）
1. `server/src/models/Xxx.ts` → 加入 `models/index.ts` 的 export
2. `server/src/services/XxxService.ts` → 加入 `services/index.ts` 的 export
3. `server/src/controllers/XxxController.ts` → 加入 `controllers/index.ts` 的 export
4. `server/src/routes/game.ts`（或对应路由文件）注册 endpoint，用 `.bind(this)`
5. `client/src/services/gameApi.ts` 添加客户端 API 函数
6. 若涉及新数据类型 → 更新 `server/src/types/game.ts` 和 `client/src/utils/constants.ts`
7. 若涉及任务系统数据 → 更新 `server/src/data/quests.ts`

### 新增管理后台功能（GM 系统）
1. `server/src/services/GmService.ts` 添加业务方法 → 加入 `services/index.ts`
2. `server/src/controllers/GmController.ts` 添加处理器 → 加入 `controllers/index.ts`
3. `server/src/routes/admin.ts` 注册 endpoint（已有 authMiddleware + requireAdmin）
4. `client/src/services/gameApi.ts` 添加 admin API 函数（路径前缀 /admin）
5. `client/src/views/AdminView.vue` 更新对应 tab

### 新增前端页面
1. `client/src/views/XxxView.vue` 创建视图组件
2. `client/src/router/index.ts` 添加路由（lazy import + meta: requiresAuth/requiresCharacter/requiresAdmin）
3. 如需导航入口 → 更新 `client/src/utils/constants.ts` 中的 NAV_ITEMS
4. 如需新 API → 更新 `client/src/services/gameApi.ts`
5. 若为独立页面（不带游戏导航栏）→ 更新 `client/src/App.vue` 的 `isGmAdminRoute` 条件和模板渲染

### 新增战斗系统（遵循 start/tick/finish 三阶段模式）
1. 后端：在 `game.ts` 注册路由 → 控制器添加 start/tick/finish → 服务层实现逻辑
2. 核心战斗引擎在 `BattleShared.ts`（processTick / useSkill），所有战斗共用
3. 前端：gameApi.ts 加三个函数 → 创建 View（参考 BattleView / TowerView 模式）
4. 战斗中每 tick 发送 `{ player, monsters, skills, skillIndex? }`，服务器返回更新状态

### 现有路由列表（game.ts）
- `/equipment/enhance` — 装备强化，消耗灵铁+灵石
- `/equipment/inherit` — 强化继承，转移强化等级到新装备（消耗灵石）
- `/equipment/decompose` — 装备分解
- `/bag/use-item` — 使用物品（丹药等）
- `/battle/*` — 战斗 start/tick/skill/finish
- `/alchemy/*` — 炼丹系统
- `/farm/*` — 灵田系统
- `/tower/*` — 通天塔
- `/daoyi/*` — 道奕擂台（status/occupy/start-battle/tick/finish-battle/exchange）
- `/daily-checkin/*` — 每日签到（status/sign/makeup）
- `/quests/*` — 任务系统（list/claim/report-progress）
- `/mails/*` — 邮件列表/领取/删除/标记已读/全部标记已读
- `/market/*` — 坊市（listings浏览/my-listings我的上架/list上架/cancel下架/buy购买/info市场信息/expand-slot扩展货架）
- `/skill-tree/*` — 技能树（getInfo/allocate/reset）

### 现有路由列表（admin.ts，独立路由文件，requireAdmin）
- `/admin/player/*` — 玩家搜索/详情/封禁/解封/重置密码
- `/admin/items/*` — 可发放物品列表/发送物品
- `/admin/prices/*` — 物品定价管理
- `/admin/orders` — 订单列表
- `/admin/stats` — 销售统计
- `/admin/redeem/*` — 兑换码管理（生成/列表/可选物品）

### 独立管理后台页面（GM Admin）
- `client/src/views/GmAdminView.vue` — 左侧栏+右侧内容布局的独立管理后台
- 路由 `/gm-admin`，`meta: { requiresAuth: true, requiresAdmin: true }`（无需角色）
- 在 `App.vue` 中：`isGmAdminRoute` computed 控制不渲染游戏导航栏，跳过角色检测
- 功能与 `AdminView.vue` 一致，但独立于游戏 UI

## 编码约定

### 后端
- 控制器：class + `export const xxxController = new XxxController()`，路由注册用 `.bind(this)`
- 服务：class + `export const xxxService = new XxxService()`，业务逻辑全部在 service 层
- 错误：throw `new AppError(code, message)`，由 errorHandler 中间件统一捕获
- 成功响应：`{ code: 0, message: '成功', data: ... }`
- 错误响应：`{ code: number, message: string, data: null }`
- 控制器入口统一用 `requireCharacter(req.user!.userId)` 获取当前角色
- Models 统一开启 `timestamps: true`，MongoDB _id 作为默认主键

### 前端
- Pinia store 用 Composition API：`defineStore('name', () => { ... })`
- API 调用统一走 `client/src/services/gameApi.ts`（axios 封装，自动注入 token 和 401 处理）
- 路由 meta：`requiresAuth`（默认 true）、`requiresCharacter`（默认 false）、`requiresAdmin`（默认 false）
- 导航锁定：进入页面时 `lockNav()`，离开时 `unlockNav()`，防止快速点击
- Socket 单例：`client/src/services/socket.ts` 模块级变量，Not stored in Pinia
- HP 轮询：`useCharacterStore` 内置 3 秒轮询，通过 pauseHpPolling/resumeHpPolling 控制
- 组件命名：`XxxView.vue` 放 views/，`XxxComponent.vue` 放 components/，战斗组件放 components/battle/
- 弹窗用 `<Teleport to="body">`

## Token 警戒

当前对话 token 用量超过 50 万时，提醒我开新窗口继续。

## 自动文档维护

每次对项目进行任何修改（新增功能、修改代码、删除功能、重构等）后，自动执行以下操作：

1. **更新 CLAUDE.md** — 如果新增了系统/功能，更新「文件依赖链」和「项目关键常量位置」表
2. **新建文档** — 如果新增了独立系统或复杂功能，新建 `.md` 文档统一放在 `modules/` 目录下，不允许放在根目录
3. **删除过时内容** — 如果删除了功能/页面/系统，同步清理文档中的对应条目
4. **更新常量索引** — 如果修改了 `types/game.ts`、`config/index.ts`、`data/titles.ts`、`utils/constants.ts` 等文件，同步更新「项目关键常量位置」表

原则：不让用户提醒，改完代码就改文档。

## 常用命令

```bash
# 前端开发
cd client && npm run dev          # Vite 开发服务器 :5173，代理 /api -> :3003

# 后端开发
cd server && npm run dev          # ts-node-dev 热重载

# 前端构建
cd client && npm run build

# 后端构建
cd server && npm run build

# E2E 测试（项目根目录）
npm run test:e2e

# Docker 部署
docker-compose up -d              # MongoDB 7 + Redis 7 + Server + Nginx
```

## 功能文档索引

`modules/` 目录下有 40+ 个功能文档，做相关功能前先查阅对应文档：

| 模块 | 文档 |
|---|---|
| 核心系统 | [境界模块](modules/境界模块.md)、[角色信息模块](modules/角色信息模块.md)、[角色属性系统](modules/角色属性系统.md)、[创建角色模块](modules/创建角色模块.md)、[灵石系统](modules/灵石系统.md)、[体力模块](modules/体力模块.md)、[每日重置模块](modules/每日重置模块.md)、[头像模块](modules/头像模块.md)、[成就模块](modules/成就模块.md) |
| 战斗 | [战斗模块](modules/战斗模块.md)、[掉落模块](modules/掉落模块.md)、[组队模块](modules/组队模块.md)、[仙界首领模块](modules/仙界首领模块.md)、[通天塔模块](modules/通天塔模块.md) |
| 装备 | [装备模块](modules/装备模块.md)、[装备强化模块](modules/装备强化模块.md)、[分解模块](modules/分解模块.md)、[套装](/modules/装备模块.md) |
| 功法 | [功法模块](modules/功法模块.md) |
| 丹药 | [丹药模块](modules/丹药模块.md) |
| 玩法 | [地图模块](modules/地图模块.md)、[怪物模块](modules/怪物模块.md)、[洞府模块](modules/洞府模块.md)、[宝库模块](modules/宝库模块.md)、[斩仙台模块](modules/斩仙台模块.md)、[道奕模块](modules/道奕模块.md)、[灵田模块](modules/灵田模块.md)、[炼丹模块](modules/炼丹模块.md)、[每日签到模块](modules/每日签到模块.md)、[月卡模块](modules/月卡模块.md)、[任务模块](modules/任务模块.md)、[技能树模块](modules/技能树模块.md) |
| 社交 | [聊天模块](modules/聊天模块.md)、[邮件模块](modules/邮件模块.md)、[通知模块](modules/通知模块.md)、[宗门模块](modules/宗门玩法策划文档.md)（含宗门商店）、[宗门工坊](modules/宗门工坊模块.md) |
| 经济 | [交易行模块](modules/交易行模块.md)、[灵宝阁模块](modules/灵宝阁模块.md) |
| 运营 | [GM管理后台模块](modules/GM管理后台模块.md)、[兑换码模块](modules/兑换码模块.md)、[在线玩家模块](modules/在线玩家模块.md) |
| 技术 | [前端架构文档](modules/前端架构文档.md)、[后端架构文档](modules/后端架构文档.md)、[数据库设计文档](modules/数据库设计文档.md)、[通信协议文档](modules/通信协议文档.md)、[部署架构文档](modules/部署架构文档.md)、[技术栈文档](modules/技术栈文档.md)、[全局UI_UX设计](modules/全局UI_UX设计.md) |
| 历史/参考 | [称号系统策划文档](modules/称号系统策划文档.md)、[宗门玩法策划文档](modules/宗门玩法策划文档.md)、[地图和怪物数据文档](modules/地图和怪物数据文档.md)（均为策划草案，以代码实现为准） |
| 运维 | [游戏问题修复文档](modules/游戏问题修复文档.md)（Bug 修复追踪） |
| 速查 | [速查表汇总](modules/速查表汇总.md) |

## 错误码范围

所有业务错误统一使用 `throw new AppError(code, message)`，由 errorHandler 中间件捕获。错误码范围如下：

| 范围 | 系统 | 说明 |
|---|---|---|
| 1001-1006 | 认证/参数 | 用户名已存在、密码错误、账号锁定、参数校验失败等 |
| 2001-2004 | 角色 | 角色名已存在、角色不存在等 |
| 3001-3010 | 修炼/突破 | 经验不足、突破丹不足、冷却中、修炼冲突、战斗中无法修炼等 |
| 4001-4006 | 功法/宗门/装备强化 | 功法不存在、槽已满、贡献不足、冷却中、强化已达上限、灵铁不足 |
| 5001-5003 | 邮件 | 邮件不存在、已领取、背包已满 |
| 6001-6010 | 斩仙台 | 位置已被占领、不能挑战自己、防守方不存在等 |
| 6001-6005 | 兑换码（冲突） | 与斩仙台共用 60xx 范围，注意区分 |
| 6101-6109 | 道奕擂台 | 擂台已被占领、需要挑战书、今日次数已达上限等 |
| 7001-7003 | 宝库 | 次数上限、体力不足 |
| 8001-8012 | 组队/队伍战斗 | 已在队伍中、队伍不存在、战斗已开始、队长权限等 |
| 9001-9016 | 宗门/交易行/背包/灵田 | 宗门不存在、权限不足、上架数量上限、灵石不足、灵田操作错误等 |
| 9017-9020 | 交易行/货架 | 每日购买额度已达上限、货架容量已达上限、灵铁不足、每日上架次数已达上限 |
| 9501-9505 | 炼丹 | 无空闲炉位、丹药未解锁、材料不足、丹炉已达上限、灵石不足 |
| 9601-9604 | 每日签到 | 今日已签到、签到天数无效、补签次数已达上限、灵石不足 |
| 9701-9705 | 任务系统 | 任务不存在、未知任务类型、任务未解锁、已领取过奖励、任务条件未满足 |
| 9999 | 内部错误 | 未捕获异常 |

> 新增功能使用错误码时，避开已有范围，避免冲突。

## 前后端数据同步规则

以下常量在服务端和客户端**各自维护一份**，修改一端时必须同步修改另一端：

| 常量 | 服务端位置 | 客户端位置 | 同步要求 |
|---|---|---|---|
| 境界列表（12 层） | `server/src/config/index.ts`（REALMS） | `client/src/utils/constants.ts`（REALMS） | 名称、顺序完全一致 |
| 装备品质（7 阶） | `server/src/types/game.ts`（EQUIPMENT_QUALITIES） | `client/src/utils/constants.ts`（EQUIPMENT_QUALITIES） | 颜色、名称一致 |
| 装备部位（8 个） | `server/src/types/game.ts`（EQUIPMENT_SLOTS） | `client/src/utils/constants.ts`（EQUIPMENT_SLOTS） | 顺序、名称一致 |
| 地图名称 | `server/src/types/game.ts`（MAP_CONFIG.name） | `client/src/utils/constants.ts`（MAP_NAMES） | 名称、id 对应 |
| 装备套装（7 套，每主题固定品质 T1=白→T7=彩） | `server/src/types/game.ts`（EQUIPMENT_SETS） | 客户端无（setName 来自 API） | 服务端独有 |
| 套装主题名（T1-T7） | `server/src/types/game.ts`（SET_THEMES） | `client/src/utils/constants.ts`（SET_THEMES）+ `client/src/views/MapView.vue`（PIECE_NAMES） | 顺序、名称完全一致 |
| 丹药配置（含忘尘丹） | `server/src/types/game.ts`（PILL_CONFIG） | `client/src/utils/constants.ts`（PILL_QUALITIES） | 名称对应 |
| 技能树配置 | `server/src/types/game.ts`（SKILL_TREE_EFFECTS） | `client/src/utils/constants.ts`（SKILL_TREE_BRANCHES） | 每级效果数值一致 |
| 丹药固定品质 | `server/src/types/game.ts`（PILL_QUALITIES） | `client/src/utils/constants.ts`（PILL_QUALITIES） | 名称、品质完全一致 |
| 灵田草药 | `server/src/types/game.ts`（FARM_HERBS） | `client/src/utils/constants.ts`（FARM_HERBS） | id 完全一致 |
| 丹药配方 | `server/src/types/game.ts`（PILL_RECIPES） | `client/src/utils/constants.ts`（PILL_RECIPES） | pillName/herbName/quantity/unlockLevel 完全一致 |
| BOSS附魔材料（14种） | `server/src/types/game.ts`（ENCHANT_MATERIALS） | `client/src/utils/constants.ts`（ENCHANT_MATERIALS） | 名称、效果完全一致 |

以下仅在服务端定义，客户端通过 API 获取（无需同步）：
- `MONSTER_CONFIG`、`ACTIVE_SKILLS`、`PASSIVE_SKILLS`（客户端只存已装备的技能 ID）
- `EQUIPMENT_PIECE_NAMES`、`TOWER_BASE_MONSTER`

客户端独有（无需同步到服务端）：
- `NAV_ITEMS`、`MAP_BACKGROUNDS`、配色常量

## 项目关键常量位置

| 内容 | 位置 |
|---|---|
| 境界定义（12 层） | `server/src/config/index.ts` + `client/src/utils/constants.ts` |
| 装备品质（7 阶） | `server/src/types/game.ts` + `client/src/utils/constants.ts` |
| 装备部位（8 个） | `server/src/types/game.ts` + `client/src/utils/constants.ts` |
| 地图配置（12 个） | `server/src/types/game.ts` |
| 怪物配置（72 个） | `server/src/types/game.ts` |
| 装备套装（7 套，每主题固定品质 T1=白→T7=彩） | `server/src/types/game.ts`（EQUIPMENT_SETS 由 buildEquipmentSets 生成） |
| 套装主题（7 个，T1-T7 索引） | `server/src/types/game.ts`（SET_THEMES）+ `client/src/utils/constants.ts`（SET_THEMES） |
| 主动技能（6 个） | `server/src/types/game.ts` |
| 被动技能（14 个） | `server/src/types/game.ts` |
| 丹药配置（16 种） | `server/src/types/game.ts` |
| 炼丹配方（16 种） | `server/src/types/game.ts`（PILL_RECIPES）+ `client/src/utils/constants.ts`（PILL_RECIPES） |
| 丹药固定品质（16 种） | `server/src/types/game.ts`（PILL_QUALITIES）+ `client/src/utils/constants.ts`（PILL_QUALITIES） |
| 灵田草药配置（14 种） | `server/src/types/game.ts` + `client/src/utils/constants.ts` |
| 灵田扩地常量（仙玉阈值/价格/最大地块） | `server/src/types/game.ts`（FARM_EXPAND_JADE_THRESHOLD / FARM_EXPAND_JADE_COST / FARM_MAX_PLOTS） |
| 炼丹炉扩炉常量（仙玉阈值/价格/最大丹炉） | `server/src/types/game.ts`（ALCHEMY_FURNACE_JADE_THRESHOLD / ALCHEMY_FURNACE_JADE_COST / ALCHEMY_MAX_FURNACES） |
| BOSS附魔材料（14 种） | `server/src/types/game.ts`（ENCHANT_MATERIALS）+ `client/src/utils/constants.ts`（ENCHANT_MATERIALS） |
| 技能树配置（4 分支 × 12 级） | `server/src/types/game.ts`（SKILL_TREE_EFFECTS）+ `client/src/utils/constants.ts`（SKILL_TREE_BRANCHES） |
| 成就配置 | `server/src/data/achievements.ts` |
| 任务配置 | `server/src/data/quests.ts` |
| 称号配置 | `server/src/data/titles.ts` |
| 导航项 | `client/src/utils/constants.ts`（NAV_ITEMS） |
| 服务器游戏常量 | `server/src/config/index.ts` |

## 部署（已过期 — 服务器已到期）

> ⚠️ 原生产服务器 `8.160.167.128`（daoyidle.com）已到期，以下信息仅作参考，待新服务器到位后更新。

| 项目 | 信息 |
|---|---|
| 原生产服务器 | `8.160.167.128`（已过期） |
| SSH 密钥 | `~/.ssh/daoyi_deploy`（位于本地开发机） |
| 登录用户 | `root` |
| 项目路径 | `/opt/daoyi/` |
| 部署方式 | Docker Compose（`/opt/daoyi/docker-compose.yml`） |
| Nginx 静态文件 | 本地 `client/dist/` → SCP → 服务器 `/opt/daoyi/client/dist/`（Nginx bind mount 自动生效） |
| 前端部署命令 | `cd client && npm run build && scp -i ~/.ssh/daoyi_deploy -r client/dist/index.html root@8.160.167.128:/opt/daoyi/client/dist/ && scp -i ~/.ssh/daoyi_deploy -r client/dist/assets/ root@8.160.167.128:/opt/daoyi/client/dist/` |
| 后端部署命令 | `cd server && npm run build && scp -i ~/.ssh/daoyi_deploy -r server/src server/package.json server/package-lock.json server/tsconfig.json root@8.160.167.128:/opt/daoyi/server/ && ssh -i ~/.ssh/daoyi_deploy root@8.160.167.128 "cd /opt/daoyi && docker compose build server && docker compose up -d server"` |
| 容器 | daoyi-server-1 / daoyi-nginx-1 / daoyi-redis-1 / daoyi-mongodb-1 |

## 部署前检查清单（已过期）

> ⚠️ 以下检查项对应原生产服务器，待新服务器到位后重新整理。

- [ ] **前端构建** — `cd client && npm run build` 无报错
- [ ] **后端类型检查** — `cd server && npx tsc --noEmit` 无报错
- [ ] **文件大小写** — 新增的文件名没有大小写混用（Windows 不敏感但 Linux 敏感）
- [ ] **环境变量** — `.env.production` 里的 API 地址指向生产域名（非 localhost）
- [ ] **依赖锁定** — 新增依赖已 `npm install --save`，`package-lock.json` 已提交
- [ ] **Docker 一致性** — 本地用 `docker compose up` 跑一遍验证，不跳过容器
- [ ] **安全组** — 服务器开放了 80（HTTP）、443（HTTPS）、3003（后端 API）
- [ ] **服务器时间** — `timedatectl` 检查时区正确（UTC+8）
- [ ] **部署后先看日志** — `docker compose logs -f`（不是先点页面）
- [ ] **CI 流水线**（若有）— 确认 Git Actions / 其他 CI 步骤全部通过
