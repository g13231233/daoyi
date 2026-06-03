import http from './http'

// Character
export async function createCharacter(name: string, gender: string) {
  return http.post('/character/create', { name, gender })
}

export async function getCharacterInfo() {
  return http.get('/character/info')
}

export async function breakthrough(pillCount = 0) {
  return http.post('/character/breakthrough', { pillCount })
}

export async function toggleCultivation() {
  return http.post('/character/toggle-cultivation', {})
}

export async function syncCultivationExp(expGained: number) {
  return http.post('/character/cultivate/sync', { expGained })
}

export async function claimOfflineExp() {
  return http.get('/character/online-exp')
}

export async function uploadAvatar(avatarBase64: string) {
  return http.post('/character/avatar', { avatar: avatarBase64 })
}

export async function getSetBonuses() {
  return http.get('/character/set-bonuses')
}

// Maps
export async function getMaps() {
  return http.get('/game/maps', { params: { characterId: localStorage.getItem('characterId') } })
}

export async function getMapMonsters(mapId: number) {
  return http.get(`/game/maps/${mapId}/monsters`)
}

// Equipment
export async function getEquipment() {
  return http.get('/game/equipment/list')
}

export async function equipItem(equipmentId: string) {
  return http.post('/game/equipment/equip', { equipmentId })
}

export async function unequipItem(equipmentId: string) {
  return http.post('/game/equipment/unequip', { equipmentId })
}

export async function decomposeItems(equipmentIds: string[]) {
  return http.post('/game/equipment/decompose', { equipmentIds })
}

export async function decomposeAllByQuality(quality: string) {
  return http.post('/game/equipment/decompose/all', { quality })
}

export async function enhanceEquipment(equipmentId: string) {
  return http.post('/game/equipment/enhance', { equipmentId })
}

export async function toggleEquipmentLock(equipmentId: string) {
  return http.post('/game/equipment/toggle-lock', { equipmentId })
}

export async function toggleSkillLock(skillId: string) {
  return http.post('/game/skills/toggle-lock', { skillId })
}

// Bag
export async function getBag() {
  return http.get('/game/bag')
}

export async function expandBag() {
  return http.post('/game/bag/expand', {})
}

export async function useItem(itemType: string, itemId: string, quantity = 1) {
  return http.post('/game/bag/use-item', { itemType, itemId, quantity })
}

export async function getBagBuffs() {
  return http.get('/game/bag/buffs')
}

// Skills
export async function getSkills() {
  return http.get('/game/skills')
}

export async function equipSkill(skillId: string) {
  return http.post('/game/skills/equip', { skillId })
}

export async function unequipSkill(skillId: string) {
  return http.post('/game/skills/unequip', { skillId })
}

export async function unequipAllSkills() {
  return http.post('/game/skills/unequip-all', {})
}

export async function getSkillSchemes() {
  return http.get('/game/skills/schemes')
}

export async function saveSkillScheme(schemeIndex: number, name: string, skillIds: string[]) {
  return http.post('/game/skills/schemes/save', { schemeIndex, name, skillIds })
}

export async function switchSkillScheme(schemeIndex: number) {
  return http.post('/game/skills/schemes/switch', { schemeIndex })
}

// Mail
export async function getMails() {
  return http.get('/game/mails')
}

export async function claimMail(id: string) {
  return http.post(`/game/mails/claim/${id}`, {})
}

export async function claimAllMail() {
  return http.post('/game/mails/claim-all', {})
}

export async function deleteMail(id: string) {
  return http.delete(`/game/mails/${id}`, {})
}

export async function deleteReadMails() {
  return http.post('/game/mails/delete-read', {})
}

export async function markMailRead(id: string) {
  return http.post(`/game/mails/mark-read/${id}`, {})
}

export async function markAllMailRead() {
  return http.post('/game/mails/mark-all-read', {})
}

// Character public info (click player name feature)
export async function getCharacterPublicInfo(characterId: string) {
  return http.get(`/character/public/${characterId}`)
}

// Arena
export async function getArenaRanking() {
  return http.get('/game/arena/ranking')
}

export async function arenaOccupy(rank: number) {
  return http.post('/game/arena/occupy', { rank })
}

