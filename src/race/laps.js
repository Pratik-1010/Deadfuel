import { CHECKPOINTS, HALF_WIDTH, right, route, START } from '../environment/circuit.js'

// Project the travelled segment onto the gate normal. Ignore reverse crossings.
function crossing(from, to, index, width = HALF_WIDTH) {
  const center = route[index]
  const axis = right[index]
  const x = from.x - center.x
  const z = from.z - center.z
  const before = x * axis.z - z * axis.x
  const after = (to.x - center.x) * axis.z - (to.z - center.z) * axis.x
  if (before >= 0 || after < 0) return null
  const fraction = -before / (after - before)
  const lateral = (x + fraction * (to.x - from.x)) * axis.x +
    (z + fraction * (to.z - from.z)) * axis.z
  return Math.abs(lateral) <= width ? fraction : null
}

export function createLaps() {
  const laps = {
    lap: 1, last: null, best: null,
    running: false, elapsed: 0, passed: 0, missed: false,
    step, reset,
  }

  function reset() {
    laps.running = false
    laps.elapsed = 0
    laps.passed = 0
    laps.missed = false
  }

  function step(from, to, dt) {
    const finish = crossing(from, to, START)
    if (finish !== null) {
      if (laps.running && laps.passed === CHECKPOINTS.length) {
        laps.last = laps.elapsed + finish * dt
        laps.best = Math.min(laps.best ?? Infinity, laps.last)
        laps.lap++
      }
      reset()
      laps.running = true
      laps.elapsed = (1 - finish) * dt
      return
    }
    if (!laps.running) return
    laps.elapsed += dt
    const next = CHECKPOINTS[laps.passed]
    if (next === undefined) return
    if (crossing(from, to, next) !== null) {
      laps.passed++
      laps.missed = false
    } else if (crossing(from, to, next, 40) !== null ||
      (laps.passed + 1 < CHECKPOINTS.length && crossing(from, to, CHECKPOINTS[laps.passed + 1]) !== null)) {
      laps.missed = true
    }
  }

  return laps
}

export function formatTime(seconds) {
  const ticks = Math.round(seconds * 100)
  const pad = n => String(n).padStart(2, '0')
  return pad(Math.floor(ticks / 6000)) + ':' + pad(Math.floor(ticks / 100) % 60) + '.' + pad(ticks % 100)
}
