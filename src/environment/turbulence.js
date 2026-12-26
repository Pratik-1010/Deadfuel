import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, RepeatWrapping } from 'three'

// One tile of wind turbulence shared by the sky, wind plumes and tyre spray.
let texture
export function turbulence() {
  if (texture) return texture
  const size = 256
  const values = new Uint8Array(size ** 2)
  let seed = 623
  for (let i = 0; i < values.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    values[i] = seed >>> 24
  }
  const at = (x, y) => values[(x & 255) + (y & 255) * size]
  const curve = t => t * t * (3 - 2 * t)
  function layer(x, y, span) {
    const a = x - x % span, b = y - y % span
    const u = curve((x - a) / span), v = curve((y - b) / span)
    return (at(a, b) * (1 - u) + at(a + span, b) * u) * (1 - v)
      + (at(a, b + span) * (1 - u) + at(a + span, b + span) * u) * v
  }
  const data = new Uint8Array(size ** 2)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      data[x + size * y] = 0.45 * layer(x, y, 32) + 0.25 * layer(x, y, 16)
        + 0.14 * layer(x, y, 8) + 0.085 * layer(x, y, 4) + 0.05 * layer(x, y, 2) + 0.025 * at(x, y)
    }
  }
  texture = new DataTexture(data, size, size, RedFormat)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}
