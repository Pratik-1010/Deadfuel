import {
  ACESFilmicToneMapping, Color, FogExp2, HemisphereLight, PCFShadowMap,
  PMREMGenerator,
  Scene, Vector3, WebGLRenderer,
} from 'three'
import { SunLight } from 'three/addons/lights/SunLight.js'
import { createSky } from './environment/sky.js'
import { createFront, createWind } from './environment/wind.js'
import { createComposite } from './ambientOcclusion.js'

export function createScene(camera) {
  const renderer = new WebGLRenderer()
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  const clock = { value: 0 }
  const composite = createComposite(renderer, camera, clock)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  document.body.prepend(renderer.domElement)
  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.setSize(innerWidth, innerHeight)
    composite.resize()
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize', resize)
  resize()

  const scene = new Scene()
  const haze = new Color(0xefad79)
  scene.fog = new FogExp2(haze, 0.00265)
  const direction = new Vector3(0.61, 0.255, -0.76).normalize()
  const sky = createSky(direction, haze, clock)
  // Capture the static sky once for roughness-dependent reflections on bare metal.
  scene.add(sky)
  const pmrem = new PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(scene, 0, 0.1, 1300, { size: 128 }).texture
  scene.environmentIntensity = 0.4
  pmrem.dispose()
  scene.add(createWind(clock), createFront(clock, haze))
  // Two camera-fitted cascades keep detail under the car and blend out before
  // the distant cliffs. Together they use roughly one 2048² map's pixel budget.
  const sun = new SunLight(0xffd498, 6.35)
  sun.position.copy(direction)
  sun.castShadow = true
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.camera.far = 132
  sun.shadow.radius = 1.8
  sun.shadow.normalBias = 0.042
  sun.shadow.bias = -0.00014
  scene.add(sun, new HemisphereLight(0xaad6fa, 0xbd755d, 0.94))

  function render(seconds = 0) {
    clock.value = seconds
    sky.position.copy(camera.position)
    composite.render(scene)
  }
  return { scene, render, renderer }
}
