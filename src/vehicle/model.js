import {
  BoxGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial,
  PlaneGeometry, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createSuspension } from './suspension.js'
import { createWheel, RADIUS } from './wheel.js'
import { createLights } from './lights.js'
import { createFinishes } from './finishes.js'
import { createArmour } from './armour.js'

// Bake rigid parts of the same finish into one draw call.
function assembly() {
  const parts = new Map()
  function add(material, geometry, x, y, z) {
    if (!parts.has(material)) parts.set(material, { geometries: [], limits: [] })
    geometry.translate(x, y, z)
    parts.get(material).geometries.push(geometry.index ? geometry.toNonIndexed() : geometry)
  }

  function box(mat, x, y, z, width, height, depth, pitch = 0, roll = 0, bevel = 0) {
    const geometry = bevel
      ? new RoundedBoxGeometry(width, height, depth, 1, bevel)
      : new BoxGeometry(width, height, depth)
    geometry.rotateX(pitch).rotateZ(roll)
    add(mat, geometry, x, y, z)
  }

  function pipe(mat, a, b, radius) {
    const start = new Vector3(...a)
    const end = new Vector3(...b)
    const mid = start.clone().lerp(end, 0.5)
    const tube = new CylinderGeometry(radius, radius, start.distanceTo(end), 12)
    tube.rotateX(Math.PI / 2).lookAt(end.sub(start))
    add(mat, tube, mid.x, mid.y, mid.z)
  }

  // Append breakable parts last so shedding them only shortens each draw range.
  function breakAt(health) {
    for (const { geometries, limits } of parts.values()) {
      const vertices = geometries.reduce((n, g) => n + g.attributes.position.count, 0)
      limits.push({ health, vertices })
    }
  }

  function bake(finish) {
    const names = new Map(Object.entries(finish).map(([name, material]) => [material, name]))
    return Array.from(parts, ([material, { geometries, limits }]) => ({
      name: names.get(material), geometry: mergeGeometries(geometries), limits,
    }))
  }

  return { add, box, pipe, breakAt, bake }
}

export const AXLE = 1.64
export const HALF_TRACK = 1.06

let contactMap
function createContactMap() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const shade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  shade.addColorStop(0, '#1d0c07ee')
  shade.addColorStop(0.62, '#170d08d8')
  shade.addColorStop(1, '#29120700')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, 128, 128)
  return new CanvasTexture(canvas)
}

function contactShadow() {
  contactMap ??= createContactMap()
  const shadow = new Mesh(new PlaneGeometry(4.7, 7.7), new MeshBasicMaterial({
    map: contactMap, transparent: true, depthWrite: false,
  }))
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.015
  shadow.renderOrder = 1
  return shadow
}

function chassis({ box, pipe }, { armour, black, ember, steel, oxide, number }) {
  box(black, 0, 0.63, 0, 1.48, 0.53, 4.42, 0, 0, 0.1)
  box(armour, 0, 1, 0, 1.57, 0.5, 4.57, 0, 0, 0.13)
  box(black, 0, 0.95, 0, 2.01, 0.72, 1.78, 0, 0, 0.12)
  for (const s of [-1, 1]) {
    // Armoured doors between the wheel wells, with exposed hinges and rock sliders.
    box(armour, s * 1.01, 0.97, 0, 0.15, 0.64, 1.6, 0, -s * 0.14, 0.035)
    box(ember, s * 1.097, 1.21, 0, 0.06, 0.17, 1.61, 0, -s * 0.14)
    box(number, s * 1.103, 0.92, 0.03, 0.03, 0.42, 0.62, 0, -s * 0.14)
    for (const z of [-0.71, 0.71]) {
      box(black, s * 1.102, 0.99, z, 0.055, 0.49, 0.078, 0, -s * 0.14)
      for (const y of [0.84, 1.14]) box(steel, s * 1.14, y, z, 0.04, 0.07, 0.12)
    }
    pipe(steel, [s * 1.17, 0.54, -0.83], [s * 1.17, 0.54, 0.83], 0.055)
    for (const z of [-0.73, 0.73]) pipe(oxide, [s * 0.72, 0.48, z], [s * 1.17, 0.54, z], 0.05)

    for (const z of [-AXLE, AXLE]) {
      pipe(armour, [0, 0.51, z], [s, 0.51, z], 0.115)
      box(black, s * 1.04, 1.194, z, 0.7, 0.12, 1.1, 0, 0, 0.035)
      box(ember, s * 1.035, 1.266, z, 0.68, 0.11, 1.12, 0, -s * 0.08, 0.03)
      for (const end of [-1, 1]) {
        const recess = z < 0 && end < 0 ? 0.165 : 0
        box(armour, s * (1.05 + recess / 2), 1.09, z + end * 0.651, 0.65 - recess, 0.109, 0.45, end * 0.97)
        box(ember, s * (1.05 + recess / 2), 1.147, z + end * 0.686, 0.61 - recess, 0.05, 0.4, end * 0.97)
        box(black, s * 1.05, 1.322, z + end * 0.38, 0.57, 0.025, 0.08, 0, -s * 0.08)
        for (const x of [0.86, 1.27]) {
          pipe(steel, [s * x, 1.30, z + end * 0.38], [s * x, 1.36 - (x - 1) * 0.08, z + end * 0.38], 0.026)
        }
      }
    }
  }
}

