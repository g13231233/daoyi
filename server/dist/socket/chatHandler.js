"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.chatHandler = chatHandler;
const redis_1 = require("../config/redis");
const CHANNELS = ['world', 'system', 'recruit', 'battle'];
const WORLD_COOLDOWN_MS = 2000; // 2 seconds cooldown for world channel
// Track last message timestamp per socket for world channel cooldown
const lastWorldMessageTime = new Map();
function getChannelHistoryKey(channel) {
    return `chat:${channel}`;
}
function chatHandler(io, socket) {
    // Send recent chat history for a specific channel (or all channels if 'all')
    socket.on('chat:history', async (data) => {
        try {
            const redis = (0, redis_1.getRedis)();
            const channel = data?.channel || 'world';
            if (channel === 'all') {
                // Fetch from all channels and merge sorted by time
                const allMessages = [];
                for (const ch of CHANNELS) {
                    const key = getChannelHistoryKey(ch);
                    const history = await redis.lrange(key, 0, 49);
                    for (const msg of history) {
                        try {
                            allMessages.push(JSON.parse(msg));
                        }
                        catch { /* skip malformed */ }
                    }
                }
                allMessages.sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());
                socket.emit('chat:history', { channel: 'all', messages: allMessages });
            }
            else {
                const key = getChannelHistoryKey(channel);
                const history = await redis.lrange(key, 0, 49);
                const messages = history.map((msg) => {
                    try {
                        return JSON.parse(msg);
                    }
                    catch {
                        return null;
                    }
                }).filter(Boolean);
                socket.emit('chat:history', { channel, messages });
            }
        }
        catch (error) {
            console.error('[Chat] History fetch error:', error);
            socket.emit('chat:history', { channel: data?.channel || 'world', messages: [] });
        }
    });
    // Handle chat message
    socket.on('chat:send', async (data) => {
        const user = socket.user;
        if (!data.message || data.message.length > 200)
            return;
        const channel = data.channel || 'world';
        // Only 'world' channel has a 2-second cooldown
        if (channel === 'world') {
            const now = Date.now();
            const lastTime = lastWorldMessageTime.get(socket.id) || 0;
            if (now - lastTime < WORLD_COOLDOWN_MS) {
                return; // Silently ignore messages sent within cooldown
            }
            lastWorldMessageTime.set(socket.id, now);
        }
        // Use character name and characterId for display, fall back to username
        const characterId = socket.characterId || null;
        const characterName = socket.characterName || user.username;
        const activeTitle = socket.activeTitle || null;
        const activeTitleName = socket.activeTitleName || null;
        const chatMessage = {
            channel,
            from: characterName,
            characterId,
            activeTitle,
            activeTitleName,
            content: data.message,
            time: new Date().toISOString(),
        };
        // Store in Redis with channel-prefixed key
        const redis = (0, redis_1.getRedis)();
        const key = getChannelHistoryKey(channel);
        await redis.lpush(key, JSON.stringify(chatMessage));
        await redis.ltrim(key, 0, 99);
        await redis.expire(key, 600); // 10 minutes
        // Broadcast to all connected clients except sender
        socket.broadcast.emit('chat:message', chatMessage);
    });
    // Handle channel switch request
    socket.on('chat:switch_channel', (data) => {
        const channel = data.channel || 'world';
        socket.emit('chat:switched', { channel });
    });
    // Personal battle log (only sent to the caller, not broadcast)
    socket.on('battle:log', (data) => {
        const user = socket.user;
        const characterName = socket.characterName || user?.username || '系统';
        const characterId = socket.characterId || null;
        const chatMessage = {
            channel: 'battle',
            from: characterName,
            characterId,
            content: data.message,
            time: new Date().toISOString(),
        };
        // Only send to the caller
        socket.emit('chat:message', chatMessage);
    });
    // Clean up cooldown tracking on disconnect
    socket.on('disconnect', () => {
        lastWorldMessageTime.delete(socket.id);
    });
}
//# sourceMappingURL=chatHandler.js.map