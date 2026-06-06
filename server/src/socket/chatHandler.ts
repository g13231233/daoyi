import { Server as SocketIOServer, Socket } from 'socket.io';
import { getRedis } from '../config/redis';

const CHANNELS = ['world', 'system', 'recruit', 'battle'];
const WORLD_COOLDOWN_MS = 2000; // 2 seconds cooldown for world channel

// Track last message timestamp per socket for world channel cooldown
const lastWorldMessageTime = new Map<string, number>();

/** HTML-escape a string to prevent XSS */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getChannelHistoryKey(channel: string): string {
  return `chat:${channel}`;
}

export function chatHandler(io: SocketIOServer, socket: Socket) {
  // Send recent chat history for a specific channel (or all channels if 'all')
  socket.on('chat:history', async (data?: { channel?: string }) => {
    try {
      const redis = getRedis();
      const channel = data?.channel || 'world';

      if (channel === 'all') {
        // Fetch from all channels and merge sorted by time
        const allMessages: any[] = [];
        for (const ch of CHANNELS) {
          const key = getChannelHistoryKey(ch);
          const history = await redis.lrange(key, 0, 49);
          for (const msg of history) {
            try { allMessages.push(JSON.parse(msg)); } catch { /* skip malformed */ }
          }
        }
        allMessages.sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());
        socket.emit('chat:history', { channel: 'all', messages: allMessages });
      } else {
        const key = getChannelHistoryKey(channel);
        const history = await redis.lrange(key, 0, 49);
        const messages = history.map((msg: string) => {
          try { return JSON.parse(msg); } catch { return null; }
        }).filter(Boolean);
        socket.emit('chat:history', { channel, messages });
      }
    } catch (error) {
      console.error('[Chat] History fetch error:', error);
      socket.emit('chat:history', { channel: data?.channel || 'world', messages: [] });
    }
  });

  // Handle chat message
  socket.on('chat:send', async (data: { channel: string; message: string }) => {
    const user = (socket as any).user;
    if (!data.message || data.message.length > 200) return;

    const channel = data.channel || 'world';

    // Only 'world' channel has a 2-second cooldown
    if (channel === 'world') {
      const now = Date.now();
      const lastTime = lastWorldMessageTime.get(socket.id) || 0;
      if (now - lastTime < WORLD_COOLDOWN_MS) {
        socket.emit('chat:cooldown', { message: '发送过快，请稍后再试', cooldownMs: WORLD_COOLDOWN_MS });
        return;
      }
      lastWorldMessageTime.set(socket.id, now);
    }

    // Use character name and characterId for display, fall back to username
    const characterId = (socket as any).characterId || null;
    const characterName = (socket as any).characterName || user.username;

    const activeTitle = (socket as any).activeTitle || null;
    const activeTitleName = (socket as any).activeTitleName || null;

    const chatMessage = {
      channel,
      from: characterName,
      activeTitle,
      activeTitleName,
      content: escapeHtml(data.message),
      time: new Date().toISOString(),
    };

    // Store in Redis with channel-prefixed key
    const redis = getRedis();
    const key = getChannelHistoryKey(channel);
    await redis.lpush(key, JSON.stringify(chatMessage));
    await redis.ltrim(key, 0, 99);
    await redis.expire(key, 600); // 10 minutes

    // Broadcast to all connected clients including sender (sender always receives echo)
    io.emit('chat:message', chatMessage);
  });

  // Handle channel switch request
  socket.on('chat:switch_channel', (data: { channel: string }) => {
    const channel = data.channel || 'world';
    socket.emit('chat:switched', { channel });
  });

  // Personal battle log (only sent to the caller, not broadcast)
  socket.on('battle:log', (data: { message: string }) => {
    const user = (socket as any).user;
    const characterName = (socket as any).characterName || user?.username || '系统';
    const characterId = (socket as any).characterId || null;

    const chatMessage = {
      channel: 'battle',
      from: characterName,
      content: escapeHtml(data.message),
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
