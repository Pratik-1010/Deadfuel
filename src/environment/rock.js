import {
  DataTexture, DodecahedronGeometry, LinearFilter, LinearMipmapLinearFilter,
  MeshStandardMaterial, RedFormat, RepeatWrapping, SRGBColorSpace, Vector3,
} from 'three'

const W = 512
const H = 256

function texture(bytes, format) {
  const map = new DataTexture(bytes, W, H, format)
  map.wrapS = RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.needsUpdate = true
  return map
}

// Periodic noise keeps the longitude seam closed without advancing the scenery RNG.
function hash(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function noise(x, y, scale, rise = scale) {
  const u = x / scale
  const v = y / rise
  const a = Math.floor(u)
  const b = Math.floor(v)
  const t = u - a
  const s = v - b
  const c = (a + 1) % (W / scale)
  const d = (b + 1) % (H / rise)
  return (hash(a, b) * (1 - t) + hash(c, b) * t) * (1 - s)
    + (hash(a, d) * (1 - t) + hash(c, d) * t) * s
}

// The two nearest fracture cells meet at the bottom of each fissure.
function fracture(u, v) {
  let first = Infinity
  let second = Infinity
  for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
    for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
      const dx = i + 0.1 + 0.8 * hash(i & 7, j & 3) - u
      const dy = j + 0.1 + 0.8 * hash(i & 7, (j & 3) + 71) - v
      const d = dx * dx + dy * dy
      second = Math.min(second, Math.max(first, d))
      first = Math.min(first, d)
    }
  }
  return Math.max(0, 1 - 9 * (Math.sqrt(second) - Math.sqrt(first)))
}

function sandstone() {
  const color = new Uint8ClampedArray(W * H * 4)
  const normal = new Uint8Array(W * H * 4)
  const ao = new Uint8Array(W * H)
  const height = new Float32Array(W * H)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      const grain = hash(x, y)
      const coarse = noise(x, y, 32)
      const chip = noise(x, y, 4)
      const streak = noise(x, y, 8, 64)
      const warp = 9 * coarse + 2 * chip + grain
      const layer = Math.sin(2 * Math.PI * 17 / H * (y + warp) + Math.sin(x * Math.PI / 64))
      const bed = noise(x, y, 64, 4)
      const seam = fracture((x + warp) / 64, (y + 9 * noise(x, y, 16) + 2 * chip) / 64)
      const crack = seam * seam * Math.min(1, Math.max(0, 3 * coarse - 1.04))
      height[i] = 1.3 * coarse + 1.17 * bed + 0.62 * chip + 0.26 * grain + 0.12 * layer - 2.15 * crack
      const tint = 112 + 59 * coarse + 43 * streak + 32 * chip + 41 * grain + 35 * bed + 6 * layer - 66 * crack
      color[4 * i] = tint
      color[4 * i + 1] = tint - 6 + 10 * layer
      color[4 * i + 2] = tint - 13 + 15 * layer
      color[4 * i + 3] = 255
      ao[i] = 255 - 209 * crack
    }
  }
  for (let i = 0; i < height.length; i++) {
    const x = i % W
    const dx = height[x ? i - 1 : i + W - 1] - height[x < W - 1 ? i + 1 : i - W + 1]
    const dy = height[(i + height.length - W) % height.length] - height[(i + W) % height.length]
    const scale = 127 / Math.sqrt(1 + dx * dx + dy * dy)
    normal[4 * i] = 128 + dx * scale
    normal[4 * i + 1] = 128 + dy * scale
    normal[4 * i + 2] = 128 + scale
    normal[4 * i + 3] = 255
  }
  const map = texture(new Uint8Array(color.buffer))
  map.colorSpace = SRGBColorSpace
  return new MeshStandardMaterial({ map, normalMap: texture(normal), aoMap: texture(ao, RedFormat), roughness: 0.93 })
}

export function createRock() {
  const geometry = new DodecahedronGeometry(1)
  const p = geometry.attributes.position
  const { normal, uv } = geometry.attributes
  const n = new Vector3()
  const across = new Vector3()
  const up = new Vector3()
  const point = new Vector3()
  for (let i = 0; i < p.count; i++) {
    // Project each original facet as a plane. Spherical UVs pinch the cracks at the poles.
    if (i % 3 === 0) {
      n.fromBufferAttribute(normal, i)
      across.set(n.z, 0, -n.x).normalize()
      up.crossVectors(n, across)
    }
    point.fromBufferAttribute(p, i)
    uv.setXY(i, 0.5 + n.x * 0.5 + point.dot(across) * 0.39, 0.5 + point.dot(up) * 0.78)
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const radius = 1 + 0.16 * Math.sin(4 * x - 5 * y + z)
    p.setXYZ(i, radius * x, Math.min(y * radius, 0.73 + 0.19 * x - 0.12 * z), radius * z)
  }
  geometry.computeVertexNormals()
  return { geometry, material: sandstone() }
}