export async function arenaSetDefenseScheme(schemeIndex: number) {
  return http.post('/game/arena/defense-scheme', { schemeIndex })
}

export async function arenaStartBattle(targetRank: number) {
  return http.post('/game/arena/start-battle', { targetRank })
}

export async function arenaBattleTick(player: any, monsters: any[], skills: any[], skillIndex?: number) {
  return http.post('/game/arena/tick', { player, monsters, skills, skillIndex })
}

export async function arenaFinishBattle(targetRank: number, victory: boolean) {
  return http.post('/game/arena/finish-battle', { targetRank, victory })
}

// DaoYi Arena (道奕)
export async function getDaoYiStatus() {
  return http.get('/game/daoyi/status')
}

export async function daoYiOccupy() {
  return http.post('/game/daoyi/occupy', {})
}

export async function daoYiStartBattle() {
  return http.post('/game/daoyi/start-battle', {})
}

export async function daoYiBattleTick(player: any, monsters: any[], skills: any[], skillIndex?: number) {
  return http.post('/game/daoyi/tick', { player, monsters, skills, skillIndex })
}

export async function daoYiFinishBattle(victory: boolean) {
  return http.post('/game/daoyi/finish-battle', { victory })
}

export async function daoYiExchange(itemName: string) {
  return http.post('/game/daoyi/exchange', { itemName })
}

// Treasure
export async function getTreasureCurrent() {
  return http.get('/game/treasure/current')
}

export async function getTreasurePool() {
  return http.get('/game/treasure/pool')
}

export async function joinTreasure() {
  return http.post('/game/treasure/join', {})
}

export async function getTreasureRecords() {
  return http.get('/game/treasure/records')
}

// Shop
export async function getShopStatus() {
  return http.get('/game/shop/status')
}

export async function drawSkill(paid: boolean = false) {
  return http.post('/game/shop/draw/skill', { paid })
}

export async function drawPill(paid: boolean = false) {
  return http.post('/game/shop/draw/pill', { paid })
}

// Battle
export async function startBattle(mapId: number) {
  return http.post('/game/battle/start', { mapId })
}

export async function battleTick(player: any, monsters: any[], skills: any[], skillIndex?: number) {
  return http.post('/game/battle/tick', { player, monsters, skills, skillIndex })
}

export async function battleUseSkill(skillIndex: number, player: any, monsters: any[], skills: any[]) {
  return http.post('/game/battle/skill', { skillIndex, player, monsters, skills })
}

export async function finishBattle(mapId: number, victory: boolean, extraExpPct = 0, currentHp?: number) {
  return http.post('/game/battle/finish', { mapId, victory, extraExpPct, currentHp })
}

// Cave
export async function getAttributes() {
  // Using character info for attributes
  return http.get('/character/info')
}

// Leaderboard
export async function getLeaderboard(type: 'cultivation' | 'wealth' | 'tower' | 'power' | 'sect' | 'arena' = 'cultivation') {
  const params: any = { type }
  return http.get('/game/leaderboard', { params })
}

// Market
export async function getMarketListings(params?: { itemType?: string; quality?: string; search?: string; sortBy?: string; page?: number; pageSize?: number }) {
  return http.get('/game/market/listings', { params })
}

export async function getMyMarketListings() {
  return http.get('/game/market/my-listings')
}

export async function listMarketItem(itemType: string, itemId: string, price: number, quantity = 1) {
  return http.post('/game/market/list', { itemType, itemId, price, quantity })
}

export async function cancelMarketListing(listingId: string) {
  return http.post('/game/market/cancel', { listingId })
}

export async function buyMarketItem(listingId: string, quantity?: number) {
  const body: any = { listingId }
  if (quantity) body.quantity = quantity
  return http.post('/game/market/buy', body)
}

export async function getMarketInfo() {
  return http.get('/game/market/info')
}

export async function expandMarketSlot() {
  return http.post('/game/market/expand-slot')
}

// Team
export async function getCurrentTeam() {
  return http.get('/game/team/current')
}

export async function getTeamInfo(teamId: string) {
  return http.get(`/game/team/${teamId}`)
}

