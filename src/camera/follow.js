import { MathUtils, PerspectiveCamera, Vector3 } from 'three'

export function followCamera() {
  const camera = new PerspectiveCamera(52, 1, 0.12, 1300)
  const target = new Vector3()
  const offset = new Vector3()
  const baseDistance = 8
  let distance = baseDistance
  let angle = -0.34
  let parked = true

  function update(vehicle, kmh, dt) {
    if (kmh > 0) parked = false
    const heading = vehicle.rotation.y + (parked ? -0.34 : 0)
    const diff = heading - angle
    // Use the short arc when yaw wraps past pi.
    angle += MathUtils.damp(0, Math.atan2(Math.sin(diff), Math.cos(diff)), 6, dt)
    const pullback = 1.25 * Math.min(kmh / 120, 1)
    distance = MathUtils.damp(distance, baseDistance + pullback, 4.5, dt)
    offset.set(Math.sin(angle) * distance, 3.25, Math.cos(angle) * distance)
    camera.position.copy(vehicle.position).add(offset)
    target.copy(vehicle.position)
    target.y += 1.98
    camera.lookAt(target)
  }

  function park() {
    parked = true
  }

  return { camera, update, park }
}
