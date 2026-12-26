import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute,
  InstancedMesh, MathUtils, Mesh, MeshStandardMaterial, Object3D,
} from 'three'
import { LIMIT } from '../physics/world.js'
import { addSand } from './sand.js'
import { addGeology } from './geology.js'
import { createRock } from './rock.js'
import { HALF_WIDTH, nearCircuit, right, route } from './circuit.js'
import { deposits } from './hazards.js'
import { heightAt } from './elevation.js'
import { addEdgePosts, addStartGate, addCheckpoints, addWarnings } from './trackside.js'
import { addGrid } from './grid.js'
import { addIndustry } from './industry.js'
import { addConvoy } from './convoy.js'
import { addOutpost } from './outpost.js'
import { raisePennants } from './salvage.js'
import { addBarriers } from './barriers.js'
import { addPowerLine } from './powerLine.js'
import { addBridge } from './bridge.js'
import { overRiver } from './crossing.js'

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
function addPatches(scene, patches, geometry, material, range) {
  const batches = []
  for (const entries of patches.values()) {
    const mesh = new InstancedMesh(geometry, material, entries.length)
    entries.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, color)
    })
    mesh.castShadow = mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    batches.push(mesh)
    scene.add(mesh)
  }
  return camera => {
    for (const mesh of batches) {
      const { center, radius } = mesh.boundingSphere
      const distance2 = center.distanceToSquared(camera)
      mesh.visible = distance2 < (range + radius) ** 2
      mesh.castShadow = distance2 < (70 + radius) ** 2
    }
  }
}

function scatter(scene, random, obstacle, rock, outcrops) {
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

  function stone(x, z, r, loose = false) {
    if (overRiver(x, z) || !loose && r > 0.09 && nearCircuit(x, z, r)) return
    pose.position.set(x, heightAt(x, z) - r * 0.11, z)
    pose.rotation.set(random() * 0.36, random() * Math.PI, random() * 0.38)
    pose.scale.set(r, r * (0.44 + random() * 0.56), r * (0.65 + random() * 0.38))
    if (loose) pose.scale.y *= 0.44
    color.setHex(random() > 0.45 ? 0x985536 : 0x704132).multiplyScalar(0.74 + random() * 0.6)
    place(rocks)
    if (r > 0.82) obstacle(x, z, r * 0.84)
  }

  for (const [x, z, r] of [
    [-6.4, -10, 1.8], [-4.7, -9.1, 0.63], [-9, -12, 2.8], [10.7, -6, 1.6],
    [9.4, -5, 0.52], [12.6, -7.6, 2.3], [15, -25, 2.6], [18, -25, 1.5],
    [6, -33, 1.4], [7.6, -34, 0.8], [-4.8, -2, 0.31], [5.6, 0.5, 0.37],
  ]) stone(x, z, r)

  // Talus collects under fractured faces, while the dune basin has long open sightlines.
  for (const { x, z, radius } of outcrops) {
    for (let i = 0; i < radius * 2; i++) {
      const a = random() * Math.PI * 2
      const d = radius * (0.8 + 0.5 * random())
      stone(x + d * Math.cos(a), z + d * Math.sin(a), 0.22 + 2.7 * random() ** 3)
    }
  }
  for (let i = 0; i < 1200; i++) {
    const span = i < 180 ? 68 : LIMIT
    const x = (random() * 2 - 1) * span
    const z = (random() * 2 - 1) * span
    if (Math.hypot(x, z) < 10) continue
    const wash = Math.sin(x * 0.05 - z * 0.046 + Math.cos(z * 0.1))
    if (z > 145 && x > 15 && wash < 0.78) continue
    const size = 0.12 + random() ** 4 * (wash > 0.4 ? 2.6 : 0.7)
    stone(x, z, size)
    for (let j = 0; j < 4; j++) {
      stone(x + random() * 6 - 3, z + random() * 6 - 3, size * (random() * 0.35 + 0.08))
    }
  }
  for (let i = 0; i < 1800; i++) {
    const span = i < 400 ? 25 : LIMIT
    stone((random() - 0.5) * 2 * span, (random() - 0.5) * 2 * span, 0.02 + random() ** 3 * 0.125)
  }
  for (let i = 0; i < 4800; i++) {
    const span = i < 400 ? 56 : LIMIT
    const x = (random() * 2 - 1) * span
    const z = (random() * 2 - 1) * span
    if (overRiver(x, z) || nearCircuit(x, z, 0.5) || Math.sin(x * 0.07 + z * 0.04) + Math.cos(z * 0.15) < 0.25) continue
    pose.position.set(x, heightAt(x, z), z)
    pose.rotation.set(0, random() * Math.PI, 0)
    pose.scale.setScalar(0.18 + random() ** 2 * 0.57)
    color.setHex(random() > 0.5 ? 0x99703d : 0xd59d4e)
    place(shrubs)
  }
  for (const { kind, index, side, length } of deposits) {
    if (kind !== 'scree') continue
    // A fan of small driveable fragments below the large, solid blocks.
    for (let j = 0; j < 270; j++) {
      const u = random() * 2 - 1
      const i = index + Math.round(u * length)
      const s = 7.7 - (1 - u * u) * random() * 7
      const p = route[i].clone().addScaledVector(right[i], side * s)
      stone(p.x + random() - 0.5, p.z + random() - 0.5, 0.04 + random() ** 2 * 0.17, true)
    }
    for (const [delta, r] of [[-5, 1.28], [0, 1.95], [2, 1.04]]) {
      const i = index + delta
      const p = route[i].clone().addScaledVector(right[i], side * (HALF_WIDTH + 1.21 + r))
      stone(p.x, p.z, r)
    }
  }
  const stones = addPatches(scene, rocks, rock.geometry, rock.material, 220)
  const grass = addPatches(scene, shrubs, blades, new MeshStandardMaterial({ side: DoubleSide }), 100)
  return camera => {
    stones(camera)
    grass(camera)
  }
}

export function addScenery(scene, obstacle) {
  const random = MathUtils.seededRandom
  MathUtils.seededRandom(71)
  const rock = createRock()
  const outcrops = addGeology(scene, random, obstacle, rock.material)
  MathUtils.seededRandom(97)
  const update = scatter(scene, random, obstacle, rock, outcrops)
  addPowerLine(scene, obstacle)
  addIndustry(scene, obstacle)
  addConvoy(scene, obstacle)
  addOutpost(scene, obstacle)
  addBridge(scene)
  return update
}

export function createDesert(scene, obstacle, wall) {
  const footprints = []
  const update = addScenery(scene, (x, z, r, h) => {
    footprints.push({ x, z, r })
    obstacle(x, z, r, h)
  })
  MathUtils.seededRandom(37)
  addSand(scene, MathUtils.seededRandom, footprints)
  addStartGate(scene, obstacle)
  addGrid(scene)
  addEdgePosts(scene)
  addBarriers(scene, wall)
  addCheckpoints(scene)
  addWarnings(scene)
  const flutter = raisePennants(scene)
  return (camera, seconds) => {
    update(camera)
    flutter(seconds)
  }
}
