/**
 * Calculate actual damage using the game formula:
 * Physical damage = attackDamage × (100 / (100 + targetDefense))
 * Skill damage = skillDamage × skillMultiplier × (100 / (100 + targetDefense))
 * Crit damage = damage × critDamageMultiplier
 */
export declare function calculateDamage(attackerAttack: number, targetDefense: number, skillMultiplier?: number, isCrit?: boolean, critDamage?: number): {
    damage: number;
    isCrit: boolean;
};
/**
 * Check if a dodge occurs
 */
export declare function isDodged(dodgeRate: number): boolean;
/**
 * Check if a crit occurs
 */
export declare function isCritical(critRate: number): boolean;
/**
 * Random boolean based on probability
 */
export declare function rollChance(probability: number): boolean;
/**
 * Pick a random element from a weighted probability map
 */
export declare function weightedRandom<T extends string>(weights: Record<T, number>): T;
/**
 * Random integer between min and max (inclusive)
 */
export declare function randomInt(min: number, max: number): number;
/**
 * Generate a random affix value based on quality range
 */
export declare function randomAffixValue(range: [number, number]): number;
//# sourceMappingURL=random.d.ts.map