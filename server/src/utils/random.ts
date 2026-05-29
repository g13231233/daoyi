/**
 * Calculate actual damage using the game formula:
 * Physical damage = attackDamage × (100 / (100 + targetDefense))
 * Skill damage = skillDamage × skillMultiplier × (100 / (100 + targetDefense))
 * Crit damage = damage × critDamageMultiplier
 */
export function calculateDamage(
  attackerAttack: number,
  targetDefense: number,
  skillMultiplier: number = 1.0,
  isCrit: boolean = false,
  critDamage: number = 1.5,
): { damage: number; isCrit: boolean } {
  const baseDamage = attackerAttack * skillMultiplier;
  const actualDamage = baseDamage * (100 / (100 + targetDefense));

  if (isCrit) {
    return { damage: Math.max(1, Math.floor(actualDamage * critDamage)), isCrit: true };
  }
  return { damage: Math.max(1, Math.floor(actualDamage)), isCrit: false };
}

/**
 * Check if a dodge occurs
 */
export function isDodged(dodgeRate: number): boolean {
  return rollChance(dodgeRate);
}

/**
 * Check if a crit occurs
 */
export function isCritical(critRate: number): boolean {
  return rollChance(critRate);
}

/**
 * Random boolean based on probability
 */
export function rollChance(probability: number): boolean {
  return Math.random() < probability;
}

/**
 * Pick a random element from a weighted probability map
 */
export function weightedRandom<T extends string>(weights: Record<T, number>): T {
  const entries = Object.entries(weights) as [T, number][];
  const totalWeight = entries.reduce((sum, [, w]) => sum + w, 0);
  let random = Math.random() * totalWeight;

  for (const [key, weight] of entries) {
    random -= weight;
    if (random <= 0) return key;
  }

  return entries[entries.length - 1][0];
}

/**
 * Random integer between min and max (inclusive)
 */
export function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Generate a random affix value based on quality range
 */
export function randomAffixValue(range: [number, number]): number {
  return randomInt(range[0], range[1]);
}
