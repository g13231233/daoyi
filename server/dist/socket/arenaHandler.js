"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.arenaHandler = arenaHandler;
const services_1 = require("../services");
const utils_1 = require("../utils");
function arenaHandler(io, socket) {
    // Occupy empty position
    socket.on('arena:occupy', async (data) => {
        try {
            const user = socket.user;
            const characterId = (await (0, utils_1.requireCharacter)(user.userId))._id;
            const result = await services_1.arenaService.occupyPosition(characterId, data.positionId);
            io.emit('arena:notice', {
                content: `${socket.characterName || user.username} 占领了第 ${data.positionId} 名位置！`,
            });
            const rankings = await services_1.arenaService.getRanking();
            io.emit('arena:update', { rankings });
            socket.emit('arena:result', { victory: true, ...result });
        }
        catch (error) {
            socket.emit('error', { code: 6000, message: error.message });
        }
    });
}
//# sourceMappingURL=arenaHandler.js.map