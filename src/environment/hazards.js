// Sample numbers follow the loop, lateral distances are in metres. Positive
// sides are on the driver's right. The opposite line always remains passable.
export const deposits = [
  { index: 101, side: 1, length: 14, kind: 'drift', depth: 0.25 },
  { index: 179, side: 1, length: 13, kind: 'scree', depth: 0.06 },
  { index: 364, side: -1, length: 15, kind: 'ruts', depth: -0.09 },
  { index: 469, side: -1, length: 17, kind: 'drift', depth: 0.32 },
  { index: 599, side: 1, length: 15, kind: 'drift', depth: 0.31 },
  { index: 643, side: -1, length: 15, kind: 'drift', depth: 0.34 },
  { index: 787, side: -1, length: 13, kind: 'scree', depth: 0.08 },
  { index: 840, side: 1, length: 9, kind: 'ruts', depth: -0.08 },
]

function fade(t) {
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)
}

// A fan, curved across one line and tapering into the shoulder. No per-frame
// randomness. The mesh, tyre forces and Rapier terrain all see the same patch.
export function depositAt(index, offset) {
  for (const patch of deposits) {
    const t = (index - patch.index) / patch.length
    if (Math.abs(t) >= 1) continue
    const across = patch.side * offset
    const front = across + 0.78 + 0.49 * Math.sin(t * 4) + 0.32 * Math.sin(t * 8)
    const amount = (0.5 + 0.5 * Math.cos(Math.PI * t)) * fade(front / 4.3) * fade((13 - across) / 6)
    if (amount > 0) return { amount, kind: patch.kind, rise: amount * patch.depth }
  }
  return null
}
