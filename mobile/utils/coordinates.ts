export function pctToPixel(pct: number, dimension: number): number {
  return (pct / 100) * dimension;
}

export function pixelToPct(pixel: number, dimension: number): number {
  if (dimension <= 0) return 0;
  return (pixel / dimension) * 100;
}

// Marked as worklet — called from Reanimated's UI thread in onEnd.
// Keeps the post-it's top-left corner fully within the board rectangle.
export function clampToBoard(
  x: number,
  y: number,
  boardW: number,
  boardH: number,
  itemW: number,
  itemH: number,
): { x: number; y: number } {
  'worklet';
  return {
    x: Math.max(0, Math.min(x, boardW - itemW)),
    y: Math.max(0, Math.min(y, boardH - itemH)),
  };
}
