import RAPIER from '@dimforge/rapier3d-compat'
import { hills, heightAt } from '../environment/elevation.js'

export const STEP = 1 / 60
export const LIMIT = 450

export async function createPhysics({ x = 0, z = 0 } = {}) {
  await RAPIER.init()
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = STEP
  const { cuboid, cylinder } = RAPIER.ColliderDesc
  const terrain = new Set()
  function ground(shape) {
    terrain.add(world.createCollider(shape.setFriction(0)).handle)
  }
  ground(cuboid(LIMIT + 2, 1, LIMIT + 2).setTranslation(0, -1, 0))
  for (const { x, z, radius } of hills) {
    const size = 2 * radius
    const heights = new Float32Array((size + 1) ** 2)
    let i = 0
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dz = -radius; dz <= radius; dz++) {
        heights[i++] = heightAt(x + dx, z + dz)
      }
    }
    const field = RAPIER.ColliderDesc.heightfield(size, size, heights,
      { x: size, y: 1, z: size }, RAPIER.HeightFieldFlags.FIX_INTERNAL_EDGES)
    ground(field.setTranslation(x, 0, z))
  }
  for (const sign of [-1, 1]) {
    const edge = sign * (LIMIT + 1)
    world.createCollider(cuboid(1, 3, LIMIT).setTranslation(edge, 2, 0))
    world.createCollider(cuboid(LIMIT, 3, 1).setTranslation(0, 2, edge))
  }

  function addCar(spawn) {
    const car = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .enabledRotations(false, true, false)
      .setCcdEnabled(true))
    // A rounded contact under the centre lets the upright chassis clear inclines.
    world.createCollider(RAPIER.ColliderDesc.ball(0.55).setTranslation(0, 0.55, 0).setFriction(0), car)
    world.createCollider(cuboid(1.12, 0.5, 2.35).setTranslation(0, 1.1, 0).setFriction(0), car)

    function resetCar({ x, z } = spawn, yaw = 0) {
      car.setTranslation({ x, y: heightAt(x, z), z }, true)
      car.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true)
      car.setLinvel({ x: 0, y: 0, z: 0 }, true)
      car.setAngvel({ x: 0, y: 0, z: 0 }, true)
    }
    function grounded() {
      const { x, y, z } = car.translation()
      return y - heightAt(x, z) < 0.055
    }
    resetCar()
    return { car, resetCar, grounded }
  }
  const player = addCar({ x, z })
  const { car } = player

  function obstacle(x, z, radius, height = 1.5) {
    world.createCollider(cylinder((height + 1.5) / 2, radius)
      .setTranslation(x, heightAt(x, z) + (height - 1.5) / 2, z))
  }

  function wall(x, z, yaw, width, depth, height) {
    world.createCollider(cuboid(width / 2, height / 2, depth / 2)
      .setTranslation(x, heightAt(x, z) + height / 2, z)
      .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }))
  }

  function stepPhysics(threshold) {
    // Sample after steering and braking so only the solver contributes to the impact.
    const before = car.linvel()
    world.step()
    const after = car.linvel()
    const impact = Math.hypot(before.x - after.x, before.z - after.z)
    if (impact <= threshold) return 0
    let hit = false
    for (let i = 0; i < car.numColliders() && !hit; i++) {
      world.contactPairsWith(car.collider(i), other => {
        if (!terrain.has(other.handle)) hit = true
      })
    }
    return hit ? impact : 0
  }

  return { world, ...player, addCar, obstacle, wall, stepPhysics }
}
