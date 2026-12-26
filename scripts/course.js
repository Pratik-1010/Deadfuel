import '../src/style.css'
import { BufferGeometry, Float32BufferAttribute, LineBasicMaterial, LineSegments } from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { createScene } from '../src/scene.js'
import { createPhysics } from '../src/physics/world.js'
import { followCamera } from '../src/camera/follow.js'
import { route, right } from '../src/environment/circuit.js'
import { heightAt } from '../src/environment/elevation.js'
import { createDesert } from '../src/environment/landscape.js'
import { createVehicle } from '../src/vehicle/model.js'
import { alignToTerrain } from '../src/vehicle/terrain.js'

// A separate Vite page keeps the survey camera and debug geometry out of races.
const { camera, update } = followCamera()
const { scene, render, renderer } = createScene(camera)
const { world, obstacle, wall } = await createPhysics()
const { model, shadow } = createVehicle()
model.rotation.order = 'YXZ'
await document.fonts.load('146px Anton')
const updateDesert = createDesert(scene, obstacle, wall)
scene.add(model)
renderer.info.autoReset = false
const { sample, weather, lines, bounds, terrain } = document.forms[0].elements
sample.max = route.length - 1
const report = document.querySelector('output')

function overlay(vertices, color) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  const mesh = new LineSegments(geometry, new LineBasicMaterial({ color }))
  mesh.visible = false
  scene.add(mesh)
  return mesh
}

function point(i, side) {
  i %= route.length
  const p = route[i].clone().addScaledVector(right[i], side)
  return [p.x, heightAt(p.x, p.z) + 0.09, p.z]
}
const lanes = [], sections = []
for (let i = 0; i < route.length; i++) {
  for (const side of [-3.2, 0, 3.2]) lanes.push(...point(i, side), ...point(i + 1, side))
  if (i % 3 === 0) {
    for (let side = -18; side < 18; side++) sections.push(...point(i, side), ...point(i, side + 1))
  }
}
const paths = overlay(lanes, 0x00ffff)
const ground = overlay(sections, 0xffdc26)
const solids = overlay(world.debugRender(undefined, c =>
  !c.parent() && c.shapeType() !== RAPIER.ShapeType.HeightField).vertices, 0xff2090)

function draw() {
  const i = Number(sample.value)
  model.position.copy(route[i])
  model.position.y = heightAt(model.position.x, model.position.z)
  model.rotation.y = Math.atan2(-right[i].z, right[i].x)
  alignToTerrain(model, shadow, { x: 0, y: 0, z: 0 })
  update(model, 120, 5)
  paths.visible = lines.checked
  ground.visible = terrain.checked
  solids.visible = bounds.checked
  renderer.info.reset()
  updateDesert(camera.position, Number(weather.value))
  render(Number(weather.value))
  const { calls, triangles } = renderer.info.render
  report.dataset.calls = calls
  report.dataset.triangles = triangles
  report.dataset.memory = JSON.stringify(renderer.info.memory)
  report.value = '#' + i + '  ' + model.position.y.toFixed(2) + 'm  ' + calls + ' draws  ' + Math.round(triangles / 1000) + 'k tris'
}
document.forms[0].oninput = draw
window.addEventListener('resize', draw)
draw()
