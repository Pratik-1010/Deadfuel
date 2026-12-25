import {
  Color, DirectionalLight, FogExp2, HemisphereLight, PCFShadowMap,
  Scene, Vector3, WebGLRenderer,
} from 'three'
import { createSky } from './environment/sky.js'

export function createScene(camera) {
  const renderer = new WebGLRenderer({ antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  document.body.prepend(renderer.domElement)
  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.setSize(innerWidth, innerHeight)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize', resize)
  resize()

  const scene = new Scene()
  const haze = new Color(0xffcc95)
  scene.fog = new FogExp2(haze, 0.00365)
  const direction = new Vector3(0.65, 0.177, -0.76).normalize()
  const sky = createSky(direction, haze)
  const sun = new DirectionalLight(0xffdbac, 5.8)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 1, far: 210 })
  sun.shadow.normalBias = 0.023
  sun.shadow.bias = -0.00012
  scene.add(sky, sun, sun.target, new HemisphereLight(0xffefef, 0xd39275, 1.36))

  function render(center) {
    sky.position.copy(camera.position)
    sun.target.position.copy(center)
    sun.position.copy(center).addScaledVector(direction, 100)
    renderer.render(scene, camera)
  }
  return { scene, render }
}
