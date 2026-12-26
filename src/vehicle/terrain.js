import { heightAt } from '../environment/elevation.js'
import { AXLE, HALF_TRACK } from './model.js'

// Rapier controls the centre and yaw. Match the rendered wheelbase to the slope.
export function alignToTerrain(model, shadow, velocity) {
  const { x, y, z } = model.position
  const sin = Math.sin(model.rotation.y)
  const cos = Math.cos(model.rotation.y)
  const pitch = Math.atan2(
    heightAt(x - sin * AXLE, z - cos * AXLE, y) - heightAt(x + sin * AXLE, z + cos * AXLE, y),
    AXLE * 2,
  )
  const roll = Math.atan2(
    heightAt(x + cos * HALF_TRACK, z - sin * HALF_TRACK, y) - heightAt(x - cos * HALF_TRACK, z + sin * HALF_TRACK, y),
    HALF_TRACK * 2,
  )
  const clearance = Math.max(0, y - heightAt(x, z, y))
  const airborne = Math.min(1, clearance / 0.35)
  const forward = -velocity.x * sin - velocity.z * cos
  const flightPitch = Math.atan2(velocity.y, Math.max(12, Math.abs(forward))) * Math.sign(forward)
  model.rotation.x = pitch + (flightPitch - pitch) * airborne
  model.rotation.z = roll * (1 - airborne)
  shadow.material.opacity = 1 - airborne
}
