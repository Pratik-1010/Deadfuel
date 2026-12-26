import { DataTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three'

const size = 128

function texture(pixels) {
  const map = new DataTexture(pixels, size, size)
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

// Periodic noise keeps the patina continuous around pipes and rims.
function weatheredMetal(oxidised) {
  const color = new Uint8Array(size * size * 4)
  const surface = new Uint8Array(color.length)
  let seed = oxidised ? 1349 : 696
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const noise = Float32Array.from({ length: size * size }, random)
  const at = (x, y) => noise[(y % size) * size + x % size]
  const mix = (a, b, t) => a + (b - a) * t
  function layer(x, y, step) {
    const u = x - x % step
    const v = y - y % step
    const t = (x - u) / step
    return mix(mix(at(u, v), at(u + step, v), t),
      mix(at(u, v + step), at(u + step, v + step), t), (y - v) / step)
  }
  for (let y = 0; y < size; y++) {
    const seam = Math.max(0, 1 - Math.min(y, size - 1 - y) / 12)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      const grain = at(x, y)
      const corrosion = layer(x, y, 32) * 0.45 + layer(x, y, 8) * 0.3 +
        layer(x, y, 2) * 0.15 + grain * 0.1 + seam * 0.17
      const rust = Math.min(1, Math.max(0, (corrosion - (oxidised ? 0.29 : 0.6)) * 11))
      const pit = rust * Math.max(0, 0.42 - grain)
      const chrome = 192 + 17 * at(x, 0) + grain * 19
      const oxide = (111 + 71 * grain) * (1 - pit)
      color[i] = mix(chrome, oxide, rust)
      color[i + 1] = mix(chrome, oxide * 0.46, rust)
      color[i + 2] = mix(chrome + 4, oxide * 0.22, rust)
      color[i + 3] = 255
      // Linear RGB channels carry occlusion, roughness and metalness.
      surface[i] = 255 * (1 - pit - seam * 0.21)
      surface[i + 1] = mix(42 + 38 * grain, 248 - 20 * grain, rust)
      surface[i + 2] = mix(249, 8, rust)
      surface[i + 3] = 255
    }
  }
  const map = texture(color)
  map.colorSpace = SRGBColorSpace
  const packed = texture(surface)
  return { map, roughness: 1, metalness: 1, aoMap: packed, roughnessMap: packed, metalnessMap: packed }
}

// Share texture data across vehicles, keeping material colours independent for damage.
export const chrome = weatheredMetal(false)
export const rust = weatheredMetal(true)
