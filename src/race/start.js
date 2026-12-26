import { STEP } from '../physics/world.js'

const second = Math.round(1 / STEP)
const lightsOut = 3 * second

export function createRaceStart() {
  let tick = 0
  return {
    reset() { tick = 0 },
    get locked() { return tick < lightsOut },
    get progress() { return Math.min(1, tick / lightsOut) },
    get signal() {
      if (tick < lightsOut) return String(3 - Math.floor(tick / second))
      return tick < lightsOut + second ? 'GO!' : ''
    },
    get elapsed() { return Math.max(0, tick - lightsOut + 1) * STEP },
    step() {
      tick++
      return tick >= lightsOut
    },
  }
}
