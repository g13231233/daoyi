export const MAP_BACKGROUNDS: Record<number, string> = {
  1: 'linear-gradient(135deg, #0a1a0f 0%, #0a0a0f 100%)',
  2: 'linear-gradient(135deg, #0a0f1a 0%, #0a0a0f 100%)',
  3: 'linear-gradient(135deg, #1a1a0a 0%, #0a0a0f 100%)',
  4: 'linear-gradient(135deg, #0a1a0a 0%, #0a0a0f 100%)',
  5: 'linear-gradient(135deg, #0a0a1a 0%, #0a0a0f 100%)',
  6: 'linear-gradient(135deg, #1a0a0a 0%, #0a0a0f 100%)',
  7: 'linear-gradient(135deg, #0f0a1a 0%, #0a0a0f 100%)',
  8: 'linear-gradient(135deg, #1a0a1a 0%, #0a0a0f 100%)',
  9: 'linear-gradient(135deg, #1a1a0a 0%, #0a0a0f 100%)',
  10: 'linear-gradient(135deg, #1a0f0a 0%, #0a0a0f 100%)',
  11: 'linear-gradient(135deg, #0a0a00 0%, #0a0a0f 100%)',
  12: 'linear-gradient(135deg, #0f0a00 0%, #0a0a0f 100%)',
}

export function getMapBg(mapId: number): string {
  return MAP_BACKGROUNDS[mapId] || 'linear-gradient(135deg, #0a0a0f, #0a0a0f)'
}
