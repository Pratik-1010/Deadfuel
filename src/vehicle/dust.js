import {
  InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry,
  ShaderMaterial, Vector3,
} from 'three'
import { heightAt } from '../environment/elevation.js'
import { AXLE, HALF_TRACK } from './model.js'

export function createPuffs(capacity, tint, lifetime) {
  // One camera-facing quad per puff, all submitted in one draw call.
  const quad = new PlaneGeometry(1, 1)
  const geometry = new InstancedBufferGeometry()
  geometry.setIndex(quad.index)
  geometry.setAttribute('position', quad.attributes.position)
  const puff = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
  const fade = new InstancedBufferAttribute(new Float32Array(capacity * 2), 2)
  geometry.setAttribute('puff', puff)
  geometry.setAttribute('fade', fade)
  geometry.instanceCount = 0
  const material = new ShaderMaterial({
    uniforms: { tint: { value: tint } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 puff;
      attribute vec2 fade;
      varying vec2 local;
      varying float alpha;
      varying float height;
      void main() {
        local = position.xy * 2.;
        alpha = fade.x;
        vec4 center = modelViewMatrix * vec4(puff.xyz, 1.);
        center.xy += position.xy * puff.w;
        height = puff.y - fade.y + dot(position.xy, viewMatrix[1].xy) * puff.w;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying vec2 local;
      varying float alpha;
      varying float height;
      void main() {
        vec2 eddy = .07 * sin(local.yx * 8. + local * 3.);
        float softness = 1. - smoothstep(.05, 1., length(local + eddy));
        softness *= smoothstep(0., .22, height);
        gl_FragColor = vec4(tint, alpha * softness);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false // The quad's bounds do not include the world-space offsets.
  mesh.renderOrder = 2

  const pool = Array.from({ length: capacity }, () => ({
    position: new Vector3(), velocity: new Vector3(), life: 0,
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
      fade.setXY(count, p.alpha * p.life ** 2, p.ground)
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

export function createDust() {
  const puffs = createPuffs(128, new Vector3(0.91, 0.49, 0.22), 1)
  let distance = 0

  function emit(position, rotation, side, strength) {
    const p = puffs.spawn()
    p.position.set(side * HALF_TRACK, 0, AXLE).applyQuaternion(rotation).add(position)
    p.ground = heightAt(p.position.x, p.position.z)
    p.position.y = p.ground + 0.19
    p.velocity.set(side * (0.8 + Math.random() * 2), 1 + Math.random() * 1.5, 0)
      .applyQuaternion(rotation)
    p.size = (1.2 + strength * 1.7) * (0.8 + 0.4 * Math.random())
    p.alpha = 0.17 + 0.32 * strength
  }

  function step(position, rotation, speed, dt, grounded = true) {
    const pace = Math.abs(speed)
    if (!grounded) distance = 0
    else if (pace > 1) distance += pace * dt
    if (distance >= 0.5) {
      distance %= 0.5
      const strength = Math.min(1, pace / 30)
      emit(position, rotation, -1, strength)
      emit(position, rotation, 1, strength)
    }
    puffs.update(dt)
  }

  function clear() {
    puffs.clear()
    distance = 0
  }

  return { mesh: puffs.mesh, step, clear }
}
