import {
  Color, DataTexture, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter,
  Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Vector2,
} from 'three'

import { HALF_WIDTH, right, roadAt, route } from './circuit.js'
import { depositAt } from './hazards.js'
import { CELLS, EXTENT, SPACING, groundAt, heightAt } from './elevation.js'
import { overRiver } from './crossing.js'
import { trackSurface } from './surfaces.js'

const size = 1024
const pixel = (x, y) => (y & (size - 1)) * size + (x & (size - 1))

function texture(data) {
  const map = new DataTexture(data, size, size)
  map.wrapS = map.wrapT = RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.anisotropy = 8
  map.repeat.set(80, 80)
  map.needsUpdate = true
  return map
}

// Generate a seamless 20 m patch. The same height field shapes both wind ridges
// and gravel, so the lighting follows the sun and the car's headlamps.
function sandTextures(random) {
  const grains = new Float32Array(size * size)
  const height = new Float32Array(grains.length)
  const tone = new Float32Array(grains.length)
  for (let i = 0; i < grains.length; i++) grains[i] = random() - 0.5

  function noise(x, y, scale) {
    const a = x - x % scale
    const b = y - y % scale
    const u = (x - a) / scale
    const v = (y - b) / scale
    const top = grains[pixel(a, b)] * (1 - u) + grains[pixel(a + scale, b)] * u
    const bottom = grains[pixel(a, b + scale)] * (1 - u) + grains[pixel(a + scale, b + scale)] * u
    return top * (1 - v) + bottom * v
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = pixel(x, y)
      const drift = noise(x, y, 128)
      const grit = noise(x, y, 8)
      const wave = (y * 37 + x * 13) * 2 * Math.PI / size + drift * 10 + noise(x, y, 32) * 1.8
      const ridge = Math.sin(wave + 0.43 * Math.sin(wave)) * Math.max(0, 0.46 + 1.5 * noise(x, y, 64))
      height[i] = ridge * 0.61 + grit * 0.52 + grains[i] * 0.24
      tone[i] = 211 + 45 * drift + 34 * grit + 65 * grains[i] + 9 * ridge
    }
  }
  for (let i = 0; i < 8000; i++) {
    const cx = random() * size
    const cy = random() * size
    const radius = 0.8 + random() ** 4 * 3.8
    for (let y = Math.ceil(cy - radius); y <= cy + radius; y++) {
      for (let x = Math.ceil(cx - radius); x <= cx + radius; x++) {
        const profile = 1 - ((x - cx) ** 2 + 1.6 * (y - cy) ** 2) / (radius * radius)
        if (profile <= 0) continue
        const j = pixel(x, y)
        height[j] += radius * profile * 0.45
        tone[j] -= 56 + 32 * grains[j]
      }
    }
  }
  const albedo = new Uint8ClampedArray(grains.length * 4)
  const normals = new Uint8Array(grains.length * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = pixel(x, y)
      const left = height[pixel(x - 1, y)]
      const right = height[pixel(x + 1, y)]
      const down = height[pixel(x, y - 1)]
      const up = height[pixel(x, y + 1)]
      const dx = (left - right) * 0.5
      const dy = (down - up) * 0.5
      const scale = 127 / Math.sqrt(1 + dx * dx + dy * dy)
      normals[4 * i] = 128 + dx * scale
      normals[4 * i + 1] = 128 + dy * scale
      normals[4 * i + 2] = 128 + scale
      normals[4 * i + 3] = 255
      // Bake contact darkening into the grain colour to avoid a third sampler.
      const cavity = Math.max(0, (left + right + down + up) / 4 - height[i])
      const value = tone[i] - 50 * cavity
      albedo[4 * i] = albedo[4 * i + 1] = albedo[4 * i + 2] = value
      albedo[4 * i + 3] = 255
    }
  }
  const map = texture(new Uint8Array(albedo.buffer))
  map.colorSpace = SRGBColorSpace
  return { map, normalMap: texture(normals) }
}

// Static contact darkening at the feet of cliffs, buildings and wrecks. Use the
// collider footprints once, without a per-frame pass or retaining a texture.
function shelter(footprints) {
  const mask = new Uint8Array((CELLS + 1) ** 2)
  for (const { x, z, r } of footprints) {
    const col = (x + EXTENT) / SPACING, row = (z + EXTENT) / SPACING
    const fringe = Math.min(12, 1.9 + r * 0.64)
    const reach = (r + fringe) / SPACING
    for (let i = Math.max(0, Math.ceil(col - reach)); i <= Math.min(CELLS, col + reach); i++) {
      for (let j = Math.max(0, Math.ceil(row - reach)); j <= Math.min(CELLS, row + reach); j++) {
        const d = Math.hypot(i - col, j - row) * SPACING
        const taper = Math.max(0, Math.min(1, 1 + (r * 0.8 - d) / fringe))
        const n = i * (CELLS + 1) + j
        mask[n] = Math.max(mask[n], 192 * taper * taper * (3 - 2 * taper))
      }
    }
  }
  return (x, z) => mask[(x + EXTENT) / SPACING * (CELLS + 1) + (z + EXTENT) / SPACING] / 255
}

