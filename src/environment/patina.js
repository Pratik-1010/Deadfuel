import {
  DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace,
} from 'three'

const size = 256
const clamp = value => Math.max(0, Math.min(1, value))
let iron

function tile(data) {
  const map = new DataTexture(data, size, size)
  map.wrapS = map.wrapT = RepeatWrapping
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.anisotropy = 4
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

// Four metres per repeat. Stretch the grime down each face and leave the paint to vertex colours.
export function weatheredIron() {
  if (iron) return iron
  let seed = 345
  const noise = new Float32Array(size * size)
  for (let i = 0; i < noise.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    noise[i] = seed / 4294967296 - 0.5
  }
  const at = (x, y) => noise[(y % size) * size + x % size]
  function layer(x, y, w, h) {
    const a = x - x % w, b = y - y % h
    const u = (x - a) / w, v = (y - b) / h
    return (at(a, b) * (1 - u) + at(a + w, b) * u) * (1 - v)
      + (at(a, b + h) * (1 - u) + at(a + w, b + h) * u) * v
  }
  const paint = new Uint8ClampedArray(noise.length * 4)
  const finish = new Uint8Array(paint.length)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = 4 * (y * size + x)
      const chips = at(x, y)
      const stain = layer(x, y, 32, 32) + layer(x, y, 8, 8) * 0.6
      const streak = clamp(3 * layer(x, y, 2, 64) + stain - 0.34)
      const oxide = clamp(6 * (stain + 0.24 * streak + 0.53 * chips - 0.31))
      const tint = 245 + 22 * chips - 34 * streak - 32 * stain
      paint[i] = tint - 37 * oxide
      paint[i + 1] = tint - 96 * oxide
      paint[i + 2] = tint - 132 * oxide
      paint[i + 3] = 255
      finish[i] = 255 - 50 * oxide
      finish[i + 1] = 184 + 8 * chips + 66 * oxide
      finish[i + 2] = 105 - 100 * oxide
      finish[i + 3] = 255
    }
  }
  const map = tile(new Uint8Array(paint.buffer))
  map.colorSpace = SRGBColorSpace
  const packed = tile(finish)
  iron = new MeshStandardMaterial({
    vertexColors: true, map, aoMap: packed, metalness: 1, metalnessMap: packed, roughnessMap: packed,
  })
  return iron
}