function cabin({ add, box, pipe }, { armour, steel, glass, black, ivory, ember, lamp }) {
  // Tuck the upper glass edges under the roof and flare the base to the belt line.
  const cab = new BoxGeometry(1.8, 0.58, 1)
  const corners = cab.attributes.position
  for (let i = 0; i < corners.count; i++) {
    const top = corners.getY(i) > 0
    const front = corners.getZ(i) < 0
    corners.setZ(i, top ? (front ? -0.63 : 0.71) : (front ? -1.19 : 1.41))
  }
  cab.computeVertexNormals()
  add(glass, cab, 0, 1.51, 0)
  box(black, 0, 1.51, 1.045, 1.75, 0.105, 0.93, 0.665)
  box(armour, 0, 1.83, 0.04, 1.87, 0.137, 1.61, 0, 0, 0.065)
  box(ember, 0, 1.84, 0.835, 1.77, 0.094, 0.08)
  // Angled windscreen bars, side grilles and rear slats under a tubular cage.
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.405
    pipe(armour, [x, 1.27, -1.25], [x, 1.81, -0.7], 0.03)
  }
  for (const s of [-1, 1]) {
    pipe(armour, [s * 0.89, 1.79, 0.73], [s * 0.913, 1.27, 1.42], 0.058)
    pipe(steel, [s * 0.86, 1.29, -1.21], [s * 0.86, 1.86, -0.68], 0.046)
    pipe(armour, [s * 0.87, 1.9, -0.76], [s * 0.87, 1.9, 0.82], 0.049)
    pipe(steel, [s * 0.87, 1.9, 0.82], [s * 1.01, 1.35, 1.91], 0.057)
    pipe(armour, [s * 0.76, 1.856, 0.86], [-s * 0.74, 1.38, 1.603], 0.035)
    box(armour, s * 0.914, 1.535, 0.72, 0.115, 0.57, 0.23, -0.32)
    for (let i = 0; i < 3; i++) {
      box(armour, s * 0.935, 1.38 + i * 0.15, -0.025, 0.045, 0.04, 1.5)
    }
    for (const z of [-0.706, 0.21, 0.59]) {
      box(steel, s * 0.944, 1.54, z, 0.035, 0.45, 0.046, 0.18)
    }
    box(black, s * 1.103, 1.49, -0.67, 0.32, 0.17, 0.16, 0, 0, 0.036)
    box(steel, s * 1.125, 1.49, -0.586, 0.19, 0.097, 0.012)
    for (let i = 0; i < 4; i++) box(black, s * 0.65, 1.905, 0.23 + i * 0.123, 0.21, 0.022, 0.071)
  }
  for (const [x, width] of [[-0.265, 0.28], [-0.04, 0.075]]) {
    box(ivory, x, 1.904, 0.048, width, 0.012, 1.49)
    box(ivory, x, 1.397, 1.852, width, 0.013, 0.76)
  }
  box(black, 0, 1.991, -0.604, 1.57, 0.184, 0.176, 0, 0, 0.026)
  for (let i = -3; i <= 3; i++) {
    box(lamp, i * 0.211, 2, -0.7, 0.17, 0.098, 0.026)
    box(armour, i * 0.211, 2, -0.512, 0.16, 0.104, 0.023)
  }
}