export async function listTeams(mapId?: number) {
  const params: any = {}
  if (mapId) params.mapId = mapId
  return http.get('/game/team/list', { params })
}

export async function createTeam(mapId: number) {
  return http.post('/game/team/create', { mapId })
}

export async function joinTeam(teamId: string) {
  return http.post('/game/team/join', { teamId })
}

export async function leaveTeam(teamId: string) {
  return http.post('/game/team/leave', { teamId })
}

export async function startTeamBattle(teamId: string) {
  return http.post('/game/team/start-battle', { teamId })
}

// Redemption code
export async function redeemCode(code: string) {
  return http.post('/game/redeem', { code })
}

// Tower (通天塔)
export async function getTowerProgress() {
  return http.get('/game/tower/progress')
}

export async function getTowerFloorInfo(floor: number) {
  return http.get(`/game/tower/floor/${floor}`)
}

export async function startTowerFloor(floor: number) {
  return http.post('/game/tower/start', { floor })
}

export async function towerTick(player: any, monsters: any[], skills: any[], skillIndex?: number) {
  return http.post('/game/tower/tick', { player, monsters, skills, skillIndex })
}

export async function towerUseSkill(skillIndex: number, player: any, monsters: any[], skills: any[]) {
  return http.post('/game/tower/skill', { skillIndex, player, monsters, skills })
}

export async function finishTowerFloor(floor: number, victory: boolean) {
  return http.post('/game/tower/finish', { floor, victory })
}

// Adventure (历练)
export async function startAdventure() {
  return http.post('/character/adventure/start', {})
}

export async function endAdventure() {
  return http.post('/character/adventure/end', {})
}

export async function getAdventureStatus() {
  return http.get('/character/adventure/status')
}

// ════════════════════════════════════════
// Admin - GM 管理后台（/admin/*）
// ════════════════════════════════════════

// 玩家管理
export async function adminSearchPlayer(q: string) {
  return http.get('/admin/player/search', { params: { q } })
}

export async function adminGetPlayerDetail(characterId: string) {
  return http.get(`/admin/player/${characterId}`)
}

export async function adminBanPlayer(characterId: string, reason: string) {
  return http.post('/admin/player/ban', { characterId, reason })
}

export async function adminUnbanPlayer(characterId: string) {
  return http.post('/admin/player/unban', { characterId })
}

export async function adminResetPassword(characterId: string, newPassword: string) {
  return http.post('/admin/player/reset-password', { characterId, newPassword })
}

// 物品发放
export async function adminGetDeliverableItems() {
  return http.get('/admin/items')
}

export async function adminSendItems(
  characterId: string,
  items: { type: string; name: string; quantity: number; quality?: string }[],
  note?: string,
) {
  return http.post('/admin/items/send', { characterId, items, note })
}

// 物品定价
export async function adminGetAllPrices() {
  return http.get('/admin/prices')
}

export async function adminSetItemPrice(
  itemType: string,
  itemName: string,
  price: number,
  quality?: string,
  currency: 'jade' | 'cny' = 'cny',
) {
  return http.post('/admin/prices/set', { itemType, itemName, price, quality, currency })
}

// 订单与统计
export async function adminListOrders(params?: {
  page?: number
  pageSize?: number
  characterName?: string
  dateFrom?: string
  dateTo?: string
}) {
  return http.get('/admin/orders', { params })
}

export async function adminGetSalesStats(dateFrom?: string, dateTo?: string) {
  return http.get('/admin/stats', { params: { dateFrom, dateTo } })
}

// 兑换码管理（旧接口路径已迁移）
export async function generateRedemptionCode(data: {
  code?: string
  rewards: { type: string; name: string; quantity: number; quality?: string }[]
  maxUses: number
  expiresAt: string
}) {
  return http.post('/admin/redeem/generate', data)
}

export async function listRedemptionCodes(page = 1, pageSize = 50) {
  return http.get('/admin/redeem/list', { params: { page, pageSize } })
}

export async function getRedemptionItems() {
  return http.get('/admin/redeem/items')
}

// Version
export async function getGameVersion() {
  return http.get('/game/version')
}

// Sect (宗门)
export async function getSectList(params?: { page?: number; pageSize?: number; search?: string }) {
  return http.get('/sect/list', { params })
}

