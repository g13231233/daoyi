"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateDamage = calculateDamage;
exports.isDodged = isDodged;
exports.isCritical = isCritical;
exports.rollChance = rollChance;
exports.weightedRandom = weightedRandom;
exports.randomInt = randomInt;
exports.randomAffixValue = randomAffixValue;
/**
 * Calculate actual damage using the game formula:
 * Physical damage = attackDamage × (300 / (300 + targetDefense))
 * Skill damage = skillDamage × skillMultiplier × (300 / (300 + targetDefense))
 * Crit damage = damage × critDamageMultiplier
 */
function calculateDamage(attackerAttack, targetDefense, skillMultiplier = 1.0, isCrit = false, critDamage = 1.5) {
    const baseDamage = attackerAttack * skillMultiplier;
    const actualDamage = baseDamage * (300 / (300 + targetDefense));
    if (isCrit) {
        return { damage: Math.max(1, Math.floor(actualDamage * critDamage)), isCrit: true };
    }
    return { damage: Math.max(1, Math.floor(actualDamage)), isCrit: false };
}
/**
 * Check if a dodge occurs
 */
function isDodged(dodgeRate) {
    return rollChance(dodgeRate);
}
/**
 * Check if a crit occurs
 */
function isCritical(critRate) {
    return rollChance(critRate);
}
/**
 * Random boolean based on probability
 */
function rollChance(probability) {
    return Math.random() < probability;
}
/**
 * Pick a random element from a weighted probability map
 */
function weightedRandom(weights) {
    const entries = Object.entries(weights);
    const totalWeight = entries.reduce((sum, [, w]) => sum + w, 0);
    let random = Math.random() * totalWeight;
    for (const [key, weight] of entries) {
        random -= weight;
        if (random <= 0)
            return key;
    }
    return entries[entries.length - 1][0];
}
/**
 * Random integer between min and max (inclusive)
 */
function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}
/**
 * Generate a random affix value based on quality range
 */
function randomAffixValue(range) {
    return randomInt(range[0], range[1]);
}
//# sourceMappingURL=random.js.map