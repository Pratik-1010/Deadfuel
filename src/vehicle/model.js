import {
  BoxGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createSuspension } from './suspension.js'

const rubber = new MeshStandardMaterial({ color: 0x242325, roughness: 1 })
const black = new MeshStandardMaterial({ color: 0x121416 })
const glass = new MeshStandardMaterial({ color: 0x25333a, metalness: 0.4, roughness: 0.23 })
const iron = new MeshStandardMaterial({ color: 0x484642, metalness: 0.32 })
const steel = new MeshStandardMaterial({ color: 0x938879, metalness: 0.48 })
const paint = new MeshStandardMaterial({ color: 0xcd5920, metalness: 0.18 })
const gold = new MeshStandardMaterial({ color: 0xffb338 })
const lamp = new MeshStandardMaterial({ color: 0xffe2b3, emissive: 0xffc98b })

// Bake rigid parts of the same finish into one draw call.
function assembly() {
  const parts = new Map()
  function add(material, geometry, x, y, z) {
    if (!parts.has(material)) parts.set(material, [])
    geometry.translate(x, y, z)
    parts.get(material).push(geometry.index ? geometry.toNonIndexed() : geometry)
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

  function build() {
    const group = new Group()
    for (const [material, geometries] of parts) {
      const mesh = new Mesh(mergeGeometries(geometries), material)
      mesh.castShadow = mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }

  return { box, pipe, build }
}

const RADIUS = 0.56
export const AXLE = 1.64
export const HALF_TRACK = 1.06

function contactShadow() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const shade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  shade.addColorStop(0, '#1d0c07ee')
  shade.addColorStop(0.55, '#210e09b8')
  shade.addColorStop(1, '#29120700')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, 128, 128)
  const shadow = new Mesh(new PlaneGeometry(4.7, 7.7), new MeshBasicMaterial({
    map: new CanvasTexture(canvas), transparent: true, depthWrite: false,
  }))
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.015
  shadow.renderOrder = 1
  return shadow
}

function createWheel() {
  const { box, pipe, build } = assembly()
  pipe(rubber, [-0.24, 0, 0], [0.24, 0, 0], 0.53)
  pipe(black, [-0.25, 0, 0], [0.25, 0, 0], 0.35)
  pipe(iron, [-0.26, 0, 0], [0.26, 0, 0], 0.29)
  pipe(steel, [-0.3, 0, 0], [0.3, 0, 0], 0.12)
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16
    for (const s of [-1, 1]) {
      const t = a + s * 0.026
      box(rubber, s * 0.137, Math.cos(t) * 0.52, Math.sin(t) * 0.52, 0.256, 0.08, 0.082, t)
    }
    if (i % 4 === 0) {
      const y = Math.cos(a) * 0.21
      const z = Math.sin(a) * 0.21
      pipe(black, [-0.266, y, z], [0.266, y, z], 0.048)
    }
  }
  return build()
}

