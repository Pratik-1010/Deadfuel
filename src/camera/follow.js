import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { heightAt } from '../environment/elevation.js'

export function followCamera() {
  const camera = new PerspectiveCamera(52, 1, 0.12, 1300)
  const target = new Vector3()
  const offset = new Vector3()
  const baseDistance = 8
  let distance = baseDistance
  let angle = -0.34
  let parked = true

  function update(vehicle, kmh, dt, boosting = false) {
    const fov = boosting ? 60 : 52
    if (camera.fov !== fov) {
      camera.fov = MathUtils.damp(camera.fov, fov, 7, dt)
      if (Math.abs(camera.fov - fov) < 0.01) camera.fov = fov
      camera.updateProjectionMatrix()
    }
    if (kmh > 0) parked = false
    const heading = vehicle.rotation.y + (parked ? -0.34 : 0)
    const diff = heading - angle
    // Use the short arc when yaw wraps past pi.
    angle += MathUtils.damp(0, Math.atan2(Math.sin(diff), Math.cos(diff)), 6, dt)
    const pullback = 1.25 * Math.min(kmh / 120, 1)
    distance = MathUtils.damp(distance, baseDistance + pullback, 4.5, dt)
    offset.set(Math.sin(angle) * distance, 3.25, Math.cos(angle) * distance)
    camera.position.copy(vehicle.position).add(offset)
    const { x, y, z } = vehicle.position
    const rise = heightAt(camera.position.x, camera.position.z, y) - heightAt(x, z, y)
    camera.position.y += rise * 0.65
    target.copy(vehicle.position)
    target.y += 1.98
    camera.lookAt(target)
  }

  function park() {
    parked = true
  }

  function previewGrid(vehicle, progress) {
    // Settle into the exact chase pose before the lights go out.
    const t = Math.min(1, progress / 0.94)
    const lift = 1 - t * t * (3 - 2 * t)
    parked = false
    distance = baseDistance
    angle = 0
    camera.fov = 52
    camera.updateProjectionMatrix()
    offset.set(-5 * lift, 3.25 + 8 * lift, baseDistance + 5 * lift)
    camera.position.copy(vehicle.position).add(offset)
    target.copy(vehicle.position)
    target.x -= 2.6 * lift
    target.y += 1.98 - 1.3 * lift
    target.z -= 6 * lift
    camera.lookAt(target)
  }

  return { camera, update, park, previewGrid }
}