function terrainTile(scene, material, x0, z0, size, spacing, shade) {
  const cells = size / spacing
  const geometry = new PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2)
  geometry.translate(x0 + size / 2, 0, z0 + size / 2)
  const positions = geometry.attributes.position
  const colors = []
  const color = new Color()
  const silt = new Color(0xffdfa2)
  const crest = new Color(0xffde93)
  const rubble = new Color(0x864633)
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i)
    const z = positions.getZ(i)
    positions.setY(i, groundAt(x, z))
    geometry.attributes.uv.setXY(i, x / 1600 + 0.5, 0.5 - z / 1600)
    const dune = Math.sin(x * 0.073 + Math.sin(z * 0.14)) * Math.cos(z * 0.085)
    const light = (1 + dune * 0.14 + 0.045 * Math.sin(x * 1.37 - z * 0.87)) * (1 - shade(x, z))
    color.setHex(0xeda968).lerp(silt, Math.min(1, Math.max(0, -positions.getY(i) / 6))).multiplyScalar(light)
    const course = roadAt(x, z)
    const patch = course && depositAt(course.index, course.offset)
    if (patch) color.lerp(patch.kind === 'drift' ? crest : rubble, patch.amount * 0.85)
    colors.push(color.r, color.g, color.b)
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  // Opposite tiles need identical edge normals at grazing sunlight angles.
  const normals = geometry.attributes.normal
  for (let i = 0; i < positions.count; i++) {
    const col = i % (cells + 1)
    if (i > cells && i < positions.count - cells - 1 && col > 0 && col < cells) continue
    const x = positions.getX(i), z = positions.getZ(i)
    const dx = groundAt(x - spacing, z) - groundAt(x + spacing, z)
    const dz = groundAt(x, z - spacing) - groundAt(x, z + spacing)
    const length = Math.hypot(dx, spacing * 2, dz)
    normals.setXYZ(i, dx / length, 2 * spacing / length, dz / length)
  }
  const sand = new Mesh(geometry, material)
  sand.receiveShadow = true
  scene.add(sand)
  return geometry
}

export function addSand(scene, random, footprints = []) {
  const shade = shelter(footprints)
  const textures = sandTextures(random)
  const material = new MeshStandardMaterial({
    ...textures, vertexColors: true, roughness: 1,
  })
  // Separate tiles let the camera and shadow pass cull most of the desert.
  const size = EXTENT / 2
  for (let x = -EXTENT; x < EXTENT; x += size) {
    for (let z = -EXTENT; z < EXTENT; z += size) {
      terrainTile(scene, material, x, z, size, SPACING, shade)
    }
  }

  const columns = 44
  const path = new PlaneGeometry(HALF_WIDTH * 2, 1, columns, route.length * 2).rotateX(-Math.PI / 2)
  const points = path.attributes.position
  const tint = []
  for (let i = 0; i < points.count; i++) {
    // Reverse the row order to keep the top of the strip facing up.
    const row = (route.length - Math.floor(i / (columns + 1)) / 2) % route.length
    const a = Math.floor(row)
    const b = (a + 1) % route.length
    const across = points.getX(i)
    const { clay, gravel, ruts, sand, scree } = trackSurface(row, across)
    const x = route[a].x + right[a].x * across
    const z = route[a].z + right[a].z * across
    const px = a === row ? x : (x + route[b].x + right[b].x * across) / 2
    const pz = a === row ? z : (z + route[b].z + right[b].z * across) / 2
    points.setXYZ(i, px, heightAt(px, pz) + 0.009, pz)
    path.attributes.uv.setXY(i, px / 1600 + 0.5, 0.5 - pz / 1600)
    // Wandering pairs of compressed impressions. The edges break up in loose sand.
    const wind = Math.sin(row * 0.31 + across) + 0.45 * Math.sin(row * 0.7 - across * 2)
    const offset = across + 0.48 * Math.sin(row * 0.15) + 0.26 * Math.sin(row * 0.29)
    const front = Math.abs(Math.abs(offset) - 1.08)
    const convoy = Math.abs(Math.abs(offset + 0.62 * Math.sin(row * 0.23)) - 3.58)
    const marks = Math.max(0, 1 - Math.min(front, convoy) * 2.6)
    const washboard = 0.5 + 0.5 * Math.sin(2.75 * row + 0.7 * across + 0.58 * wind)
    const wear = 0.26 + random() * 0.21 + (0.33 + 0.24 * ruts) * marks + 0.12 * wind
      + 0.52 * ruts * washboard + 0.36 * scree
    const edge = Math.min(1, Math.max(0, (HALF_WIDTH - Math.abs(across) - 0.72 * wind) / 2.8))
    const opacity = overRiver(px, pz) ? 0 : edge * (1 - sand) * Math.min(1, wear + 0.2 * gravel)
    tint.push(1 - 0.52 * gravel, 1 - 0.22 * gravel - 0.16 * clay, 1 + 0.24 * gravel - 0.15 * clay, opacity)
  }
  path.setAttribute('color', new Float32BufferAttribute(tint, 4))
  path.computeVertexNormals()
  const tracks = new Mesh(path, new MeshStandardMaterial({
    ...textures, normalScale: new Vector2(0.45, 0.45),
    color: 0x995d39, vertexColors: true, transparent: true,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }))
  tracks.receiveShadow = true
  scene.add(tracks)
}
