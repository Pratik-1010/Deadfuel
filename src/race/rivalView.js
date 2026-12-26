import { Quaternion, Vector3 } from 'three'
import { STEP } from '../physics/world.js'
import { createVehicle } from '../vehicle/model.js'
import { alignToTerrain } from '../vehicle/terrain.js'

export function createRivalView(scene, rival) {
  const { model, shadow, suspend, roll, resetSuspension } = createVehicle(rival)
  model.rotation.order = 'YXZ'
  scene.add(model)
  const { car } = rival
  const position = new Vector3()
  const rotation = new Quaternion()
  const current = new Quaternion()

  function capture() {
    position.copy(car.translation())
    rotation.copy(car.rotation())
  }
  function reset() {
    capture()
    resetSuspension()
    roll(0, 0)
  }
  reset()
  return {
    reset,
    step() {
      capture()
      suspend(rival.speed, car.angvel().y, STEP, rival.roughness)
      roll(rival.speed * STEP, rival.steer)
    },
    render(blend, started) {
      model.visible = started
      if (!started) return
      model.position.copy(position).lerp(car.translation(), blend)
      model.quaternion.slerpQuaternions(rotation, current.copy(car.rotation()), blend)
      alignToTerrain(model, shadow, car.linvel())
    },
  }
}