export async function getMySect() {
  return http.get('/sect/my-sect')
}

export async function createSect(name: string) {
  return http.post('/sect/create', { name })
}

export async function getSectInfo(sectId: string) {
  return http.get('/sect/info', { params: { sectId } })
}

export async function applySect(sectId: string) {
  return http.post('/sect/apply', { sectId })
}

export async function approveJoin(sectId: string, characterId: string) {
  return http.post('/sect/approve', { sectId, characterId })
}

export async function leaveSect() {
  return http.post('/sect/leave', {})
}

export async function kickMember(sectId: string, characterId: string) {
  return http.post('/sect/kick', { sectId, characterId })
}

export async function transferLeader(sectId: string, characterId: string) {
  return http.post('/sect/transfer', { sectId, characterId })
}

export async function dismissSect(sectId: string) {
  return http.post('/sect/dismiss', { sectId })
}

export async function upgradeSect(sectId: string) {
  return http.post('/sect/upgrade', { sectId })
}

export async function upgradeFacility(sectId: string, facility: string) {
  return http.post('/sect/facility/upgrade', { sectId, facility })
}

export async function updateDeclaration(sectId: string, text: string) {
  return http.post('/sect/declaration', { sectId, text })
}

export async function appointRole(sectId: string, characterId: string, role: string) {
  return http.post('/sect/appoint', { sectId, characterId, role })
}

export async function toggleJoinMode(sectId: string) {
  return http.post('/sect/join-mode', { sectId })
}

export async function getPendingApps(sectId: string) {
  return http.get('/sect/pending-apps', { params: { sectId } })
}

export async function donateToSect(sectId: string, amount: number) {
  return http.post('/sect/donate', { sectId, amount })
}

export async function getSectMissions(sectId: string) {
  return http.get('/sect/missions', { params: { sectId } })
}

export async function claimSectMission(sectId: string, missionId: number) {
  return http.post('/sect/mission/claim', { sectId, missionId })
}

export async function sectCheckIn(sectId: string) {
  return http.post('/sect/checkin', { sectId })
}

export async function getCheckInStatus(sectId: string) {
  return http.get('/sect/checkin/status', { params: { sectId } })
}

export async function getSectLogs(sectId: string, page = 1, pageSize = 20) {
  return http.get('/sect/logs', { params: { sectId, page, pageSize } })
}

export async function initiateImpeachment(sectId: string) {
  return http.post('/sect/impeach', { sectId })
}

export async function voteImpeachment(sectId: string, vote: 'for' | 'against') {
  return http.post('/sect/impeach/vote', { sectId, vote })
}

export async function getSectLeaderboard() {
  return http.get('/sect/leaderboard')
}

export async function getSectShop(sectId: string) {
  return http.get('/sect/shop', { params: { sectId } })
}

export async function buySectShopItem(sectId: string, itemId: number) {
  return http.post('/sect/shop/buy', { sectId, itemId })
}

// ═══ 宗门工坊 ═══
export async function getSectWorkshopInfo(sectId: string) {
  return http.get('/sect/workshop/info', { params: { sectId } })
}

export async function setWorkshopPrice(sectId: string, facility: string, price: number) {
  return http.post('/sect/workshop/set-price', { sectId, facility, price })
}

export async function upgradeWorkshopFacility(sectId: string, facility: string) {
  return http.post('/sect/workshop/upgrade', { sectId, facility })
}

export async function workshopDecompose(sectId: string, equipmentIds: string[]) {
  return http.post('/sect/workshop/decompose', { sectId, equipmentIds })
}

export async function workshopSynthesize(sectId: string, skillIds: string[]) {
  return http.post('/sect/workshop/synthesize', { sectId, skillIds })
}

export async function workshopBatchSynthesize(sectId: string, skillIds: string[]) {
  return http.post('/sect/workshop/batch-synthesize', { sectId, skillIds })
}

export async function workshopEnhance(sectId: string, equipmentId: string) {
  return http.post('/sect/workshop/enhance', { sectId, equipmentId })
}

export async function getEnchantMaterials() {
  return http.get('/sect/workshop/enchant-materials')
}

