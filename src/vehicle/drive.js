import { STEP } from '../physics/world.js'

export const MAX_SPEED = 36 // m/s
export const BOOST_SPEED = 50

export function groundSpeed(car) {
  const { x, z } = car.linvel()
  return Math.hypot(x, z)
}

export function speedKmh(car) {
  return Math.round(groundSpeed(car) * 3.6)
}

export function steerToward(current, input, speed, handbrake = false) {
  // Preserve full steering authority during handbrake turns.
  const pace = handbrake ? 0 : Math.min(Math.abs(speed) / MAX_SPEED, 1)
  const target = input * (1 - 0.25 * pace ** 2)
  const centering = input === 0 || current * input < 0
  const rate = centering ? 10 : 8 - 4.5 * pace
  const change = Math.min(Math.abs(target - current), rate * STEP)
  return current + Math.sign(target - current) * change
}

export function drive(car, throttle, steer, handbrake = false, grounded = true, nitro, boost = false, surface) {
  // Project velocity onto local forward (-Z) and right (+X) axes.
  const { y, w } = car.rotation()
  const sin = 2 * w * y
  const cos = 1 - 2 * y * y
  const v = car.linvel()
  const forward = -v.x * sin - v.z * cos
  const boosting = nitro?.step(boost, grounded && throttle > 0 && !handbrake && forward >= 0)
  if (!grounded) return forward
  // Locked rear wheels retain lateral momentum until the car slows down.
  const drift = handbrake ? Math.min(Math.abs(forward) / 8, 1) : 0
  const grip = surface?.grip ?? 1
  const drag = surface?.drag ?? 0
  const slip = (v.x * cos - v.z * sin) * (1 - (0.16 - 0.14 * drift) * grip)
  // A steady crosswind nudges a sliding car more than one with traction.
  // Apply in world space and fade out at walking speed to avoid parking creep.
  const wind = (surface?.wind ?? 0) * Math.min(1, Math.abs(forward) / 12) * STEP
  const limit = (boosting ? BOOST_SPEED : MAX_SPEED) * (1 - drag)
  const target = handbrake ? 0 : throttle > 0 ? limit : throttle * 11
  const braking = forward * throttle < 0
  const rate = braking ? 17 * grip : handbrake ? 10 * grip
    : throttle ? (boosting ? 19 : 9) * (1 - drag) : 3.5 + drag * 10
  const delta = Math.min(rate * STEP, Math.abs(target - forward))
  const speed = forward + Math.sign(target - forward) * delta

  const turn = -steer * Math.tanh(speed / 7) * (1.45 - Math.abs(speed) * 0.019) * Math.min(1, grip + 0.12)
  car.setAngvel({ x: 0, y: turn * (1 + 0.35 * drift), z: 0 }, true)
  car.setLinvel({
    x: slip * cos - speed * sin + wind,
    y: v.y,
    z: -slip * sin - speed * cos,
  }, true)
  return speed
}
