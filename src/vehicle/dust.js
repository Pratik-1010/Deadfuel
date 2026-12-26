import {
  InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry,
  ShaderMaterial, Vector3,
} from 'three'
import { heightAt } from '../environment/elevation.js'
import { surfaceAt } from '../environment/surfaces.js'
import { turbulence } from '../environment/turbulence.js'
import { AXLE, HALF_TRACK } from './model.js'

const dustAt = p => surfaceAt(p.x, p.z, p.y).dust

export function createPuffs(capacity, tint, lifetime) {
  // One camera-facing quad per puff, all submitted in one draw call.
  const quad = new PlaneGeometry(1, 1)
  const geometry = new InstancedBufferGeometry()
  geometry.setIndex(quad.index)
  geometry.setAttribute('position', quad.attributes.position)
  const puff = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
  const fade = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3)
  geometry.setAttribute('puff', puff)
  geometry.setAttribute('fade', fade)
  geometry.instanceCount = 0
  const material = new ShaderMaterial({
    uniforms: { tint: { value: tint }, wind: { value: turbulence() } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 puff;
      attribute vec3 fade;
      varying vec2 local;
      varying vec2 uvWind;
      varying float light;
      varying float alpha;
      varying float height;
      void main() {
        local = position.xy * 2.;
        uvWind = position.xy * .32 + puff.xz * .083 + puff.w * .026;
        light = fade.z;
        alpha = fade.x;
        vec4 center = modelViewMatrix * vec4(puff.xyz, 1.);
        center.xy += position.xy * puff.w;
        height = puff.y - fade.y + dot(position.xy, viewMatrix[1].xy) * puff.w;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform sampler2D wind;
      varying vec2 local;
      varying vec2 uvWind;
      varying float light;
      varying float alpha;
      varying float height;
      void main() {
        vec2 eddy = .07 * sin(local.yx * 8. + local * 3.);
        float softness = 1. - smoothstep(.05, 1., length(local + eddy));
        softness *= smoothstep(0., .22, height);
        float density = .32 + 1.25 * texture2D(wind, uvWind).r;
        gl_FragColor = vec4(tint * light, alpha * softness * density);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false // The quad's bounds do not include the world-space offsets.
  mesh.renderOrder = 2

  const pool = Array.from({ length: capacity }, () => ({
    position: new Vector3(), velocity: new Vector3(), life: 0, light: 1,
  }))
  let next = 0
  function spawn() {
    const p = pool[next]
    next = (next + 1) % capacity
    p.life = 1
    return p
  }

  function update(dt) {
    let count = 0
    for (const p of pool) {
      if (p.life <= 0) continue
      p.life = Math.max(0, p.life - dt / lifetime)
      const { x, y, z } = p.position.addScaledVector(p.velocity, dt)
      puff.setXYZW(count, x, y, z, 0.48 + p.size * Math.sqrt(1 - p.life))
      fade.setXYZ(count, p.alpha * p.life ** 2, p.ground, p.light)
      count++
    }
    geometry.instanceCount = count
    if (count) puff.needsUpdate = fade.needsUpdate = true
  }

  function clear() {
    for (const p of pool) p.life = 0
    geometry.instanceCount = 0
  }

  return { mesh, spawn, update, clear }
}

export function createDust(rivals = []) {
  // One fixed pool for every car, with independent distances per trail.
  const puffs = createPuffs(128 + 80 * rivals.length, new Vector3(0.97, 0.48, 0.19), 1)
  const distance = new Float32Array(rivals.length + 1)

  function emit(position, rotation, side, strength, density) {
    const p = puffs.spawn()
    p.position.set(side * HALF_TRACK, 0, AXLE).applyQuaternion(rotation).add(position)
    p.ground = heightAt(p.position.x, p.position.z, position.y)
    p.position.y = p.ground + 0.19
    p.velocity.set(side * (0.8 + Math.random() * 2), 1 + Math.random() * 1.5, 0)
      .applyQuaternion(rotation)
    p.velocity.x += 0.91
    p.light = 0.38 + 0.53 * density
    p.size = (1.2 + strength * 2.4) * (0.8 + 0.4 * Math.random())
    p.alpha = (0.19 + 0.36 * strength) * density
  }

  function trail(i, position, rotation, speed, dt, grounded, density) {
    const pace = Math.abs(speed)
    if (!grounded || density === 0) distance[i] = 0
    else if (pace > 1) distance[i] += pace * dt
    const spacing = i ? 0.87 : 0.5
    if (distance[i] >= spacing) {
      distance[i] %= spacing
      const strength = Math.min(1, pace / 30)
      emit(position, rotation, -1, strength, density)
      emit(position, rotation, 1, strength, density)
    }
  }

  function step(position, rotation, speed, dt, grounded = true) {
    trail(0, position, rotation, speed, dt, grounded, dustAt(position))
    for (let i = 0; i < rivals.length; i++) {
      const rival = rivals[i]
      const p = rival.car.translation()
      if ((p.x - position.x) ** 2 + (p.z - position.z) ** 2 > 160 ** 2) {
        distance[i + 1] = 0
        continue
      }
      trail(i + 1, p, rival.car.rotation(), rival.speed, dt, rival.grounded(), dustAt(p))
    }
    puffs.update(dt)
  }

  function clear() {
    puffs.clear()
    distance.fill(0)
  }

  return { mesh: puffs.mesh, step, clear }
}
