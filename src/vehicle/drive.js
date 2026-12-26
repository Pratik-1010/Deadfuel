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

export function drive(car, throttle, steer, handbrake = false, grounded = true, nitro, boost = false) {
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
  const slip = (v.x * cos - v.z * sin) * (0.84 + 0.14 * drift)
  const limit = boosting ? BOOST_SPEED : MAX_SPEED
  const target = handbrake ? 0 : throttle > 0 ? limit : throttle * 11
  const braking = forward * throttle < 0
  const rate = boosting ? 19 : braking ? 17 : handbrake ? 10 : throttle ? 9 : 3.5
  const delta = Math.min(rate * STEP, Math.abs(target - forward))
  const speed = forward + Math.sign(target - forward) * delta

  const turn = -steer * Math.tanh(speed / 7) * (1.45 - Math.abs(speed) * 0.019)
  car.setAngvel({ x: 0, y: turn * (1 + 0.35 * drift), z: 0 }, true)
  car.setLinvel({
    x: slip * cos - speed * sin,
    y: v.y,
    z: -slip * sin - speed * cos,
  }, true)
  return speed
}
