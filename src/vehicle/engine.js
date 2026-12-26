// A four-stroke V8 at 900 RPM fires 60 times per second. Bake two seconds
// of uneven exhaust pulses once and let the audio thread change their rate.
function exhaustLoop(context) {
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
  const samples = buffer.getChannelData(0)
  const accents = [1, 0.55, 0.72, 0.85, 0.5, 0.9, 0.65, 0.48]
  for (let pulse = 0; pulse < 120; pulse++) {
    const start = Math.round((pulse + Math.random() * 0.14) * context.sampleRate / 60)
    const level = accents[pulse % 8] * (0.75 + Math.random() * 0.25)
    for (let i = 0; i < context.sampleRate * 0.04; i++) {
      const t = i / context.sampleRate
      const thump = Math.sin(580 * t) + 0.45 * Math.sin(1110 * t)
      const hiss = (Math.random() - 0.5) * Math.exp(-160 * t)
      samples[(start + i) % samples.length] += level * Math.exp(-120 * t) * (thump + hiss)
    }
  }
  return buffer
}

export function createEngine(menu) {
  let context, source, filter, volume

  window.addEventListener('keydown', event => {
    if (menu.paused || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return
    if (!['KeyW', 'KeyS', 'KeyA', 'KeyD'].includes(event.code) || !window.AudioContext) return
    if (!context) {
      context = new AudioContext()
      source = context.createBufferSource()
      source.buffer = exhaustLoop(context)
      source.loop = true
      filter = context.createBiquadFilter()
      filter.type = 'lowpass'
      volume = context.createGain()
      volume.gain.value = 0
      source.connect(filter).connect(volume).connect(context.destination)
      source.start()
    }
    if (context.state === 'suspended') context.resume()
  })

  window.addEventListener('blur', () => context?.suspend())

  function update(kmh, throttle, destroyed) {
    if (context?.state !== 'running') return
    if (destroyed) {
      volume.gain.setTargetAtTime(0, context.currentTime, 0.08)
      return
    }
    const speed = Math.min(kmh / 130, 1)
    const load = throttle > 0 ? 1 : throttle < 0 && kmh < 40 ? 0.4 : 0
    const rpm = 900 + 4200 * speed + 400 * load
    const now = context.currentTime
    source.playbackRate.setTargetAtTime(rpm / 900, now, 0.12)
    filter.frequency.setTargetAtTime(410 + speed * 950 + load * 630, now, 0.09)
    volume.gain.setTargetAtTime(0.09 + speed * 0.08 + load * 0.16, now, 0.08)
  }

  return { update }
}
