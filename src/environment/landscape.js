import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute,
  InstancedMesh, MathUtils, Mesh, MeshStandardMaterial, Object3D,
} from 'three'
import { LIMIT } from '../physics/world.js'
import { addSand } from './sand.js'
import { createRock } from './rock.js'
import { nearCircuit } from './circuit.js'
import { heightAt } from './elevation.js'
import { addEdgePosts, addStartGate, addCheckpoints } from './trackside.js'
import { addGrid } from './grid.js'
import { addIndustry } from './industry.js'
import { addBarriers } from './barriers.js'
import { addPowerLine } from './powerLine.js'

function addMountains(scene, random, obstacle) {
  const positions = []
  const colors = []
  const indices = []
  const sandstone = new Color()
  const tiers = [
    // Height, radius and sandstone color for the talus, walls and cap.
    [0, 1.5, 0xc37a4c], [0.18, 0.96, 0xb86237], [0.24, 0.82, 0x9c4829],
    [0.3, 0.78, 0xac5532], [0.32, 0.72, 0xbf6236], [0.6, 0.68, 0xa74d2a],
    [0.63, 0.64, 0xbc6239], [0.91, 0.6, 0xa55031], [0.94, 0.64, 0x8c4029],
    [1, 0.59, 0xd27a47], [1, 0, 0xc97545],
  ]

  function mesa(x, z, width, height, depth = width) {
    if (nearCircuit(x, z, Math.max(width, depth) * 1.82)) return
    const sides = 36
    const ribs = Array.from({ length: sides }, () => 0.81 + random() * 0.34)
    for (const [layer, radius, tint] of tiers) {
      const start = positions.length / 3
      for (let i = 0; i < sides; i++) {
        const a = i * Math.PI * 2 / sides
        const r = radius * (ribs[i] + random() * 0.06)
        const y = height * layer * (1 + Math.sin(3 * a) * 0.025 + random() * 0.02)
        positions.push(x + width * r * Math.cos(a), y - 0.4, z + depth * r * Math.sin(a))
        sandstone.setHex(tint).multiplyScalar(0.7 + ribs[i] * 0.3 + random() * 0.1)
        colors.push(sandstone.r, sandstone.g, sandstone.b)
        if (layer === 0) continue
        const j = start + i
        const k = start + (i + 1) % sides
        indices.push(j - sides, j, k, k, k - sides, j - sides)
      }
    }
    if (Math.max(Math.abs(x), Math.abs(z)) < LIMIT + width) {
      obstacle(x, z, Math.max(width, depth) * 1.36)
    }
  }

  mesa(-32, -103, 20, 21, 14)
  mesa(-5, -105, 6, 20)
  mesa(83, -59, 19, 22)
  mesa(68, -62, 8, 17)
  mesa(107, -49, 28, 34)
  mesa(31, -182, 12, 25)
  mesa(46, -188, 5, 21)
  for (let i = 0; i < 90; i++) {
    const x = (random() * 2 - 1) * LIMIT
    const z = (random() * 2 - 1) * LIMIT
    if (Math.hypot(x, z) < 195) continue
    const width = 7 + random() * 25
    mesa(x, z, width, width * (0.36 + random() * 0.84))
  }
  for (let i = 0; i < 72; i++) {
    const angle = i * Math.PI / 36
    const x = Math.cos(angle)
    const z = Math.sin(angle)
    const d = (LIMIT + 45 + random() * 45) / Math.max(Math.abs(x), Math.abs(z))
    mesa(x * d, z * d, 45 + random() * 34, 15 + random() * 34)
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  const mountains = new Mesh(geometry, new MeshStandardMaterial({ flatShading: true, vertexColors: true }))
  scene.add(mountains)
}

function grassGeometry(random) {
  const vertices = []
  for (let i = 0; i < 34; i++) {
    const a = random() * Math.PI * 2
    const x = Math.cos(a)
    const z = Math.sin(a)
    const spread = random() * 0.83
    vertices.push(
      x * 0.23 - z * 0.047, 0, z * 0.23 + x * 0.047,
      x * 0.23 + z * 0.047, 0, z * 0.23 - x * 0.047,
      x * spread, 0.35 + random() * 0.64, z * spread,
    )
  }
  const blades = new BufferGeometry()
  blades.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  blades.computeVertexNormals()
  return blades
}

// Smaller batches let the camera and shadow frusta cull distant patches independently.
function addPatches(scene, patches, geometry, material) {
  for (const entries of patches.values()) {
    const mesh = new InstancedMesh(geometry, material, entries.length)
    entries.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, color)
    })
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
  }
}