function engineBay({ box, pipe }, { armour, black, oxide, steel, ember, lamp }) {
  box(armour, 0, 1.237, -1.71, 1.77, 0.147, 1.23, -0.055, 0, 0.044)
  box(black, 0, 1.324, -1.687, 1.18, 0.08, 0.89)
  // Ribbed blower casing, three intake throats and paired exhaust headers.
  box(steel, 0, 1.466, -1.675, 0.68, 0.265, 0.7, 0, 0, 0.055)
  box(armour, 0, 1.651, -1.75, 0.934, 0.244, 0.56, 0, 0, 0.07)
  for (const x of [-0.278, 0, 0.278]) {
    pipe(steel, [x, 1.656, -1.99], [x, 1.656, -2.12], 0.115)
    pipe(black, [x, 1.656, -2.119], [x, 1.656, -2.127], 0.089)
    box(oxide, x, 1.656, -2.133, 0.173, 0.024, 0.018)
  }
  box(black, 0, 0.965, -2.268, 2.02, 0.584, 0.215, 0, 0, 0.051)
  for (let i = -4; i <= 4; i++) box(armour, i * 0.076, 1, -2.394, 0.031, 0.368, 0.043, 0, 0.14)
  box(armour, 0, 0.61, -2.29, 2.225, 0.281, 0.31, -0.19, 0, 0.059)
  box(steel, 0, 0.455, -2.21, 1.2, 0.16, 0.33, -0.45)
  pipe(black, [-1.1, 0.823, -2.457], [1.1, 0.823, -2.457], 0.052)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = -1.965 + i * 0.18
      pipe(oxide, [s * 0.285, 1.477, z], [s * 0.512, 1.477, z], 0.064)
      pipe(steel, [s * 0.51, 1.477, z], [s * 0.609, 1.287, z], 0.057)
    }
    box(ember, s * 0.749, 1.224, -2.27, 0.57, 0.072, 0.28)
    for (const x of [0.534, 0.762]) {
      pipe(steel, [s * x, 1.03, -2.35], [s * x, 1.03, -2.408], 0.111)
      pipe(lamp, [s * x, 1.03, -2.409], [s * x, 1.03, -2.421], 0.091)
    }
    pipe(armour, [s * 0.39, 0.525, -2.445], [s * 0.39, 1.27, -2.467], 0.047)
    box(ember, s * 0.78, 0.608, -2.45, 0.237, 0.107, 0.058)
  }
}

function rear({ box, pipe }, { armour, black, steel, oxide, ember, plate, tail }, rival) {
  box(armour, 0, 1.3, 1.875, 1.873, 0.181, 0.85, 0, 0, 0.041)
  box(black, 0, 1.017, 2.285, 1.938, 0.434, 0.153, 0, 0, 0.042)
  box(ember, 0, 1.248, 2.29, 1.94, 0.085, 0.18, 0, 0, 0.025)
  box(plate, 0, 1.012, 2.385, 0.544, rival ? 0.36 : 0.194, 0.036)
  if (rival) box(plate, 0.32, 1.904, -0.14, 0.58, 0.012, 0.61)
  for (const s of [-1, 1]) {
    // Slanted tail segments recessed between armoured brows.
    for (let i = 0; i < 3; i++) {
      const x = s * (0.373 + i * 0.152)
      box(tail, x, 1.016, 2.373, 0.097, 0.212, 0.034, 0, -s * 0.34)
    }
    box(steel, s * 0.55, 0.862, 2.37, 0.5, 0.019, 0.06)
    box(armour, s * 0.555, 1.165, 2.37, 0.52, 0.05, 0.093)
    box(steel, s * 1.048, 1.098, 2.392, 0.49, 0.02, 0.092, 0.97)
    for (const x of [0.86, 1.245]) pipe(steel, [s * x, 0.979, 2.43], [s * x, 0.979, 2.468], 0.029)
    // Twin steel exhaust tips with black bores and oxidised collars.
    for (const x of [0.526, 0.761]) {
      pipe(oxide, [s * x, 0.433, 1.74], [s * x, 0.436, 2.366], 0.114)
      pipe(steel, [s * x, 0.436, 2.323], [s * x, 0.436, 2.535], 0.102)
      pipe(black, [s * x, 0.436, 2.533], [s * x, 0.436, 2.54], 0.081)
    }
  }
}

