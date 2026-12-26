import {
  Color, DataTexture, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter,
  Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Vector2,
} from 'three'

import { HALF_WIDTH, right, route } from './circuit.js'
import { hills, heightAt } from './elevation.js'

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

function terrainTile(scene, material, random, x0, z0, size, spacing) {
  const cells = size / spacing
  const geometry = new PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2)
  geometry.translate(x0 + size / 2, 0, z0 + size / 2)
  const positions = geometry.attributes.position
  const colors = []
  const color = new Color()
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i)
    const z = positions.getZ(i)
    positions.setY(i, heightAt(x, z))
    geometry.attributes.uv.setXY(i, x / 1600 + 0.5, 0.5 - z / 1600)
    const dune = Math.sin(x * 0.073 + Math.sin(z * 0.14)) * Math.cos(z * 0.085)
    const light = 1 + dune * 0.23 + (random() - 0.5) * 0.17
    color.setHex(0xedaf73).multiplyScalar(light)
    colors.push(color.r, color.g, color.b)
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  const sand = new Mesh(geometry, material)
  sand.receiveShadow = true
  scene.add(sand)
  return geometry
}

export function addSand(scene, random) {
  const textures = sandTextures(random)
  const material = new MeshStandardMaterial({
    ...textures, vertexColors: true, roughness: 1,
  })
  // Replace coarse cells only under hills with metre-spaced terrain.
  const base = terrainTile(scene, material, random, -800, -800, 1600, 8)
  for (const { x, z, radius } of hills) {
    const left = Math.floor((x - radius) / 8) * 8
    const top = Math.floor((z - radius) / 8) * 8
    const size = Math.ceil(Math.max(x - left + radius, z - top + radius) / 8) * 8
    for (let dz = top; dz < top + size; dz += 8) {
      const cell = (dz + 800) / 8 * 200 + (left + 800) / 8
      base.index.array.fill(0, cell * 6, (cell + size / 8) * 6)
    }
    terrainTile(scene, material, random, left, top, size, 1)
  }

  const columns = 40
  const path = new PlaneGeometry(HALF_WIDTH * 2, 1, columns, route.length * 2).rotateX(-Math.PI / 2)
  const points = path.attributes.position
  const tint = []
  for (let i = 0; i < points.count; i++) {
    // Reverse the row order to keep the top of the strip facing up.
    const row = (route.length - Math.floor(i / (columns + 1)) / 2) % route.length
    const a = Math.floor(row)
    const b = (a + 1) % route.length
    const across = points.getX(i)
    const x = route[a].x + right[a].x * across
    const z = route[a].z + right[a].z * across
    const px = a === row ? x : (x + route[b].x + right[b].x * across) / 2
    const pz = a === row ? z : (z + route[b].z + right[b].z * across) / 2
    points.setXYZ(i, px, heightAt(px, pz) + 0.009, pz)
    path.attributes.uv.setXY(i, px / 1600 + 0.5, 0.5 - pz / 1600)
    const offset = across + 0.16 * Math.sin(row * 0.37) + 0.23 * Math.sin(row * 0.16)
    const rut = Math.abs(Math.abs(offset) - 1.08)
    const shoulder = Math.abs(across) / HALF_WIDTH
    const wear = 0.45 + random() * 0.16 + 0.22 * Math.max(0, 1 - rut * 2)
    const edge = Math.min(1, (1 - shoulder) * 8)
    const rim = Math.max(0, 1 - Math.abs(shoulder - 0.87) * 16)
    tint.push(1, 1, 1, edge * (wear - 0.36 * rim))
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
