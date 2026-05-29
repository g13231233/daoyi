"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.worldBossHandler = worldBossHandler;
function worldBossHandler(io, socket) {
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
//# sourceMappingURL=worldBossHandler.js.map