export async function workshopEnchant(sectId: string, equipmentId: string, materialName: string) {
  return http.post('/sect/workshop/enchant', { sectId, equipmentId, materialName })
}

// Heaven Boss (仙界首领)
export async function getHeavenBossCurrent() {
  return http.get('/game/heaven-boss/current')
}

export async function getHeavenBossRanking() {
  return http.get('/game/heaven-boss/ranking')
}

export async function getHeavenBossBattleRecord() {
  return http.get('/game/heaven-boss/battle-record')
}

export async function heavenBossStartBattle() {
  return http.post('/game/heaven-boss/battle/start', {})
}

export async function heavenBossBattleTick(skillIndex?: number) {
  return http.post('/game/heaven-boss/battle/tick', { skillIndex })
}

export async function heavenBossFinishBattle(victory: boolean) {
  return http.post('/game/heaven-boss/battle/finish', { victory })
}

// Monthly Card (月卡/季卡/年卡)
export async function purchaseCard(cardType: 'monthly' | 'quarterly' | 'yearly') {
  return http.post('/game/monthly-card/purchase', { cardType })
}

export async function getMonthlyCardStatus() {
  return http.get('/game/monthly-card/status')
}

// Title (称号)
export async function getTitleList() {
  return http.get('/title/list')
}

export async function getOwnedTitles() {
  return http.get('/title/owned')
}

export async function activateTitle(titleId: string) {
  return http.post('/title/activate', { titleId })
}

export async function deactivateTitle() {
  return http.post('/title/deactivate', {})
}

// Farm (灵田)
export async function getFarmInfo() {
  return http.get('/game/farm/info')
}

export async function plantHerbs(plantings: { plotIndex: number; herbId: string }[]) {
  return http.post('/game/farm/plant', { plantings })
}

export async function harvestHerbs(plotIndices: number[] = []) {
  return http.post('/game/farm/harvest', { plotIndices })
}

export async function expandFarm() {
  return http.post('/game/farm/expand', {})
}

export async function irrigateFarm() {
  return http.post('/game/farm/irrigate', {})
}

export async function getFarmHerbs() {
  return http.get('/game/farm/herbs')
}

// Alchemy (炼丹)
export async function getAlchemyInfo() {
  return http.get('/game/alchemy/info')
}

export async function startRefining(pillName: string) {
  return http.post('/game/alchemy/start', { pillName })
}

export async function startSingleRefining(slotIndex: number, pillName: string) {
  return http.post('/game/alchemy/start-single', { slotIndex, pillName })
}

export async function collectPills(slotIndices: number[] = []) {
  return http.post('/game/alchemy/collect', { slotIndices })
}

export async function buyAlchemyFurnace() {
  return http.post('/game/alchemy/buy-furnace', {})
}

export async function getAlchemyRecipes() {
  return http.get('/game/alchemy/recipes')
}

export async function releaseStrangeFire() {
  return http.post('/game/alchemy/release-fire', {})
}

// Online players
export async function getOnlinePlayers() {
  return http.get('/game/online')
}

// Daily Checkin (每日签到)
export async function getDailyCheckinStatus() {
  return http.get('/game/daily-checkin/status')
}

export async function dailySignIn() {
  return http.post('/game/daily-checkin/sign', {})
}

export async function dailyMakeup(day: number) {
  return http.post('/game/daily-checkin/makeup', { day })
}

// Achievement (成就)
export async function getAchievements() {
  return http.get('/game/achievements')
}

export async function claimAchievement(achievementId: string) {
  return http.post('/game/achievements/claim', { achievementId })
}

// Quest (任务系统)
export async function getQuests() {
  return http.get('/game/quests')
}

export async function claimQuest(questId: string) {
  return http.post('/game/quests/claim', { questId })
}

export async function reportQuestProgress(type: string, count = 1) {
  return http.post('/game/quests/report-progress', { type, count })
}

// Skill Tree (技能树)
export async function getSkillTreeInfo() {
  return http.get('/game/skill-tree')
}

export async function allocateSkillPoint(branch: string) {
  return http.post('/game/skill-tree/allocate', { branch })
}

export async function resetSkillTree() {
  return http.post('/game/skill-tree/reset', {})
}
