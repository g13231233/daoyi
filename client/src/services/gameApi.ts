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

export async function decomposePill(pillName: string) {
  return http.post('/game/bag/decompose-pill', { pillName })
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

export async function decomposeSkills(skillIds: string[]) {
  return http.post('/game/skills/decompose', { skillIds })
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

export async function arenaChallenge(targetRank: number) {
  return http.post('/game/arena/challenge', { targetRank })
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
export async function getLeaderboard(type: 'cultivation' | 'wealth' | 'tower' | 'power' = 'cultivation') {
  return http.get('/game/leaderboard', { params: { type } })
}

// Market
export async function getMarketListings(params?: { itemType?: string; quality?: string; search?: string; page?: number; pageSize?: number }) {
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

// Admin - Redemption code management
export async function generateRedemptionCode(data: {
  code?: string
  rewards: { type: string; name: string; quantity: number; quality?: string }[]
  maxUses: number
  expiresAt: string
}) {
  return http.post('/game/admin/redeem/generate', data)
}

export async function listRedemptionCodes(page = 1, pageSize = 50) {
  return http.get('/game/admin/redeem/list', { params: { page, pageSize } })
}

export async function getRedemptionItems() {
  return http.get('/game/admin/redeem/items')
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

export async function getSectBeast(sectId: string) {
  return http.get('/sect/beast', { params: { sectId } })
}

export async function challengeSectBeast(sectId: string) {
  return http.post('/sect/beast/challenge', { sectId })
}

export async function getSectBeastRankings(sectId: string) {
  return http.get('/sect/beast/rankings', { params: { sectId } })
}

export async function signupSectWar(sectId: string) {
  return http.post('/sect/war/signup', { sectId })
}

export async function getSectWarStatus(sectId: string) {
  return http.get('/sect/war/status', { params: { sectId } })
}

export async function exchangeSectSkill(sectId: string, cost: number) {
  return http.post('/sect/exchange-skill', { sectId, cost })
}

export async function sectMeditate(sectId: string) {
  return http.post('/sect/meditate', { sectId })
}

export async function sutraDraw(sectId: string) {
  return http.post('/sect/sutra-draw', { sectId })
}

export async function getSectLeaderboard() {
  return http.get('/sect/leaderboard')
}

// World BOSS (世界BOSS)
export async function getWorldBossStatus() {
  return http.get('/game/world-boss/status')
}

export async function getWorldBossPlayerInfo() {
  return http.get('/game/world-boss/player-info')
}

export async function enterWorldBoss() {
  return http.post('/game/world-boss/enter', {})
}

export async function startWorldBossHunt() {
  return http.post('/game/world-boss/start-hunt', {})
}

export async function worldBossHuntTick(playerState: any) {
  return http.post('/game/world-boss/hunt-tick', { playerState })
}

export async function worldBossRevive() {
  return http.post('/game/world-boss/revive', {})
}

export async function leaveWorldBoss() {
  return http.post('/game/world-boss/leave', {})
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
