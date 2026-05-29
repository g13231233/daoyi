"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initStaminaRegen = initStaminaRegen;
const models_1 = require("../models");
/**
 * Stamina regeneration job - runs every 30 minutes
 * Recovers 1 stamina for all characters not at max
 */
function initStaminaRegen() {
    setInterval(async () => {
        try {
            const result = await models_1.Character.updateMany({ $expr: { $lt: ['$stamina', '$maxStamina'] } }, { $inc: { stamina: 1 } });
            if (result.modifiedCount > 0) {
                console.log(`[Stamina] Restored 1 stamina to ${result.modifiedCount} characters`);
            }
        }
        catch (error) {
            console.error('[Stamina] Regen error:', error);
        }
    }, 30 * 60 * 1000); // 30 minutes
    console.log('[Stamina] Regen job started (every 30 min, +1 stamina, capped at maxStamina)');
}
//# sourceMappingURL=staminaRegen.js.map