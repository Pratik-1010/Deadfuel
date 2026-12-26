import RAPIER from '@dimforge/rapier3d-compat'
import { Euler, Quaternion } from 'three'
import { CELLS, EXTENT, heights, heightAt } from '../environment/elevation.js'
import { bridge, overRiver, wreckage } from '../environment/crossing.js'

export const STEP = 1 / 60
export const LIMIT = 450

export async function createPhysics({ x = 0, z = 0 } = {}) {
  await RAPIER.init()
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = STEP
  const { cuboid, cylinder } = RAPIER.ColliderDesc
  const terrain = new Set()
  const supports = []
  const FIELD = 1, DECK = 2
  function ground(group, shape) {
    terrain.add(world.createCollider(shape.setFriction(0).setCollisionGroups(group << 16 | 0xffff)).handle)
  }
  ground(FIELD, RAPIER.ColliderDesc.heightfield(CELLS, CELLS, heights,
    { x: EXTENT * 2, y: 1, z: EXTENT * 2 }, RAPIER.HeightFieldFlags.FIX_INTERNAL_EDGES))
  const { yaw, rail, halfWidth, halfLength } = bridge
  ground(DECK, cuboid(halfWidth, 0.4, halfLength).setTranslation(bridge.x, -0.4, bridge.z)
    .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }))
  for (const { x, y, z, width, height, depth, pitch, roll } of wreckage) {
    world.createCollider(cuboid(width / 2, height / 2, depth / 2)
      .setTranslation(bridge.x + x * Math.cos(yaw) + z * Math.sin(yaw), y,
        bridge.z - x * Math.sin(yaw) + z * Math.cos(yaw))
      .setRotation(new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ')))
      .setFriction(0))
  }
  for (const sign of [-1, 1]) {
    wall(bridge.x + sign * rail * Math.cos(yaw), bridge.z - sign * rail * Math.sin(yaw),
      yaw, 0.64, halfLength * 2 + 2, 1.65)
    for (const z of [-14, 14]) {
      wall(bridge.x + sign * 6 * Math.cos(yaw) + z * Math.sin(yaw),
        bridge.z - sign * 6 * Math.sin(yaw) + z * Math.cos(yaw), yaw, 2.6, 3, 16, -17)
    }
    const edge = sign * (LIMIT + 1)
    world.createCollider(cuboid(1, 40, LIMIT).setTranslation(edge, 0, 0))
    world.createCollider(cuboid(LIMIT, 40, 1).setTranslation(0, 0, edge))
  }

  function addCar(spawn) {
    const car = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .enabledRotations(false, true, false)
      .setSoftCcdPrediction(0.18)
      .setCcdEnabled(true))
    // A rounded contact under the centre lets the upright chassis clear inclines.
    const contact = world.createCollider(RAPIER.ColliderDesc.ball(0.55).setTranslation(0, 0.55, 0).setFriction(0), car)
    const body = world.createCollider(cuboid(1.12, 0.5, 2.35).setTranslation(0, 1.1, 0).setFriction(0), car)

    // Handoff inside the flat overlap, so predictive contacts cannot hit a buried edge.
    // Default-group obstacles, rails and other cars collide on either surface.
    let support
    function selectGround() {
      const { x, y, z } = car.translation()
      // From the wash the deck is a ceiling. Keep both surfaces solid until
      // the chassis climbs out around the outside of the span.
      const next = y <= -1 ? FIELD | DECK : overRiver(x, z, 1.4) ? DECK : FIELD
      if (next === support) return
      support = next
      contact.setCollisionGroups(0xffff0000 + next)
      body.setCollisionGroups(0xffff0000 + next)
    }
    supports.push(selectGround)

    function resetCar({ x, z } = spawn, yaw = 0) {
      car.setTranslation({ x, y: heightAt(x, z), z }, true)
      selectGround()
      car.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true)
      car.setLinvel({ x: 0, y: 0, z: 0 }, true)
      car.setAngvel({ x: 0, y: 0, z: 0 }, true)
    }
    function grounded() {
      const { x, y, z } = car.translation()
      return y - heightAt(x, z, y) < 0.055
    }
    resetCar()
    return { car, resetCar, grounded }
  }
  const player = addCar({ x, z })
  const { car } = player

  function obstacle(x, z, radius, height = 1.5) {
    // The low side of a wide outcrop can lie well below its centre.
    const depth = Math.max(1.5, radius)
    world.createCollider(cylinder((height + depth) / 2, radius)
      .setTranslation(x, heightAt(x, z) + (height - depth) / 2, z))
  }

  function wall(x, z, yaw, width, depth, height, base = heightAt(x, z)) {
    world.createCollider(cuboid(width / 2, height / 2, depth / 2)
      .setTranslation(x, base + height / 2, z)
      .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }))
  }

  function stepPhysics(threshold) {
    for (const selectGround of supports) selectGround()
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
