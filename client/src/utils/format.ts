/**
 * Format a number with comma separators
 */
export function formatNumber(num: number): string {
  return num.toLocaleString('zh-CN')
}

/**
 * Format experience for display
 */
export function formatExp(current: number, required: number): string {
  return `${formatNumber(current)} / ${formatNumber(required)}`
}

/**
 * Format percentage
 */
export function formatPct(value: number): string {
  return `${(value * 100).toFixed(1)}%`
}

/**
 * Format stamina bar
 */
export function formatStamina(current: number, max: number): string {
  return `${current} / ${max}`
}

/**
 * Calculate percentage for progress bars
 */
export function calcPercent(current: number, max: number): number {
  if (max <= 0) return 0
  return Math.min(100, (current / max) * 100)
}
