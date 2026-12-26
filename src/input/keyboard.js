export function keyboard(onReset, toggleHeadlights, menu) {
  const held = new Set()
  const keys = new Map([...document.querySelectorAll('kbd')].map(key => [key.dataset.code ?? 'Key' + key.textContent, key]))

  function release(code) {
    held.delete(code)
    keys.get(code)?.classList.remove('pressed')
  }

  window.addEventListener('keydown', event => {
    if (menu.paused || event.ctrlKey || event.altKey || event.metaKey) return
    if (event.code === 'Space') event.preventDefault()
    if (event.repeat) return
    if (event.code === 'Escape') {
      event.preventDefault()
      held.forEach(release)
      menu.open()
      return
    }
    if (event.code === 'KeyH') {
      toggleHeadlights()
      return
    }
    if (event.code === 'KeyR') {
      held.forEach(release)
      onReset()
      return
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      held.add(event.code)
      return
    }
    if (!keys.has(event.code)) return
    held.add(event.code)
    keys.get(event.code).classList.add('pressed')
  })
  window.addEventListener('keyup', event => release(event.code))
  window.addEventListener('blur', () => held.forEach(release))

  return {
    get boost() { return held.has('ShiftLeft') || held.has('ShiftRight') },
    get brake() { return held.has('KeyS') },
    get handbrake() { return held.has('Space') },
    get throttle() { return held.has('KeyW') - held.has('KeyS') },
    get steer() { return held.has('KeyD') - held.has('KeyA') },
  }
}
