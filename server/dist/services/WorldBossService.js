"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.worldBossService = exports.WorldBossService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const models_1 = require("../models");
const middleware_1 = require("../middleware");
const MailService_1 = require("./MailService");
const AttributeService_1 = require("./AttributeService");
const socket_1 = require("../socket");
const redis_1 = require("../config/redis");
const game_1 = require("../types/game");
const utils_1 = require("../utils");
const BattleShared_1 = require("./BattleShared");
const WANSHEN_ITEM = '万神帖';
const SERVER_ID = process.env.SERVER_ID || 's1';
const REALM_ORDER = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '仙尊', '圣尊', '道尊'];
/**
 * In-memory cache for the current active World BOSS instance
 */
let _activeInstance = null;
let _scheduleTimer = null;
let _tickTimer = null;
let _broadcastInterval = null;
class WorldBossService {
    // ── Schedule Management ──
    /**
     * Initialize the scheduler. Called on server start.
     * Calculates time until next BOSS session and starts it.
     */
    initScheduler() {
        this.scheduleNextSession();
    }
    scheduleNextSession() {
        const now = new Date();
        let nextHour = 10;
        let nextMinute = 0;
        // Find next session time (today 10:00 or 22:00, or tomorrow 10:00)
        const hour = now.getHours();
        const minutes = now.getMinutes();
        if (hour < 10 || (hour === 10 && minutes < 0)) {
            nextHour = 10;
        }
        else if (hour < 22 || (hour === 22 && minutes < 0)) {
            nextHour = 22;
        }
        else {
            // Next is tomorrow 10:00
            const tomorrow = new Date(now);
            tomorrow.setDate(tomorrow.getDate() + 1);
            tomorrow.setHours(10, 0, 0, 0);
            const msUntilNext = tomorrow.getTime() - now.getTime();
            console.log(`[WorldBoss] Next session scheduled for ${tomorrow.toLocaleString()}`);
            if (_scheduleTimer)
                clearTimeout(_scheduleTimer);
            _scheduleTimer = setTimeout(() => this.startPreparePhase(), msUntilNext);
            return;
        }
        const nextDate = new Date(now);
        nextDate.setHours(nextHour, 5, 0, 0); // 5 min before for prepare phase
        if (nextDate <= now) {
            // Already past prepare time, schedule for next
            if (nextHour === 10) {
                nextDate.setHours(22, 5, 0, 0);
            }
            else {
                nextDate.setDate(nextDate.getDate() + 1);
                nextDate.setHours(10, 5, 0, 0);
            }
        }
        const msUntilNext = nextDate.getTime() - now.getTime();
        console.log(`[WorldBoss] Next prepare phase at ${nextDate.toLocaleString()}`);
        if (_scheduleTimer)
            clearTimeout(_scheduleTimer);
        _scheduleTimer = setTimeout(() => this.startPreparePhase(), Math.max(1000, msUntilNext));
    }
    /**
     * Start the prepare phase (-5 min before BOSS)
     */
    async startPreparePhase() {
        try {
            const now = new Date();
            const hours = now.getHours();
            const isMorning = hours < 15;
            const bossConfig = game_1.WORLD_BOSS_CONFIGS[Math.floor(Math.random() * game_1.WORLD_BOSS_CONFIGS.length)];
            // Calculate dynamic HP based on online players
            const activePlayers = await this.countOnlinePlayers();
            const dynamicHp = this.calculateDynamicHp(bossConfig.baseHp, activePlayers);
            const multipliers = game_1.BOSS_COMBAT_MULTIPLIERS[bossConfig.combatType];
            const finalHp = Math.floor(dynamicHp * multipliers.hp);
            const attack = Math.floor(bossConfig.baseAttack * multipliers.attack);
            const defense = Math.floor(bossConfig.baseDefense * multipliers.defense);
            const sessionDate = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
            const sessionHour = isMorning ? '10' : '22';
            const sessionId = `boss_${sessionDate}_${sessionHour}`;
            // Create instance in DB
            const prepareStart = new Date(now);
            const bossStart = new Date(now);
            bossStart.setMinutes(bossStart.getMinutes() + 5);
            const instance = new models_1.WorldBossInstance({
                bossId: bossConfig.id,
                sessionId,
                serverId: SERVER_ID,
                currentHp: finalHp,
                maxHp: finalHp,
                bossAttack: attack,
                bossDefense: defense,
                status: 'prepare',
                prepareStartTime: prepareStart,
                startTime: bossStart,
                participants: [],
                damageRanking: [],
            });
            await instance.save();
            _activeInstance = {
                bossConfig,
                instance,
                bossAttack: attack,
                bossDefense: defense,
                bossCritRate: bossConfig.critRate / 100,
                bossCritDmg: bossConfig.critDmg / 100,
                currentHp: finalHp,
                maxHp: finalHp,
                shield: 0,
                shieldTimer: 0,
                rageAttackPct: 0,
                rageCritPct: 0,
                lastShieldHpPct: 100,
                formCycle: 0,
                lastFormChange: 0,
                currentForm: 'balance',
                tickCount: 0,
                broadcastTimer: null,
            };
            console.log(`[WorldBoss] Prepare phase started: ${bossConfig.name} (${sessionId}), HP: ${finalHp}`);
            // Broadcast to all players
            this.broadcast('worldBoss:status', {
                status: 'prepare',
                bossName: bossConfig.name,
                bossType: bossConfig.type,
                combatType: bossConfig.combatType,
                maxHp: finalHp,
                currentHp: finalHp,
                prepareStartTime: prepareStart,
                startTime: bossStart,
                sessionId,
            });
            // Broadcast preparation notice
            this.broadcast('worldBoss:notice', {
                message: '仙界深处传来异动，混沌之气即将涌现，请各位道友携带万神帖前往一探！',
                type: 'prepare',
            });
            // Schedule boss fight start (5 min from prepare)
            const msToFight = Math.max(1000, bossStart.getTime() - Date.now());
            setTimeout(() => this.startFightPhase(), msToFight);
            // Start broadcast interval for rankings
            this.startBroadcastInterval();
            // Schedule fight end (30 min after fight start)
            const fightDuration = bossConfig.timeLimit * 1000;
            setTimeout(() => this.endFight(false), msToFight + fightDuration);
        }
        catch (err) {
            console.error('[WorldBoss] prepare phase error:', err);
            this.scheduleNextSession();
        }
    }
    /**
     * Start the fighting phase (BOSS appears)
     */
    async startFightPhase() {
        if (!_activeInstance)
            return;
        try {
            _activeInstance.instance.status = 'fighting';
            await _activeInstance.instance.save();
            _activeInstance.tickCount = 0;
            const bossName = _activeInstance.bossConfig.name;
            console.log(`[WorldBoss] Fight started: ${bossName}`);
            this.broadcast('worldBoss:status', {
                status: 'fighting',
                bossName,
                bossType: _activeInstance.bossConfig.type,
                combatType: _activeInstance.bossConfig.combatType,
                maxHp: _activeInstance.maxHp,
                currentHp: _activeInstance.currentHp,
                sessionId: _activeInstance.instance.sessionId,
            });
            this.broadcast('worldBoss:notice', {
                message: `混沌之气涌动，【${bossName}】降临仙界！请各位道友速往讨伐！`,
                type: 'boss_spawn',
            });
            // Start boss AI tick (server-side boss behavior)
            this.startBossTick();
        }
        catch (err) {
            console.error('[WorldBoss] start fight error:', err);
        }
    }
    /**
     * End the fight (BOSS killed or timeout)
     */
    async endFight(killed) {
        if (!_activeInstance)
            return;
        try {
            const instance = _activeInstance;
            instance.instance.status = 'reward';
            instance.instance.killStatus = killed;
            instance.instance.endTime = new Date();
            instance.instance.currentHp = killed ? 0 : instance.currentHp;
            await instance.instance.save();
            this.stopBossTick();
            this.stopBroadcastInterval();
            // Update rankings
            await this.rebuildRankings();
            console.log(`[WorldBoss] Fight ended. Killed: ${killed}`);
            // Broadcast fight end
            this.broadcast('worldBoss:status', {
                status: 'reward',
                bossName: instance.bossConfig.name,
                killed,
                sessionId: instance.instance.sessionId,
            });
            if (!killed) {
                this.broadcast('worldBoss:notice', {
                    message: `${instance.bossConfig.name}遁入混沌深处，各位道友下次再战！`,
                    type: 'boss_escape',
                });
            }
            else {
                const lastHitCharId = this.findLastHitCharacter();
                if (lastHitCharId) {
                    this.broadcast('worldBoss:notice', {
                        message: `【${this.getParticipantName(lastHitCharId)}】成功击杀了【${instance.bossConfig.name}】，最后一击！`,
                        type: 'boss_kill',
                        lastHitCharacterId: lastHitCharId,
                    });
                }
            }
            // Distribute rewards
            await this.distributeRewards(killed);
            // Transition to cooldown
            instance.instance.status = 'cooldown';
            await instance.instance.save();
            this.broadcast('worldBoss:status', {
                status: 'cooldown',
                bossName: instance.bossConfig.name,
                sessionId: instance.instance.sessionId,
                nextSessionTime: this.getNextSessionTime(),
            });
            _activeInstance = null;
            // Clean up old instances (keep last 50)
            await models_1.WorldBossInstance.deleteMany({
                _id: { $nin: await models_1.WorldBossInstance.find()
                        .sort({ createdAt: -1 }).limit(50).select('_id').then(docs => docs.map(d => d._id))
                },
            });
            this.scheduleNextSession();
        }
        catch (err) {
            console.error('[WorldBoss] end fight error:', err);
            _activeInstance = null;
            this.scheduleNextSession();
        }
    }
    // ── Boss AI Tick ──
    startBossTick() {
        if (_tickTimer)
            clearInterval(_tickTimer);
        _tickTimer = setInterval(() => this.processBossTick(), 3000); // Every 3 seconds
    }
    stopBossTick() {
        if (_tickTimer) {
            clearInterval(_tickTimer);
            _tickTimer = null;
        }
    }
    async processBossTick() {
        if (!_activeInstance || _activeInstance.instance.status !== 'fighting')
            return;
        try {
            const bi = _activeInstance;
            bi.tickCount++;
            const hpPct = bi.currentHp / bi.maxHp;
            // ── 混沌神兽: 不灭神盾 ──
            if (bi.bossConfig.id === 'shenshou') {
                if (bi.shieldTimer > 0) {
                    bi.shieldTimer = Math.max(0, bi.shieldTimer - 3);
                    if (bi.shieldTimer <= 0)
                        bi.shield = 0;
                }
                // Trigger shield at each 20% HP threshold lost
                const thresholds = [0.8, 0.6, 0.4, 0.2];
                for (const th of thresholds) {
                    if (hpPct <= th && bi.lastShieldHpPct > th) {
                        const shieldValue = Math.floor(bi.maxHp * 0.08);
                        bi.shield += shieldValue;
                        bi.shieldTimer = 15;
                        bi.lastShieldHpPct = th;
                        this.broadcast('worldBoss:bossSkill', {
                            skillName: '不灭神盾',
                            description: `${bi.bossConfig.name}开启了不灭神盾，吸收${shieldValue}点伤害！`,
                        });
                        break;
                    }
                }
                // 践踏 - periodic AoE (every ~10 ticks = 30s)
                if (bi.tickCount % 10 === 0) {
                    const stompDmg = Math.floor(bi.bossDefense * 1.5);
                    this.broadcast('worldBoss:bossSkill', {
                        skillName: '践踏',
                        description: `${bi.bossConfig.name}发动践踏，对所有玩家造成${stompDmg}点伤害！`,
                        aoeDamage: stompDmg,
                    });
                }
            }
            // ── 混沌圣兽: 混沌领域 ──
            if (bi.bossConfig.id === 'shengshou') {
                // Change form every 30s (every 10 ticks)
                if (bi.tickCount % 10 === 0) {
                    const forms = ['defense', 'attack', 'balance'];
                    bi.formCycle = (bi.formCycle + 1) % forms.length;
                    bi.currentForm = forms[bi.formCycle];
                    const formNames = { defense: '防御形态', attack: '攻击形态', balance: '均衡形态' };
                    this.broadcast('worldBoss:bossSkill', {
                        skillName: '混沌领域',
                        description: `${bi.bossConfig.name}切换到${formNames[bi.currentForm]}！`,
                        form: bi.currentForm,
                    });
                }
            }
            // ── 混沌魔兽: 灭世怒火 ──
            if (bi.bossConfig.id === 'moshou') {
                // Rage increases every 10% HP lost
                const expectedRageAttackPct = Math.floor((1 - hpPct) / 0.1) * 0.05;
                const expectedRageCritPct = Math.floor((1 - hpPct) / 0.1) * 0.02;
                if (expectedRageAttackPct !== bi.rageAttackPct || expectedRageCritPct !== bi.rageCritPct) {
                    bi.rageAttackPct = expectedRageAttackPct;
                    bi.rageCritPct = expectedRageCritPct;
                    this.broadcast('worldBoss:bossSkill', {
                        skillName: '灭世怒火',
                        description: `${bi.bossConfig.name}陷入狂暴，攻击力提升${(bi.rageAttackPct * 100).toFixed(0)}%，暴击率提升${(bi.rageCritPct * 100).toFixed(0)}%！`,
                    });
                }
            }
            // Save state periodically
            if (bi.tickCount % 5 === 0) {
                bi.instance.currentHp = bi.currentHp;
                await bi.instance.save();
            }
            // Broadcast HP update (every tick = 3s as per doc)
            this.broadcast('worldBoss:hpUpdate', {
                currentHp: bi.currentHp,
                maxHp: bi.maxHp,
                hpPercent: (bi.currentHp / bi.maxHp * 100).toFixed(1),
            });
        }
        catch (err) {
            console.error('[WorldBoss] boss tick error:', err);
        }
    }
    // ── Broadcast ──
    startBroadcastInterval() {
        if (_broadcastInterval)
            clearInterval(_broadcastInterval);
        _broadcastInterval = setInterval(() => this.broadcastRankings(), 3000);
    }
    stopBroadcastInterval() {
        if (_broadcastInterval) {
            clearInterval(_broadcastInterval);
            _broadcastInterval = null;
        }
    }
    async broadcastRankings() {
        if (!_activeInstance)
            return;
        const participants = _activeInstance.instance.participants || [];
        const inBattle = participants.filter((p) => p.isInBattle);
        const inBattleCount = inBattle.length;
        const totalParticipants = participants.length;
        // Build rankings (sorted by totalDamage desc)
        const sorted = [...participants].sort((a, b) => b.totalDamage - a.totalDamage);
        const top10 = sorted.slice(0, 10).map((p, i) => ({
            rank: i + 1,
            characterId: p.characterId,
            name: p.name,
            totalDamage: p.totalDamage,
        }));
        this.broadcast('worldBoss:ranking', {
            rankings: top10,
            totalParticipants,
            inBattleCount,
        });
    }
    broadcast(event, data) {
        try {
            const io = (0, socket_1.getIO)();
            io.emit(event, data);
        }
        catch { }
    }
    // ── Player Actions ──
    /**
     * Player enters the BOSS battlefield
     * Checks: realm >= 元婴, has 万神帖, session is prepare/fighting
     */
    async enter(characterId, userId) {
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(4001, '角色不存在');
        // Check realm
        const charRealmIdx = REALM_ORDER.indexOf(character.realm);
        if (charRealmIdx < 3) { // 元婴 = index 3
            throw new middleware_1.AppError(4002, '元婴及以上境界方可进入');
        }
        // Check active session
        if (!_activeInstance || (_activeInstance.instance.status !== 'prepare' && _activeInstance.instance.status !== 'fighting')) {
            throw new middleware_1.AppError(4003, '当前没有进行中的BOSS战');
        }
        // Check 万神帖
        const wanshenCount = character.pillInventory?.get(WANSHEN_ITEM) || 0;
        if (wanshenCount < 1) {
            throw new middleware_1.AppError(4004, '万神帖不足，无法进入');
        }
        // Consume 1 万神帖
        character.pillInventory.set(WANSHEN_ITEM, wanshenCount - 1);
        await character.save();
        // Add/update participant
        const inst = _activeInstance.instance;
        const existing = inst.participants.find((p) => p.characterId === characterId);
        if (existing) {
            existing.enterCount += 1;
            existing.lastEnterAt = new Date();
            existing.isInBattle = true;
            existing.isHunting = false;
        }
        else {
            inst.participants.push({
                characterId,
                name: character.name,
                realm: character.realm,
                totalDamage: 0,
                reviveCount: 3,
                enterCount: 1,
                isInBattle: true,
                isHunting: false,
                joinedAt: new Date(),
                lastEnterAt: new Date(),
            });
        }
        await inst.save();
        // Notify
        this.broadcast('worldBoss:participantJoin', {
            characterId,
            name: character.name,
            realm: character.realm,
            totalParticipants: inst.participants.length,
        });
        return {
            bossId: _activeInstance.bossConfig.id,
            bossName: _activeInstance.bossConfig.name,
            bossType: _activeInstance.bossConfig.type,
            combatType: _activeInstance.bossConfig.combatType,
            currentHp: _activeInstance.currentHp,
            maxHp: _activeInstance.maxHp,
            bossAttack: _activeInstance.bossAttack,
            bossDefense: _activeInstance.bossDefense,
            status: _activeInstance.instance.status,
            participant: existing || inst.participants[inst.participants.length - 1],
        };
    }
    /**
     * Player starts hunting (click 开始围猎)
     * Creates a battle state for the player
     */
    async startHunt(characterId) {
        if (!_activeInstance || _activeInstance.instance.status !== 'fighting') {
            throw new middleware_1.AppError(4003, 'BOSS尚未刷新或战斗已结束');
        }
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(4001, '角色不存在');
        // Check 万神帖 again when clicking start hunt
        const wanshenCount = character.pillInventory?.get(WANSHEN_ITEM) || 0;
        if (wanshenCount < 1) {
            throw new middleware_1.AppError(4004, '万神帖不足，请补充后再战');
        }
        // Consume 1 万神帖 per hunt start
        character.pillInventory.set(WANSHEN_ITEM, wanshenCount - 1);
        await character.save();
        // Get player attributes for battle state
        const attrs = await this.getPlayerAttributes(characterId);
        const characterData = {
            currentHp: character.currentHp ?? attrs.maxHp,
            maxHp: attrs.maxHp,
        };
        const playerState = (0, BattleShared_1.buildPlayerState)(attrs, characterData, []);
        // Mark participant as hunting
        const inst = _activeInstance.instance;
        const participant = inst.participants.find((p) => p.characterId === characterId);
        if (participant) {
            participant.isHunting = true;
            participant.lastEnterAt = new Date();
        }
        await inst.save();
        return {
            player: {
                hp: playerState.hp,
                maxHp: playerState.maxHp,
                attack: playerState.attack,
                defense: playerState.defense,
                speed: playerState.speed,
                critRate: playerState.critRate,
                critDmg: playerState.critDmg,
                dodge: playerState.dodge,
                shield: playerState.shield,
            },
            skills: character.equippedSkills || [],
        };
    }
    /**
     * Process a hunting tick - player deals damage to BOSS, BOSS counter-attacks
     */
    async huntTick(characterId, playerState) {
        if (!_activeInstance || _activeInstance.instance.status !== 'fighting') {
            throw new middleware_1.AppError(4003, '战斗已结束');
        }
        const bi = _activeInstance;
        const inst = bi.instance;
        // Verify participant is hunting
        const participant = inst.participants.find((p) => p.characterId === characterId);
        if (!participant || !participant.isHunting) {
            throw new middleware_1.AppError(4005, '请先开始围猎');
        }
        // Calculate player damage to BOSS
        const bossDef = this.getCurrentBossDefense(bi);
        const attackResult = (0, utils_1.calculateDamage)(playerState.attack || 0, bossDef, 1.0, (playerState.critRate || 0) > 0 && (0, utils_1.isCritical)((playerState.critRate || 0) / 100), (playerState.critDmg || 150) / 100);
        let damageToBoss = attackResult.damage;
        // Apply shield absorption (混沌神兽)
        if (bi.shield > 0) {
            const absorbed = Math.min(bi.shield, damageToBoss);
            bi.shield -= absorbed;
            damageToBoss -= absorbed;
        }
        // Apply current form effects (混沌圣兽)
        if (bi.bossConfig.id === 'shengshou') {
            if (bi.currentForm === 'defense') {
                damageToBoss = Math.floor(damageToBoss * 0.7); // 30% reduction in defense form
            }
            else if (bi.currentForm === 'attack') {
                damageToBoss = Math.floor(damageToBoss * 1.15); // 15% bonus in attack form (glass cannon)
            }
        }
        damageToBoss = Math.max(1, damageToBoss);
        bi.currentHp = Math.max(0, bi.currentHp - damageToBoss);
        // Track player total damage
        participant.totalDamage += damageToBoss;
        // Also track for last-hit calculation
        if (!participant.lastDamage)
            participant.lastDamage = 0;
        participant.lastDamage = damageToBoss;
        // Calculate BOSS counter-damage to player
        const bossAtk = this.getCurrentBossAttack(bi);
        const bossCritRate = bi.bossCritRate + bi.rageCritPct;
        const bossCrit = (0, utils_1.isCritical)(bossCritRate);
        const counterResult = (0, utils_1.calculateDamage)(bossAtk, playerState.defense || 0, 1.0, bossCrit, bi.bossCritDmg);
        let damageToPlayer = counterResult.damage;
        // Apply player damage reduction
        if (playerState.dmgReduction) {
            damageToPlayer = Math.max(1, Math.floor(damageToPlayer * (1 - playerState.dmgReduction)));
        }
        // Apply shield absorption for player
        if (playerState.shield && playerState.shield > 0) {
            const absorbed = Math.min(playerState.shield, damageToPlayer);
            playerState.shield = (playerState.shield || 0) - absorbed;
            damageToPlayer -= absorbed;
        }
        damageToPlayer = Math.max(0, damageToPlayer);
        const newHp = Math.max(0, (playerState.hp || 0) - damageToPlayer);
        const isPlayerDead = newHp <= 0;
        // Check if BOSS is killed
        if (bi.currentHp <= 0) {
            // Mark last hit
            inst.participants.forEach((p) => p.isLastHit = false);
            participant.isLastHit = true;
            bi.currentHp = 0;
            await inst.save();
            this.endFight(true);
        }
        else {
            await inst.save();
        }
        return {
            damageToBoss,
            isCritToBoss: attackResult.isCrit,
            bossCurrentHp: bi.currentHp,
            bossMaxHp: bi.maxHp,
            damageToPlayer,
            isCritToPlayer: counterResult.isCrit,
            playerHp: Math.max(0, newHp),
            playerShield: playerState.shield || 0,
            playerDead: isPlayerDead,
            battleOver: bi.currentHp <= 0,
        };
    }
    /**
     * Player died, handle revive
     */
    async playerRevive(characterId) {
        if (!_activeInstance || _activeInstance.instance.status !== 'fighting') {
            throw new middleware_1.AppError(4003, '战斗已结束');
        }
        const inst = _activeInstance.instance;
        const participant = inst.participants.find((p) => p.characterId === characterId);
        if (!participant)
            throw new middleware_1.AppError(4001, '未参与本轮BOSS战');
        if (participant.reviveCount <= 0) {
            throw new middleware_1.AppError(4006, '复活次数已用完');
        }
        participant.reviveCount -= 1;
        participant.isHunting = false; // Must click hunt again
        await inst.save();
        return {
            reviveCount: participant.reviveCount,
            message: participant.reviveCount > 0
                ? `已复活，剩余${participant.reviveCount}次复活机会`
                : '最后一次复活已用尽，请谨慎战斗',
        };
    }
    /**
     * Player leaves battlefield
     */
    async leave(characterId) {
        if (!_activeInstance)
            return { success: true };
        const inst = _activeInstance.instance;
        const participant = inst.participants.find((p) => p.characterId === characterId);
        if (participant) {
            participant.isInBattle = false;
            participant.isHunting = false;
            await inst.save();
        }
        this.broadcast('worldBoss:participantLeave', {
            characterId,
            totalParticipants: inst.participants.length,
        });
        return { success: true };
    }
    // ── Ranking Info ──
    /**
     * Get player's current session information
     */
    async getPlayerInfo(characterId) {
        if (!_activeInstance)
            return { active: false, status: 'cooldown' };
        const inst = _activeInstance.instance;
        const participant = inst.participants.find((p) => p.characterId === characterId);
        // Get player's rank
        const sorted = [...(inst.participants || [])].sort((a, b) => b.totalDamage - a.totalDamage);
        const myRank = sorted.findIndex((p) => p.characterId === characterId) + 1;
        // Top 10 rankings
        const top10 = sorted.slice(0, 10).map((p, i) => ({
            rank: i + 1,
            characterId: p.characterId,
            name: p.name,
            totalDamage: p.totalDamage,
        }));
        return {
            active: true,
            status: _activeInstance.instance.status,
            bossId: _activeInstance.bossConfig.id,
            bossName: _activeInstance.bossConfig.name,
            bossType: _activeInstance.bossConfig.type,
            combatType: _activeInstance.bossConfig.combatType,
            currentHp: _activeInstance.currentHp,
            maxHp: _activeInstance.maxHp,
            bossAttack: _activeInstance.bossAttack,
            bossDefense: _activeInstance.bossDefense,
            prepareStartTime: _activeInstance.instance.prepareStartTime,
            startTime: _activeInstance.instance.startTime,
            participant: participant || null,
            myRank: myRank || 0,
            topRankings: top10,
            totalParticipants: inst.participants.length,
            sessionId: inst.sessionId,
            nextSessionTime: this.getNextSessionTime(),
        };
    }
    /**
     * Get current session status for entrance display
     */
    async getSessionStatus() {
        if (!_activeInstance) {
            return {
                status: 'cooldown',
                nextSessionTime: this.getNextSessionTime(),
            };
        }
        const inst = _activeInstance.instance;
        return {
            status: inst.status,
            bossId: _activeInstance.bossConfig.id,
            bossName: _activeInstance.bossConfig.name,
            bossType: _activeInstance.bossConfig.type,
            currentHp: _activeInstance.currentHp,
            maxHp: _activeInstance.maxHp,
            prepareStartTime: inst.prepareStartTime,
            startTime: inst.startTime,
            totalParticipants: inst.participants?.length || 0,
            sessionId: inst.sessionId,
            nextSessionTime: this.getNextSessionTime(),
        };
    }
    // ── Reward Distribution ──
    async distributeRewards(killed) {
        if (!_activeInstance)
            return;
        const inst = _activeInstance.instance;
        const participants = inst.participants || [];
        const sorted = [...participants].sort((a, b) => b.totalDamage - a.totalDamage);
        // Base exp values (adjust as needed)
        const baseExp = 50000;
        for (let i = 0; i < sorted.length; i++) {
            const p = sorted[i];
            const rank = i + 1;
            const damagePct = p.totalDamage / Math.max(1, _activeInstance.maxHp);
            let rewardItems = [];
            let expReward = 0;
            let spiritStone = 0;
            if (killed) {
                // Victory rewards
                expReward = baseExp;
                if (p.isLastHit) {
                    // Last hit bonus - 仙界令牌 ×1
                    rewardItems.push({
                        type: 'material',
                        name: '仙界令牌',
                        quantity: 1,
                    });
                }
                if (rank <= 3) {
                    // 1-3: random 1-3 items from pool
                    rewardItems.push(...this.generateRandomRewards(1, 3));
                }
                else if (rank <= 10) {
                    // 4-10: random 1-2 items
                    rewardItems.push(...this.generateRandomRewards(1, 2));
                }
                else if (rank <= 100) {
                    // 11-100: 1 challenge book
                    rewardItems.push({
                        type: 'material',
                        name: '挑战书',
                        quantity: 1,
                    });
                }
                else {
                    // 100+: 100-1000 灵石
                    spiritStone = 100 + Math.floor(Math.random() * 901);
                }
            }
            else {
                // Failure rewards - exp only based on damage %
                expReward = Math.floor(baseExp * Math.min(damagePct * 5, 0.6));
            }
            // Build mail attachments
            const attachments = [];
            if (expReward > 0) {
                // We'll add exp directly via character update
            }
            for (const item of rewardItems) {
                attachments.push(item);
            }
            if (spiritStone > 0) {
                attachments.push({ type: 'material', name: '灵石', quantity: spiritStone });
            }
            // Send mail with rewards
            const characterObjId = new mongoose_1.default.Types.ObjectId(p.characterId);
            const title = killed ? '世界BOSS讨伐成功奖励' : '世界BOSS讨伐失败补偿';
            const content = killed
                ? `恭喜你在讨伐${_activeInstance.bossConfig.name}中排名第${rank}名，伤害${p.totalDamage.toLocaleString()}！附件为你的奖励。`
                : `讨伐${_activeInstance.bossConfig.name}失败，根据你造成的伤害（${p.totalDamage.toLocaleString()}）发放修为补偿。`;
            try {
                await MailService_1.mailService.sendMail(characterObjId, title, content, attachments);
                // Add exp directly to character
                if (expReward > 0) {
                    await models_1.Character.findByIdAndUpdate(p.characterId, { $inc: { exp: expReward } });
                }
            }
            catch (err) {
                console.error(`[WorldBoss] Failed to send reward to ${p.name}:`, err);
            }
        }
        console.log(`[WorldBoss] Rewards distributed to ${sorted.length} players. Killed: ${killed}`);
    }
    generateRandomRewards(minCount, maxCount) {
        const pool = [
            { type: 'material', name: '仙界令牌', weight: 10 },
            { type: 'material', name: '功法残卷', weight: 30 },
            { type: 'material', name: '天机密令', weight: 30 },
            { type: 'material', name: '挑战书', weight: 40 },
        ];
        const count = minCount + Math.floor(Math.random() * (maxCount - minCount + 1));
        const results = [];
        const totalWeight = pool.reduce((s, item) => s + item.weight, 0);
        for (let i = 0; i < count; i++) {
            let roll = Math.random() * totalWeight;
            for (const item of pool) {
                roll -= item.weight;
                if (roll <= 0) {
                    results.push({ type: item.type, name: item.name, quantity: 1 });
                    break;
                }
            }
        }
        return results;
    }
    // ── Helpers ──
    async countOnlinePlayers() {
        try {
            const redis = (0, redis_1.getRedis)();
            const count = await redis.scard('online:users');
            return Math.max(1, count);
        }
        catch {
            return 1;
        }
    }
    calculateDynamicHp(baseHp, onlinePlayers) {
        const coefficient = Math.min(3.0, 1 + (onlinePlayers / 100) * 0.5);
        return Math.floor(baseHp * coefficient);
    }
    getCurrentBossAttack(bi) {
        if (!bi)
            return 500;
        let atk = bi.bossAttack;
        // 混沌圣兽: form-based attack bonus
        if (bi.bossConfig.id === 'shengshou' && bi.currentForm === 'attack') {
            atk = Math.floor(atk * 1.3);
        }
        // 混沌魔兽: rage bonus
        if (bi.bossConfig.id === 'moshou') {
            atk = Math.floor(atk * (1 + bi.rageAttackPct));
        }
        return atk;
    }
    getCurrentBossDefense(bi) {
        if (!bi)
            return 200;
        let def = bi.bossDefense;
        // 混沌圣兽: form-based defense bonus
        if (bi.bossConfig.id === 'shengshou' && bi.currentForm === 'defense') {
            def = Math.floor(def * 1.5);
        }
        return def;
    }
    findLastHitCharacter() {
        if (!_activeInstance)
            return null;
        const participants = _activeInstance.instance.participants || [];
        const lastHitter = participants.find((p) => p.isLastHit);
        return lastHitter?.characterId || null;
    }
    getParticipantName(characterId) {
        if (!_activeInstance)
            return '';
        const p = _activeInstance.instance.participants?.find((p) => p.characterId === characterId);
        return p?.name || '';
    }
    async getPlayerAttributes(characterId) {
        const character = await models_1.Character.findById(characterId);
        if (!character)
            throw new middleware_1.AppError(4001, '角色不存在');
        try {
            const effective = await AttributeService_1.attributeService.getEffectiveAttributes(new mongoose_1.default.Types.ObjectId(characterId));
            return effective;
        }
        catch {
            // Fallback to character basic maxHp
            return {
                maxHp: character.maxHp || 1000,
                attack: 50,
                skill: 20,
                defense: 30,
                critRate: 5,
                critDmg: 150,
                dodge: 5,
                speed: 1,
            };
        }
    }
    rebuildRankings() {
        if (!_activeInstance)
            return;
        const participants = _activeInstance.instance.participants || [];
        const sorted = [...participants].sort((a, b) => b.totalDamage - a.totalDamage);
        _activeInstance.instance.damageRanking = sorted.slice(0, 10).map((p, i) => ({
            rank: i + 1,
            characterId: p.characterId,
            name: p.name,
            totalDamage: p.totalDamage,
        }));
    }
    getNextSessionTime() {
        const now = new Date();
        const hour = now.getHours();
        let nextHour;
        if (hour < 10)
            nextHour = 10;
        else if (hour < 22)
            nextHour = 22;
        else {
            // Tomorrow 10am
            const tomorrow = new Date(now);
            tomorrow.setDate(tomorrow.getDate() + 1);
            tomorrow.setHours(10, 0, 0, 0);
            return tomorrow.toISOString();
        }
        const next = new Date(now);
        next.setHours(nextHour, 0, 0, 0);
        if (next <= now) {
            next.setHours(nextHour + 12, 0, 0, 0);
        }
        return next.toISOString();
    }
}
exports.WorldBossService = WorldBossService;
exports.worldBossService = new WorldBossService();
//# sourceMappingURL=WorldBossService.js.map