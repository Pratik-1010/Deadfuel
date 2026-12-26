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

function noise(x, y, scale) {
  const u = x / scale
  const v = y / scale
  const a = Math.floor(u)
  const b = Math.floor(v)
  const t = u - a
  const s = v - b
  const c = (a + 1) % (W / scale)
  return (hash(a, b) * (1 - t) + hash(c, b) * t) * (1 - s)
    + (hash(a, b + 1) * (1 - t) + hash(c, b + 1) * t) * s
}

// The two nearest fracture cells meet at the bottom of each fissure.
function fracture(u, v) {
  let first = Infinity
  let second = Infinity
  for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
    for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
      const dx = i + 0.1 + 0.8 * hash(i & 7, j) - u
      const dy = j + 0.1 + 0.8 * hash(i & 7, j + 71) - v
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
      const warp = 14 * coarse + 4 * chip + grain
      const layer = Math.sin(0.36 * (y + warp) + 2 * Math.sin(x * Math.PI / 64))
      const seam = fracture((x + warp) / 64, (y + 9 * noise(x, y, 16) + 2 * chip) / 64)
      const crack = seam * seam * Math.min(1, coarse * 2)
      height[i] = 1.5 * coarse + 0.3 * chip + 0.13 * grain + 0.26 * layer - 1.9 * crack
      const tint = 169 + 55 * coarse + 35 * chip + 34 * grain + 18 * layer - 115 * crack
      color[4 * i] = tint
      color[4 * i + 1] = tint - 6 + 10 * layer
      color[4 * i + 2] = tint - 13 + 15 * layer
      color[4 * i + 3] = 255
      ao[i] = 255 - 181 * seam - 43 * crack
    }
  }
  for (let i = 0; i < height.length; i++) {
    const x = i % W
    const dx = height[x ? i - 1 : i + W - 1] - height[x < W - 1 ? i + 1 : i - W + 1]
    const dy = height[i >= W ? i - W : i] - height[i + W < height.length ? i + W : i]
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