function breakaway({ breakAt, box, pipe }, { armour, black, steel, ember }) {
  breakAt(30)
  box(armour, 0, 0.67, 2.305, 2.28, 0.245, 0.27, 0, 0, 0.05)
  box(black, 0, 0.667, 2.444, 0.76, 0.16, 0.033)
  for (let i = -3; i <= 3; i++) box(steel, i * 0.1, 0.666, 2.469, 0.027, 0.135, 0.024, 0, 0.36)
  for (const s of [-1, 1]) {
    box(black, s * 0.992, 0.685, 2.344, 0.126, 0.357, 0.275)
    for (let i = 0; i < 3; i++) box(steel, s * (0.48 + i * 0.252), 0.708, 2.446, 0.046, 0.046, 0.021)
    for (const x of [0.182, 0.306]) {
      pipe(ember, [s * x, 0.586, 2.399], [s * x, 0.393, 2.454], 0.032)
    }
    pipe(ember, [s * 0.182, 0.393, 2.454], [s * 0.306, 0.393, 2.454], 0.032)
  }
  breakAt(60)
  pipe(black, [0.81, 1.31, 1.91], [0.93, 2.7, 2.21], 0.012)
  pipe(ember, [0.92, 2.58, 2.185], [0.93, 2.71, 2.21], 0.017)
  for (let i = 0; i < 5; i++) {
    box(armour, 0, 1.77 - i * 0.092, 0.875 + i * 0.127, 1.68, 0.048, 0.196, 0.19)
  }
}

function bakeBody(finish, rival) {
  const parts = assembly()
  chassis(parts, finish)
  cabin(parts, finish)
  engineBay(parts, finish)
  rear(parts, finish, rival)
  for (const x of [-0.761, -0.526, 0.526, 0.761]) {
    const flame = new CylinderGeometry(0.008, 0.078, 0.86, 8).rotateX(Math.PI / 2)
    parts.add(finish.jets, flame, x, 0.436, 2.96)
  }
  breakaway(parts, finish)
  return parts.bake(finish)
}

let rivalBody, wheel

export function createVehicle({ number, paint } = {}) {
  const rival = number !== undefined
  const body = new Group()
  const { lamp, tail, setBrakeLights, toggleHeadlights, setWrecked } = createLights(body, !rival)
  const jets = new MeshBasicMaterial({ color: 0x78eaff, transparent: true, opacity: 0.8, depthWrite: false })
  jets.visible = false
  const finish = { ...createFinishes(number, paint), lamp, tail, jets }
  const batches = rival ? (rivalBody ??= bakeBody(finish, true)) : bakeBody(finish, false)
  const panels = batches.map(({ name, geometry }) => {
    const mesh = new Mesh(geometry, finish[name])
    // One silhouette per cascade. Thin paint, decals and lamps sit on solid panels.
    mesh.castShadow = ['armour', 'black', 'steel', 'oxide'].includes(name)
    mesh.receiveShadow = true
    body.add(mesh)
    return mesh
  })

  let health = 100
  let deform
  function setDamage(value) {
    if (health === value) return
    if (!value || !health) setWrecked(value === 0)
    health = value
    // Undamaged rivals share one rigid body. Dent only the affected car.
    deform ??= panels.map((mesh, i) => {
      if (rival) mesh.geometry = mesh.geometry.clone()
      return createArmour(mesh, batches[i].limits)
    })
    for (const update of deform) update(health)
  }

  const model = new Group()
  body.position.y = 0.085
  const shadow = contactShadow()
  model.add(body, shadow)
  wheel ??= createWheel()
  const wheels = []
  for (const x of [-HALF_TRACK, HALF_TRACK]) {
    for (const z of [-AXLE, AXLE]) {
      const tire = wheel.clone()
      tire.scale.x = Math.sign(x)
      tire.position.set(x, RADIUS, z)
      tire.rotation.order = 'YXZ'
      model.add(tire)
      wheels.push(tire)
    }
  }

  function roll(distance, steer, handbrake = false) {
    for (const tire of wheels) {
      if (handbrake && tire.position.z > 0) continue
      tire.rotation.x -= distance / RADIUS
      if (tire.position.z < 0) tire.rotation.y = -steer * 0.32
    }
  }

  function setBoost(active) {
    jets.visible = active
    if (active) jets.opacity = 0.62 + Math.random() * 0.35
  }

  return { model, shadow, roll, setDamage, setBoost, setPaint: finish.setPaint,
    setBrakeLights, toggleHeadlights, ...createSuspension(body) }
}
