// Cosine profiles meet the flat desert with zero slope. Shorter crests launch at speed.
export const hills = [
  { x: 70, z: -132, radius: 58, height: 5 },
  { x: 344, z: -178, radius: 32, height: 4.5 },
  { x: 225, z: 10, radius: 90, height: 9 },
  { x: 155, z: 298, radius: 72, height: 6 },
  { x: -115, z: 108, radius: 32, height: 4.5 },
]

export function heightAt(x, z) {
  for (const hill of hills) {
    const d2 = (x - hill.x) ** 2 + (z - hill.z) ** 2
    if (d2 < hill.radius ** 2) {
      return hill.height * 0.5 * (1 + Math.cos(Math.PI * Math.sqrt(d2) / hill.radius))
    }
  }
  return 0
}
