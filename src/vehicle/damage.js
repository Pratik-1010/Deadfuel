export const IMPACT_LIMIT = 6 // m/s of horizontal velocity lost in one physics step

export function createDamage() {
  let health = 100
  let cooldown = 0
  let remaining = 0

  function reset() {
    health = 100
    cooldown = remaining = 0
  }

  function step(impact, dt) {
    if (health === 0) {
      remaining = Math.max(0, remaining - dt)
      return remaining < 1e-8
    }
    cooldown = Math.max(0, cooldown - dt)
    if (!cooldown && impact > IMPACT_LIMIT) {
      health = Math.max(0, health - Math.round((impact - IMPACT_LIMIT) * 3.5))
      cooldown = 0.4 // A single crash can involve several adjacent rail segments.
      if (!health) remaining = 3
    }
    return false
  }

  return {
    get health() { return health },
    get destroyed() { return health === 0 },
    get remaining() { return remaining },
    step, reset,
  }
}
