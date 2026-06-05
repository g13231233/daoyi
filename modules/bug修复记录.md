# Bug 修复记录

## 2026-06-05

### 1. 红色功法可被选中合成（UI 未禁止）

**问题**：在宗门工坊的凝宝坛中，红色及以上稀有度的功法不应该被合成，但前端 UI 可以选中并提交，服务端虽然拒绝但返回的提示信息不明确。

**修复**：
- `toggleSkill()` — 点击红色功法时直接提示"红色及以上稀有度无法合成"并阻止选中
- `selectAllSkills()` — 全局全选排除红色及以上
- `selectRaritySkills()` — 按稀有度全选排除红色及以上
- `handleSynthesize()` — 合成前额外校验
- 模板 — 红色功法分组显示"不可合成"而非"可合成 N 次"，不显示"全选"按钮

**涉及文件**：`client/src/views/SectWorkshopView.vue`

---

### 2. 成就奖励包含修为

**问题**：所有成就奖励中都有修为（exp），需要移除。

**修复**：移除所有 62 处成就奖励中的 `{ type: 'exp', amount: N }`，保留灵石、灵碳和物品奖励。

**涉及文件**：`server/src/data/achievements.ts`

---

### 3. 背包装备弹窗不显示套装属性

**问题**：在背包中点击装备弹出详情时，套装属性区域不显示。原因是服务端 `getSetBonuses` API 只返回了**已装备**套装的属性数据，背包中的未装备装备查不到对应套装。

**修复**：`getSetBonusInfo` 改为遍历所有 `EQUIPMENT_SETS`（共 7 套），未装备的套装计数为 0 但保留所有 tier 描述，前端弹窗始终能展示完整套装属性。

**涉及文件**：`server/src/services/AttributeService.ts`

---

### 4. 背包功法弹窗图片错误

**问题**：背包中点击功法弹出的详情弹窗，功法图片使用了 `/img/daoyi.png`（游戏 logo）而非 `/img/gongfa.png`。

**修复**：将图片路径从 `/img/daoyi.png` 改为 `/img/gongfa.png`。

**涉及文件**：`client/src/components/BagPanel.vue`

---

### 5. 背包物品描述错误

**问题**：
- 天机密令描述错误地写为"用于炼制丹药"，实际用于在宝库中抽取丹药
- 功法残卷描述含有多余的"付费"二字

**修复**：更新两个物品的描述文本。

**涉及文件**：`client/src/components/BagPanel.vue`

---

### 6. 玄清丹效果数值错误

**问题**：玄清丹实际效果为获得 60% 升级所需经验，但玩家描述显示"获得升至下一级所需的全部经验"，需要改为 50%。

**修复**：服务器配置 `expToNext` 从 `0.6` 改为 `0.5`，客户端描述同步更新。

**涉及文件**：
- `server/src/types/game.ts`
- `client/src/components/BagPanel.vue`

---

### 7. 每日重置时间从 6 点改为凌晨 0 点

**问题**：所有每日重置逻辑使用早上 6 点作为重置时间，需改为凌晨 0 点。

**修复**：修改 cron 表达式、配置项、提示文本和文档。

**涉及文件**：
- `server/src/config/index.ts`
- `server/src/jobs/dailyReset.ts`
- `server/src/services/ShopService.ts`
- `client/src/views/ShopView.vue`
- `modules/后端架构文档.md`

---

### 8. 道奕擂台冷却结束缺全世界通知

**问题**：道奕擂台冷却（休战）结束后，没有通知全服玩家去占领，导致擂台空闲无人问津。

**修复**：在 `DaoYiArena` 模型新增 `cooldownNotified` 字段，`checkHoldReward()` 设置冷却时重置为 `false`，`getStatus()` 检测到冷却结束且未通知时，向世界频道发送公告。

**涉及文件**：
- `server/src/models/DaoYiArena.ts`
- `server/src/services/DaoYiService.ts`

---

### 9. 仙界首领刷新缺全世界通知

---

## 2026-06-05（上线前大修）

### 10. 部署配置加固（7项）

**问题**：docker-compose.yml 将 MongoDB(27017) 和 Redis(6379) 端口暴露给宿主机且无认证；JWT_SECRET 硬编码在 .env 中可能被打包进 Docker 镜像；Server 端口 3000 可从外网直连绕过 nginx SSL。

**修复**：
- 关闭 MongoDB/Redis 端口暴露（移出 ports:）
- 创建 `server/.dockerignore` 阻止 .env 和 node_modules 进镜像
- Server 端口绑定 `127.0.0.1:3000:3000`
- 四个容器加 healthcheck + depends_on condition: service_healthy
- 四个容器加 mem_limit（2G/512M/1G/256M）
- 加 gzip 压缩、安全头（X-Frame-Options、X-Content-Type-Options、Referrer-Policy、Permissions-Policy）
- 创建 `.env.example`

**涉及文件**：`docker-compose.yml`、`nginx.conf`、`server/.dockerignore`、`.env.example`

### 11. Server 稳定性加固（4项）

**问题**：无全局未捕获异常处理（静默崩溃）；无 graceful shutdown MongoDB 断连；Express 无 trust proxy（nginx 反代后 req.ip 永远是容器 IP）；CORS_ORIGIN 硬编码。

**修复**：
- 加 `process.on('unhandledRejection')` + `uncaughtException`
- graceful shutdown 补 `mongoose.disconnect()` + `io.close()`
- `app.set('trust proxy', true)`
- `CORS_ORIGIN`、`MONGODB_URI`、`REDIS_URL` 改为 `${VAR:-default}` 变量化
- MongoDB URI 启动日志脱敏（不再打印完整连接串）