export function createVehicle() {
  const { box, pipe, build } = assembly()
  const tail = new MeshStandardMaterial({ color: 0xad190b, emissive: 0xff250e })

  function setBrakeLights(pressed) {
    tail.emissiveIntensity = pressed ? 4 : 0.35
  }

  // Chassis, belt line, sloping cab and rear deck.
  box(black, 0, 0.61, 0, 1.59, 0.38, 4.51, 0, 0, 0.1)
  box(iron, 0, 0.95, 0, 1.96, 0.61, 4.68, 0, 0, 0.15)
  box(paint, 0, 1.21, 0, 2.04, 0.21, 4.45, 0, 0, 0.07)
  box(iron, 0, 1.32, -1.55, 1.72, 0.12, 1.32, 0.036, 0, 0.05)
  box(glass, 0, 1.52, 0.05, 1.8, 0.56, 1.76, 0, 0, 0.1)
  box(glass, 0, 1.51, -0.85, 1.77, 0.1, 0.86, -0.71)
  box(iron, 0, 1.83, 0.05, 1.91, 0.15, 1.75, 0, 0, 0.06)
  box(black, 0, 1.51, 1.08, 1.79, 0.12, 1.01, 0.62)
  box(iron, 0, 1.33, 1.83, 1.95, 0.14, 0.85, 0, 0, 0.04)
  for (let i = 0; i < 5; i++) {
    box(iron, 0, 1.79 - i * 0.094, 0.89 + i * 0.14, 1.65, 0.05, 0.21, 0.28)
  }
  for (const x of [-0.42, -0.19]) {
    const width = x === -0.42 ? 0.29 : 0.08
    box(gold, x, 1.91, 0.05, width, 0.015, 1.63)
    box(gold, x, 1.405, 1.81, width, 0.016, 0.82)
    box(gold, x, 1.387, -1.55, width, 0.016, 1.19, 0.036)
  }

  box(black, 0, 1, 2.315, 1.93, 0.315, 0.12, 0, 0, 0.03)
  box(iron, 0, 0.68, 2.335, 2.22, 0.22, 0.28, 0, 0, 0.045)
  box(black, 0, 0.7, -2.35, 2.19, 0.23, 0.24)
  for (let i = 0; i < 4; i++) box(iron, 0, 0.91 + i * 0.056, 2.38, 0.57, 0.022, 0.023)

  for (const s of [-1, 1]) {
    for (const z of [-AXLE, AXLE]) {
      pipe(iron, [0, 0.56, z], [s, 0.56, z], 0.1)
      box(iron, s * 1.07, 1.22, z, 0.61, 0.135, 1.15, 0, 0, 0.045)
      for (const side of [-1, 1]) {
        box(iron, s * 1.07, 1.05, z + side * 0.69, 0.59, 0.12, 0.48, side * 0.94)
      }
    }

    box(iron, s * 1.01, 0.96, 0, 0.16, 0.52, 1.35, 0, 0, 0.05)
    pipe(steel, [s * 1.13, 0.65, -0.86], [s * 1.13, 0.65, 0.86], 0.065)
    box(iron, s * 0.909, 1.56, 0.34, 0.07, 0.55, 0.14)
    pipe(iron, [s * 0.9, 1.32, -1.19], [s * 0.9, 1.83, -0.64], 0.055)
    pipe(steel, [s * 0.84, 1.91, 0.74], [s * 1, 1.36, 1.71], 0.05)
    pipe(iron, [s * 0.84, 1.91, 0.74], [s * 0.84, 1.91, -0.8], 0.045)
    box(black, s * 1.09, 1.48, -0.66, 0.31, 0.17, 0.16, 0, 0, 0.04)
    box(steel, s * 1.11, 1.48, -0.575, 0.21, 0.1, 0.01)
    box(lamp, s * 0.69, 1.02, -2.335, 0.37, 0.13, 0.04)
    for (let i = 0; i < 3; i++) {
      const lightX = s * (0.377 + i * 0.155)
      box(tail, lightX, 1.015, 2.387, 0.134, 0.127, 0.026)
      box(black, lightX, 1.015, 2.404, 0.14, 0.015, 0.008)
      box(steel, s * (0.46 + i * 0.24), 0.69, 2.48, 0.045, 0.045, 0.021)
    }
    box(black, s * 0.93, 0.68, 2.37, 0.15, 0.3, 0.28)
    box(steel, s * 0.93, 0.7, 2.515, 0.064, 0.06, 0.02)
    box(steel, s * 1.065, 1.063, 2.414, 0.45, 0.026, 0.084, 0.94)
    for (const x of [0.91, 1.22]) {
      pipe(steel, [s * x, 0.97, 2.42], [s * x, 0.97, 2.455], 0.025)
    }
    pipe(steel, [s * 0.67, 0.48, 2], [s * 0.67, 0.48, 2.5], 0.116)
    pipe(black, [s * 0.67, 0.48, 2.5], [s * 0.67, 0.48, 2.51], 0.086)
    box(paint, s * 0.37, 0.55, 2.42, 0.066, 0.19, 0.09)
  }

  // Low roof light bar and whip antenna.
  box(black, 0, 1.994, -0.66, 1.58, 0.18, 0.19)
  for (let i = -3; i <= 3; i++) box(lamp, i * 0.21, 2, -0.765, 0.17, 0.1, 0.04)
  pipe(black, [0.83, 1.37, 1.94], [0.9, 2.62, 2.18], 0.013)
  const model = new Group()
  const body = build()
  body.position.y = 0.085
  model.add(body, contactShadow())
  const wheel = createWheel()
  const wheels = []
  for (const x of [-HALF_TRACK, HALF_TRACK]) {
    for (const z of [-AXLE, AXLE]) {
      const tire = wheel.clone()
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

  return { model, roll, setBrakeLights, ...createSuspension(body) }
}
