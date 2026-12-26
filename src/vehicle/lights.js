import { MeshStandardMaterial, SpotLight } from 'three'

export function createLights(body, castBeams = true) {
  const lamp = new MeshStandardMaterial({ color: 0x898076, emissive: 0xffdb99 })
  const tail = new MeshStandardMaterial({ color: 0x901211, emissive: 0xff2409 })
  const beams = (castBeams ? [-1, 1] : []).map(side => {
    const light = new SpotLight(0xffdfa5, 0, 32, 0.33, 0.7)
    light.position.set(side * 0.65, 1.03, -2.48)
    light.target.position.set(side * 1.3, -0.45, -13)
    body.add(light, light.target)
    return light
  })

  let wrecked = false
  function setBrakeLights(braking) {
    tail.emissiveIntensity = wrecked ? 0 : braking ? 5 : 0.55
  }

  let headlights = true
  function setWrecked(value) {
    wrecked = value
    setBrakeLights(false)
    updateHeadlights()
  }

  function updateHeadlights() {
    const enabled = headlights && !wrecked
    lamp.emissiveIntensity = enabled ? 2.5 : 0
    // Keep the light count constant so toggling never recompiles scene shaders.
    for (const beam of beams) beam.intensity = enabled ? 280 : 0
  }

  function toggleHeadlights() {
    if (wrecked) return
    headlights = !headlights
    updateHeadlights()
  }

  setWrecked(false)
  return { lamp, tail, setBrakeLights, toggleHeadlights, setWrecked }
}
