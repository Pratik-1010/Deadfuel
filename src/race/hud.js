import { CHECKPOINTS } from '../environment/circuit.js'
import { formatTime } from './laps.js'

export function lapDisplay() {
  const number = document.querySelector('#lap-number')
  const clock = document.querySelector('#lap-time')
  const raceTime = document.querySelector('#race-time')
  const countdown = document.querySelector('#countdown')
  const lights = document.querySelector('#start-lights')
  const status = document.querySelector('#checkpoint')
  const results = document.querySelector('#results')
  const pad = n => String(n).padStart(2, '0')

  return function update(laps, race) {
    const total = formatTime(race.elapsed)
    if (raceTime.textContent !== total) raceTime.textContent = total
    const signal = race.signal
    if (countdown.textContent !== signal) {
      countdown.textContent = signal
      lights.dataset.signal = signal
      lights.hidden = !signal
    }
    const time = formatTime(laps.elapsed)
    if (clock.textContent !== time) clock.textContent = time
    const label = 'LAP ' + pad(laps.lap)
    if (number.textContent !== label) number.textContent = label
    let message = race.locked ? 'Hold W to launch' : 'Cross the start line'
    if (laps.running) {
      message = laps.passed === CHECKPOINTS.length
        ? 'Cross the finish line'
        : 'Next checkpoint  ' + pad(laps.passed + 1) + ' / ' + CHECKPOINTS.length
      if (laps.missed) message = 'Missed ' + pad(laps.passed + 1) + ' · R to restart'
    }
    if (status.textContent !== message) status.textContent = message
    if (laps.last !== null) {
      const times = 'Last   ' + formatTime(laps.last) + '\nBest   ' + formatTime(laps.best)
      if (results.textContent !== times) results.textContent = times
      results.hidden = false
    }
  }
}
