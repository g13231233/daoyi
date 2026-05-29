import { Server as SocketIOServer, Socket } from 'socket.io';
import mongoose from 'mongoose';
import { arenaService } from '../services';
import { requireCharacter } from '../utils';

export function arenaHandler(io: SocketIOServer, socket: Socket) {
  // Occupy empty position
  socket.on('arena:occupy', async (data: { positionId: number }) => {
    try {
      const user = (socket as any).user;
      const characterId = (await requireCharacter(user.userId))._id;

      const result = await arenaService.occupyPosition(characterId, data.positionId);

      io.emit('arena:notice', {
        content: `${(socket as any).characterName || user.username} 占领了第 ${data.positionId} 名位置！`,
      });

      const rankings = await arenaService.getRanking();
      io.emit('arena:update', { rankings });

      socket.emit('arena:result', { victory: true, ...result });
    } catch (error: any) {
      socket.emit('error', { code: 6000, message: error.message });
    }
  });
}
