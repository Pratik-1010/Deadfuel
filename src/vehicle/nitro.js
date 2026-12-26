import { STEP } from '../physics/world.js'

// Three seconds of thrust, six seconds to refill after a one-second pause.
const capacity = Math.round(3 / STEP) * 2

export function createNitro() {
  let charge = capacity
  let delay = 0
  let active = false

  function step(requested, available) {
    active = requested && available && charge > 0
    if (active) {
      charge = Math.max(0, charge - 2)
      delay = Math.round(1 / STEP)
    } else if (!requested) {
      // Holding Shift on an empty tank must not produce intermittent thrust.
      if (delay) delay--
      else charge = Math.min(capacity, charge + 1)
    }
    return active
  }

  function reset() {
    charge = capacity
    delay = 0
    active = false
  }

  return {
    get percent() { return Math.ceil(charge * 100 / capacity) },
    get active() { return active },
    step, reset,
  }
}
