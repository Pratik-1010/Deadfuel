// Fixed-step angular springs on the body only. The tyres stay planted.
export function createSuspension(body) {
  let previousSpeed = 0
  let pitchRate = 0
  let rollRate = 0
  let travel = 0

  function suspend(speed, yawRate, dt, roughness = 0) {
    const acceleration = (speed - previousSpeed) / dt
    previousSpeed = speed
    // Limit travel to the space between the fenders and tyres.
    travel += speed * dt
    const bump = roughness * Math.min(1, Math.abs(speed) / 10) * Math.sin(travel * 1.4)
    const pitch = 0.025 * Math.tanh(acceleration / 12) + 0.016 * bump
    const roll = -0.033 * Math.tanh(speed * yawRate / 16)
    const { rotation } = body
    pitchRate += (150 * (pitch - rotation.x) - 17 * pitchRate) * dt
    rollRate += (150 * (roll - rotation.z) - 17 * rollRate) * dt
    rotation.x += pitchRate * dt
    rotation.z += rollRate * dt
  }

  function resetSuspension() {
    previousSpeed = pitchRate = rollRate = travel = 0
    body.rotation.x = body.rotation.z = 0
  }

  return { suspend, resetSuspension }
}
