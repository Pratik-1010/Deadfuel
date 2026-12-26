import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial, Vector3 } from 'three'
import { heightAt } from '../environment/elevation.js'
import { AXLE, HALF_TRACK } from './model.js'

// At 60 physics steps per second the ring holds at least ten seconds of driving.
const CAPACITY = 600
const LIFETIME = 10

export function createTracks() {
  const geometry = new BufferGeometry()
  const points = new BufferAttribute(new Float32Array(CAPACITY * 8 * 3), 3)
  const marks = new BufferAttribute(new Float32Array(CAPACITY * 8 * 3), 3)
  geometry.setAttribute('position', points)
  geometry.setAttribute('mark', marks)
  const indices = []
  for (let i = 0; i < points.count; i += 4) {
    indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
  }
  geometry.setIndex(indices)
  geometry.setDrawRange(0, 0)

  const time = { value: 0 }
  const material = new ShaderMaterial({
    uniforms: { time, lifetime: { value: LIFETIME } },
    transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
    vertexShader: `
      attribute vec3 mark;
      varying vec3 imprint;
      void main() {
        imprint = mark;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float time, lifetime;
      varying vec3 imprint;
      void main() {
        float x = abs(imprint.x);
        float phase = imprint.y * 5.5 - x * .34;
        float tread = 1. - smoothstep(.16, .33 + fwidth(phase), abs(fract(phase) - .5));
        float fade = 1. - smoothstep(1., lifetime, time - imprint.z);
        float edge = 1. - smoothstep(.72, 1., x);
        gl_FragColor = vec4(.105, .038, .012, fade * edge * (.19 + .25 * tread));
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new Mesh(geometry, material)
  mesh.renderOrder = 0.5
  mesh.frustumCulled = false // The ring stores world positions that move outside its initial bounds.

  const previous = new Vector3()
  const edge = new Vector3()
  const lastEdges = Array.from({ length: 4 }, () => new Vector3())
  let anchored = false
  let next = 0
  let length = 0
  let lastTime = 0

  function clear() {
    anchored = false
    next = length = 0
    geometry.setDrawRange(0, 0)
  }

  function step(position, rotation, dt, grounded = true) {
    time.value += dt
    if (time.value - lastTime >= LIFETIME) clear()
    if (!grounded) {
      anchored = false
      return
    }
    const travel = anchored ? Math.hypot(position.x - previous.x, position.z - previous.z) : 0
    if (anchored && travel < 0.12) return

    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? -1 : 1
      const across = i % 2 ? 1 : -1
      edge.set(side * HALF_TRACK + across * 0.245, 0, AXLE).applyQuaternion(rotation).add(position)
      edge.y = heightAt(edge.x, edge.z, position.y) + 0.022
      if (anchored) {
        const j = next * 8 + (i < 2 ? i : i + 2)
        const old = lastEdges[i]
        points.setXYZ(j, old.x, old.y, old.z)
        points.setXYZ(j + 2, edge.x, edge.y, edge.z)
        marks.setXYZ(j, across, length, time.value)
        marks.setXYZ(j + 2, across, length + travel, time.value)
      }
      lastEdges[i].copy(edge)
    }
    previous.copy(position)
    lastTime = time.value
    if (anchored) {
      length += travel
      next = (next + 1) % CAPACITY
      points.needsUpdate = marks.needsUpdate = true
      geometry.setDrawRange(0, Math.min(geometry.index.count, geometry.drawRange.count + 12))
    }
    anchored = true
  }

  return { mesh, step, clear }
}
