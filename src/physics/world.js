import RAPIER from '@dimforge/rapier3d-compat'

export const STEP = 1 / 60
export const LIMIT = 450

export async function createPhysics() {
  await RAPIER.init()
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = STEP
  const { cuboid, cylinder } = RAPIER.ColliderDesc
  world.createCollider(cuboid(LIMIT + 2, 1, LIMIT + 2).setTranslation(0, -1, 0).setFriction(0))
  for (const sign of [-1, 1]) {
    const edge = sign * (LIMIT + 1)
    world.createCollider(cuboid(1, 3, LIMIT).setTranslation(edge, 2, 0))
    world.createCollider(cuboid(LIMIT, 3, 1).setTranslation(0, 2, edge))
  }

  // Place the origin at the tire contact plane for the visual model.
  const car = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(0, 0.25, 0)
    .enabledRotations(false, true, false)
    .setCcdEnabled(true))
  world.createCollider(cuboid(1.12, 0.8, 2.35).setTranslation(0, 0.8, 0).setFriction(0), car)
  const spawn = car.translation()
  const heading = car.rotation()

  function resetCar() {
    car.setTranslation(spawn, true)
    car.setRotation(heading, true)
    car.setLinvel({ x: 0, y: 0, z: 0 }, true)
    car.setAngvel({ x: 0, y: 0, z: 0 }, true)
  }

  function obstacle(x, z, radius) {
    world.createCollider(cylinder(1, radius).setTranslation(x, 0, z))
  }

  return { world, car, obstacle, resetCar }
}