function scatter(scene, random, obstacle) {
  const rocks = new Map()
  const shrubs = new Map()
  const blades = grassGeometry(random)
  const pose = new Object3D()
  const color = new Color()

  function place(patches) {
    const { x, z } = pose.position
    const key = Math.floor(x / 150) + ',' + Math.floor(z / 150)
    if (!patches.has(key)) patches.set(key, [])
    pose.updateMatrix()
    patches.get(key).push({ matrix: pose.matrix.clone(), color: color.clone() })
  }

  function stone(x, z, r) {
    if (r > 0.09 && nearCircuit(x, z, r)) return
    pose.position.set(x, heightAt(x, z) - r * 0.11, z)
    pose.rotation.set(random() * 0.36, random() * Math.PI, random() * 0.38)
    pose.scale.set(r, r * (0.44 + random() * 0.56), r * (0.65 + random() * 0.38))
    color.setHex(random() > 0.45 ? 0x985536 : 0x704132).multiplyScalar(0.74 + random() * 0.6)
    place(rocks)
    if (r > 0.82) obstacle(x, z, r * 0.84)
  }

  for (const [x, z, r] of [
    [-6.4, -10, 1.8], [-4.7, -9.1, 0.63], [-9, -12, 2.8], [10.7, -6, 1.6],
    [9.4, -5, 0.52], [12.6, -7.6, 2.3], [15, -25, 2.6], [18, -25, 1.5],
    [6, -33, 1.4], [7.6, -34, 0.8], [-4.8, -2, 0.31], [5.6, 0.5, 0.37],
  ]) stone(x, z, r)

  for (let i = 0; i < 2100; i++) {
    const span = i < 180 ? 68 : LIMIT
    const x = (random() * 2 - 1) * span
    const z = (random() * 2 - 1) * span
    if (Math.hypot(x, z) < 10) continue
    const size = 0.12 + random() ** 4 * 2.1
    stone(x, z, size)
    for (let j = 0; j < 4; j++) {
      stone(x + random() * 6 - 3, z + random() * 6 - 3, size * (random() * 0.35 + 0.08))
    }
  }
  for (let i = 0; i < 3000; i++) {
    const span = i < 400 ? 25 : LIMIT
    stone((random() - 0.5) * 2 * span, (random() - 0.5) * 2 * span, 0.02 + random() ** 3 * 0.125)
  }
  for (let i = 0; i < 4800; i++) {
    const span = i < 400 ? 56 : LIMIT
    const x = (random() * 2 - 1) * span
    const z = (random() * 2 - 1) * span
    if (nearCircuit(x, z, 0.5)) continue
    pose.position.set(x, heightAt(x, z), z)
    pose.rotation.set(0, random() * Math.PI, 0)
    pose.scale.setScalar(0.18 + random() ** 2 * 0.57)
    color.setHex(random() > 0.5 ? 0x99703d : 0xd59d4e)
    place(shrubs)
  }
  const rock = createRock()
  addPatches(scene, rocks, rock.geometry, rock.material)
  addPatches(scene, shrubs, blades, new MeshStandardMaterial({ side: DoubleSide }))
}

export function addScenery(scene, obstacle) {
  const random = MathUtils.seededRandom
  MathUtils.seededRandom(71)
  addMountains(scene, random, obstacle)
  scatter(scene, random, obstacle)
  addPowerLine(scene, obstacle)
  addIndustry(scene, obstacle)
}

export function createDesert(scene, obstacle, wall) {
  MathUtils.seededRandom(37)
  addSand(scene, MathUtils.seededRandom)
  addScenery(scene, obstacle)
  addStartGate(scene, obstacle)
  addGrid(scene)
  addEdgePosts(scene)
  addBarriers(scene, wall)
  addCheckpoints(scene)
}
