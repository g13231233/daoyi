import { Server as SocketIOServer, Socket } from 'socket.io';

export function worldBossHandler(io: SocketIOServer, socket: Socket) {
  // Client requests current world boss status
  socket.on('worldBoss:join', () => {
    // The client will fetch status via HTTP; this socket event
    // can be used to join a room for targeted broadcasts if needed
    socket.join('worldBoss');
  });

  socket.on('worldBoss:leave', () => {
    socket.leave('worldBoss');
  });

  // Cleanup on disconnect
  socket.on('disconnect', () => {
    socket.leave('worldBoss');
  });
}