**涉及文件**：`server/src/index.ts`、`server/src/app.ts`、`docker-compose.yml`

### 12. 安全加固（4项）

**问题**：auth 路由无 rate limiting（express-rate-limit 已装但未用）；JWT_SECRET 有硬编码 `'default-secret'` 回退；GM/宗门搜索含 ReDoS 漏洞；市场 mail 失败静默吞错误。

**修复**：
- auth 路由加 rate limit（每 IP 每分钟 10 次）
- 删除 JWT_SECRET 的 `'default-secret'` 回退（缺失则启动抛错）
- 新建 `utils/regex.ts` 导出 `escapeRegex()`，修复 GmService + SectService 两处正则注入
- 市场 mail 失败改为 `console.error`
- Dockerfile 改为多阶段构建，`npm ci` → `npm ci --production` 缩小镜像

**涉及文件**：`server/src/routes/auth.ts`、`server/src/utils/jwt.ts`、`server/src/config/index.ts`、`server/src/utils/regex.ts`（新建）、`server/src/services/GmService.ts`、`server/src/services/SectService.ts`、`server/src/services/MarketService.ts`、`server/Dockerfile`

### 13. 并发竞态修复（4项）

**问题**：
- 市场购买：两人同时买同一商品各买走一份
- 抽奖：先 `$inc` 扣再判断负值回滚，非原子
- 竞技场排位：并发结算 rank 赋值混乱
- 组队战斗：`endTeamBattle`(async) 执行中 `restartBattle` 可并发重置房间

**修复**：
- 市场：`findOneAndUpdate` + `{ quantity: $gte: n }` 条件原子扣减；先扣 listing 再扣灵石，灵石不足时恢复 listing
- 抽奖：`findOneAndUpdate` 加 `{ $gte: 1 }` 条件，不够就不扣无需回滚
- 竞技场：3 步 swap 全改为 `findOneAndUpdate` 带条件；无资格玩家抢位失败直接返回
- 组队战斗：`isEnding` 互斥锁防止 end/restart 并发

**涉及文件**：`server/src/services/MarketService.ts`、`server/src/services/ShopService.ts`、`server/src/services/ArenaService.ts`、`server/src/services/TeamBattleService.ts`

### 14. 时区修复（5项）

**问题**：服务器可能在 UTC 时区运行，但 QuestService/MarketService/ShopService 用本地时区方法计算"今天"，dailyReset cron 无 timezone 参数，导致每日重置/签到/任务刷新在错误时间触发。

**修复**：
- QuestService：`getDateStr`/`getWeekInfo` 改为 UTC+8 偏移 + `getUTC*()`
- MarketService：3 处 `setHours(0,0,0,0)` 改为 `chinaMidnight()`（北京时间凌晨 UTC 时间戳）
- ShopService：3 处 `getFullYear/getMonth/getDate` 改为 `getChinaDateStr()`
- `dailyReset.ts`：cron 加 `{ timezone: 'Asia/Shanghai' }`；旧记录清理由 `setDate(getDate()-7)` 改为 `Date.now() - 7*86400000`
- 修正 `dailyReset.ts` cron 回调截断 bug（修复 timezone 选项时引入，导致每日重置永不执行）

**涉及文件**：`server/src/services/QuestService.ts`、`server/src/services/MarketService.ts`、`server/src/services/ShopService.ts`、`server/src/jobs/dailyReset.ts`

### 15. import 顺序导致 JWT_SECRET 读不到 .env

**问题**：`index.ts` 中 `import { httpServer } from './app'` 先于 `import { config } from './config'` 执行，导致 `jwt.ts` 运行时 `dotenv.config()` 尚未调用，`JWT_SECRET` 为 undefined。

**影响**：.env 里的 JWT_SECRET 从未被真正使用过，jwt.ts 一直用 `'default-secret'`。原代码因有 fallback 掩盖了此问题。

**修复**：交换 import 顺序，使 `config/index.ts`（触发 dotenv）先于 `app.ts`（触发 jwt.ts）加载。

**涉及文件**：`server/src/index.ts`

### 16. 跨平台品质排序问题

**问题**：CharacterService 中 4 处 `passiveSkills.sort(...)` 用 `.localeCompare()` 对中文品质名（"白色"~"彩色"）排序，在 Alpine Linux 上可能排错顺序，导致最佳被动选错。

**修复**：改为 `EQUIPMENT_QUALITIES.indexOf()` 数字索引比较。

**涉及文件**：`server/src/services/CharacterService.ts`

### 17. 登录锁竞态 + tokenVersion 非原子

**问题**：`loginAttempts += 1` 和 `tokenVersion += 1` 都是读-改-写模式，并发请求可绕过锁或共享 tokenVersion。

**修复**：`loginAttempts` 改为 `findOneAndUpdate` + `$inc` + 条件 `$lt: LOCK_THRESHOLD`；`tokenVersion` 改为 `findByIdAndUpdate` + `$inc`。

**涉及文件**：`server/src/services/AuthService.ts`

**问题**：仙界首领被击败后，经过冷却重新刷新时没有通知全服玩家。

**修复**：在 `HeavenBossService` 中新增 `notifiedBossId` 变量追踪已通知的 Boss ID，`getOrCreateBoss()` 检测到 Boss 刷新时向世界频道发送公告。

**涉及文件**：`server/src/services/HeavenBossService.ts`
