import { Vector3 } from 'three'
import { createPuffs } from './dust.js'

export function createSmoke() {
  const puffs = createPuffs(32, new Vector3(0.056, 0.046, 0.04), 1.8)
  let delay = 0

  function step(position, rotation, health, dt) {
    if (health >= 40) {
      if (puffs.mesh.geometry.instanceCount === 0) return
      delay = 0
    } else if ((delay -= dt) <= 0) {
      const strength = health === 0 ? 1 : (40 - health) / 60
      delay += 1 / (5 + 12 * strength)
      const p = puffs.spawn()
      p.position.set(Math.random() * 0.6 - 0.3, 1.8, -1.68).applyQuaternion(rotation).add(position)
      p.ground = position.y
      p.velocity.set(Math.random() - 0.25, 2.2 + Math.random(), Math.random() - 0.5)
      p.size = 1.4 + strength + Math.random() * 0.6
      p.alpha = 0.28 + 0.46 * strength
    }
    puffs.update(dt)
  }

  function clear() {
    puffs.clear()
    delay = 0
  }

  return { mesh: puffs.mesh, step, clear }
}
