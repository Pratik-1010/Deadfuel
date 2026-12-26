import {
  BoxGeometry, CanvasTexture, Group, InstancedMesh, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, PlaneGeometry, SRGBColorSpace,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { CHECKPOINTS, HALF_WIDTH, right, route, START } from './circuit.js'
import { heightAt } from './elevation.js'

const POST = HALF_WIDTH + 1.5

function sign() {
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 192
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#282321'
  ctx.fillRect(0, 0, 1536, 192)
  ctx.fillStyle = '#ff7326'
  for (const x of [0, 1296]) ctx.fillRect(x, 0, 240, 192)
  for (const x of [0, 1344]) {
    for (let i = 0; i < 16; i++) {
      const row = Math.floor(i / 4)
      ctx.fillStyle = (row + i) % 2 ? '#282321' : '#ffe4b7'
      ctx.fillRect(x + (i % 4) * 48, row * 48, 48, 48)
    }
  }
  ctx.fillStyle = '#ffe8c5'
  ctx.font = '146px Anton, Impact, sans-serif'
  ctx.textAlign = 'center'
  ctx.transform(1, 0, -0.15, 1, 14, 0)
  ctx.fillText('CINDER PASS', 768, 158, 980)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return new Mesh(new PlaneGeometry(16, 2), new MeshBasicMaterial({ map }))
}

export function addStartGate(scene, obstacle) {
  const gate = new Group()
  gate.position.copy(route[START])
  gate.rotation.y = Math.atan2(-right[START].z, right[START].x)
  const steel = new MeshStandardMaterial({ color: 0x453934 })
  const paint = new MeshStandardMaterial({ color: 0xf16820 })
  function beam(material, x, y, w, h, d, roll = 0) {
    const part = new Mesh(new BoxGeometry(w, h, d), material)
    part.position.set(x, y, 0)
    part.rotation.z = roll
    part.castShadow = true
    gate.add(part)
  }
  for (const s of [-1, 1]) {
    const x = s * POST
    const base = gate.position.clone().addScaledVector(right[START], x)
    obstacle(base.x, base.z, 0.8)
    beam(steel, x, 3.7, 0.48, 7.4, 0.65)
    beam(paint, x, 1.05, 0.82, 2.1, 0.86)
    beam(steel, x, 0.39, 1.25, 0.78, 1.25)
    beam(steel, x - s, 4.35, 0.24, 2.9, 0.31, s * Math.PI / 4)
  }
  beam(steel, 0, 6.25, 17, 2.15, 0.5)
  beam(paint, 0, 7.38, 17.6, 0.14, 0.73)
  const panel = sign()
  panel.position.set(0, 6.25, 0.26)
  gate.add(panel)
  const stripe = new Mesh(new PlaneGeometry(13, 0.42),
    new MeshBasicMaterial({ color: 0xffe0aa, transparent: true, opacity: 0.72, depthWrite: false }))
  stripe.rotation.x = -Math.PI / 2
  stripe.position.y = 0.014
  stripe.renderOrder = 0.3
  gate.add(stripe)
  scene.add(gate)
}

export function addEdgePosts(scene) {
  const pose = new Object3D()
  const rows = []
  for (let i = 0; i < route.length; i += 9) {
    if (!CHECKPOINTS.some(gate => Math.abs(gate - i) < 2)) rows.push(i)
  }
  // Flexible roadside stakes are visual guides and can be driven through.
  for (const [height, y, color] of [[0.82, 0.41, 0x492d22], [0.18, 0.91, 0xffebc2], [0.56, 1.28, 0xff5815]]) {
    const posts = new InstancedMesh(new BoxGeometry(0.21, height, 0.21),
      new MeshStandardMaterial({ color }), rows.length * 2)
    let index = 0
    for (const i of rows) {
      for (const s of [-1, 1]) {
        pose.position.copy(route[i]).addScaledVector(right[i], s * (HALF_WIDTH + 0.35))
        pose.position.y = y + heightAt(pose.position.x, pose.position.z)
        pose.updateMatrix()
        posts.setMatrixAt(index++, pose.matrix)
      }
    }
    posts.castShadow = true
    scene.add(posts)
  }
}

// Paired numbered flags share one texture and one mesh for the whole circuit.
export function addCheckpoints(scene) {
  const canvas = document.createElement('canvas')
  canvas.width = 128 * CHECKPOINTS.length
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.font = '92px Anton, Impact, sans-serif'
  ctx.textAlign = 'center'
  const flags = []
  CHECKPOINTS.forEach((index, n) => {
    const left = n * 128
    ctx.fillStyle = '#292323'
    ctx.fillRect(left, 0, 128, 512)
    ctx.fillStyle = '#ff7821'
    ctx.fillRect(left, 0, 128, 30)
    ctx.fillRect(left, 166, 128, 268)
    ctx.fillStyle = '#fff2cf'
    ctx.fillText(String(n + 1).padStart(2, '0'), left + 64, 139)
    for (const side of [-1, 1]) {
      const p = route[index].clone().addScaledVector(right[index], side * (HALF_WIDTH + 0.55))
      const flag = new BoxGeometry(1.1, 4.4, 0.1)
      const uv = flag.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setX(i, (n + uv.getX(i)) / CHECKPOINTS.length)
      flag.rotateY(Math.atan2(-right[index].z, right[index].x))
      flag.translate(p.x, heightAt(p.x, p.z) + 2.16, p.z)
      flags.push(flag)
    }
  })
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const markers = new Mesh(mergeGeometries(flags), new MeshBasicMaterial({ map }))
  markers.castShadow = true
  scene.add(markers)
}
