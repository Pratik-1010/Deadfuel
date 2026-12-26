import {
  BoxGeometry, CanvasTexture, DoubleSide, InstancedMesh, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, PlaneGeometry, SRGBColorSpace,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { CHECKPOINTS, HALF_WIDTH, right, route, START } from './circuit.js'
import { salvage } from './salvage.js'
import { heightAt } from './elevation.js'
import { overRiver } from './crossing.js'
import { deposits } from './hazards.js'

const POST = HALF_WIDTH + 1.5

// Crossed pieces of bone-white scrap warn of a bad line on that side.
// Paired double pennants mark each blind jump well before take-off.
export function addWarnings(scene) {
  const { box, pennant, bake } = salvage()
  function marker(i, side, jump) {
    const base = route[i].clone().addScaledVector(right[i], side * POST)
    const h = heightAt(base.x, base.z)
    const top = h + (jump ? 4.9 : 3.45)
    const { x, z } = base
    const height = top - h
    box(0x312728, x, h + height / 2, z, 0.14, height + 0.4, 0.14)
    pennant(x, top, z, jump ? 1.32 : 1, jump ? 0xef7613 : 0xc82b0a)
    if (jump) pennant(x, top - 1.25, z, 0.91, 0xb31c09)
    const yaw = Math.atan2(-right[i].z, right[i].x)
    function slat(side, u, v, width) {
      const a = x + right[i].x * u, b = z + right[i].z * u
      const tilt = side * 0.74
      box(0x332221, a, h + v, b, width, 0.35, 0.24, tilt, 0, yaw)
      box(0xffd18b, a - 0.13 * right[i].z, h + v, b + 0.13 * right[i].x,
        width - 0.13, 0.19, 0.052, tilt, 0, yaw)
    }
    for (const s of [-1, 1]) {
      if (jump) {
        slat(-s, s * 0.37, 1.48, 1.2)
        slat(-s, s * 0.37, 2.21, 1.2)
      } else slat(s, 0, 2.1, 2.04)
    }
  }
  for (const patch of deposits) marker(patch.index - patch.length - 15, patch.side, false)
  for (const crest of [288, 896]) {
    for (const side of [-1, 1]) {
      marker(crest - 46, side, true)
      marker(crest - 12, side, true)
    }
  }
  bake(scene, 'Wasteland warnings', 0, 0, 0, 0)
}

function abrasion(ctx, width, height) {
  ctx.fillStyle = '#2c1911'
  for (let i = 0; i < width * 4; i++) {
    ctx.globalAlpha = 0.12 + (i % 7) * 0.07
    ctx.fillRect(i * 43 % width, (i * 101 + i ** 2 % 73) % height, 1 + i % 6, 1 + i % 13)
  }
  ctx.globalAlpha = 1
}

function sign() {
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 192
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#282321'
  ctx.fillRect(0, 0, 1536, 192)
  ctx.fillStyle = '#bd411b'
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
  ctx.resetTransform()
  abrasion(ctx, 1536, 192)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return new Mesh(new PlaneGeometry(16, 2), new MeshBasicMaterial({ map }))
}

export function addStartGate(scene, obstacle) {
  const { box, beam, drum, pennant, bake } = salvage()
  const yaw = Math.atan2(-right[START].z, right[START].x)
  const steel = 0x3e3433, paint = 0xa73e1d
  for (const s of [-1, 1]) {
    const x = s * POST
    const base = route[START].clone().addScaledVector(right[START], x)
    obstacle(base.x, base.z, 0.8, 7.5)
    box(steel, x, 3.7, 0, 0.48, 7.4, 0.65)
    box(paint, x, 1.05, 0, 0.82, 2.1, 0.86)
    for (let j = 0; j < 4; j++) drum(0x282121, x + 0.04 * j, 0.15 + j * 0.33, 0, 0.68, 0.31)
    box(steel, x - s, 4.35, 0, 0.24, 2.9, 0.31, s * Math.PI / 4)
    for (let j = 0; j < 4; j++) {
      const h = 9.9 - 0.51 * j
      beam(steel, [x - j * s, 7, 0], [x - (j - 1) * s, h, 0], 0.12)
    }
    beam(steel, [x, 3, 0], [x, 11, 0], 0.17)
    pennant(x, 10.9, 0, 1.6)
    for (let i = 0; i < 3; i++) box(0xe49739, x, 1.61 + 0.37 * i, 0.44, 0.74, 0.13, 0.05, -0.31 * s)
  }
  box(steel, 0, 6.25, 0, 17, 2.15, 0.5)
  box(paint, 0, 7.38, 0, 17.6, 0.14, 0.73)
  const gate = bake(scene, 'Cinder Pass', route[START].x, 0, route[START].z, yaw)
  const panel = sign()
  panel.position.set(0, 6.25, 0.26)
  gate.add(panel)
}

export function addEdgePosts(scene) {
  const pose = new Object3D()
  const rows = []
  for (let i = 0; i < route.length; i += 10 + (i % 7)) {
    if (overRiver(route[i].x, route[i].z)) continue
    if (!CHECKPOINTS.some(gate => Math.abs(gate - i) < 2)) rows.push(i)
  }
  // Flexible roadside stakes are visual guides and can be driven through.
  for (const [height, y, width, color] of [[1.8, 0.78, 0.12, 0x422620], [0.12, 1.03, 0.16, 0xffce8a], [0.38, 1.33, 0.21, 0xe14411]]) {
    const posts = new InstancedMesh(new BoxGeometry(width, height, width),
      new MeshStandardMaterial({ color }), rows.length * 2)
    let index = 0
    for (const i of rows) {
      for (const s of [-1, 1]) {
        pose.position.copy(route[i]).addScaledVector(right[i], s * (HALF_WIDTH + 0.8 + Math.cos(i) * 0.4))
        const lean = 0.19 * Math.sin(i * 7 + s)
        pose.rotation.z = lean
        pose.position.y = y * Math.cos(lean) + heightAt(pose.position.x, pose.position.z)
        pose.position.x -= y * Math.sin(lean)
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
  const posts = salvage()
  CHECKPOINTS.forEach((index, n) => {
    const left = n * 128
    ctx.fillStyle = '#bd3e11'
    ctx.fillRect(left, 0, 128, 512)
    ctx.fillStyle = '#292323'
    ctx.fillRect(left, 23, 128, 136)
    ctx.fillStyle = '#ff9d26'
    for (let j = 0; j < 3; j++) {
      const y = 200 + j * 62
      ctx.beginPath()
      ctx.moveTo(left, y)
      ctx.lineTo(left + 128, y - 28)
      ctx.lineTo(left + 128, y)
      ctx.lineTo(left, y + 28)
      ctx.fill()
    }
    ctx.fillStyle = '#fff2cf'
    ctx.fillText(String(n + 1).padStart(2, '0'), left + 64, 139)
    for (const side of [-1, 1]) {
      const p = route[index].clone().addScaledVector(right[index], side * (HALF_WIDTH + 0.97))
      const yaw = Math.atan2(-right[index].z, right[index].x)
      const y = heightAt(p.x, p.z)
      const flag = new PlaneGeometry(1.33, 4.38, 8, 10)
      const { uv, position } = flag.attributes
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i), v = uv.getY(i)
        uv.setX(i, (n + 0.01 + u * 0.98) / CHECKPOINTS.length)
        const fold = 0.17 * (1 - v) * Math.sin(u * 7 + v * 7 + index)
        const torn = (1 - v) ** 3 * (0.65 + Math.sin(u * 19 + side) * 0.55)
        position.setXYZ(i, 1.33 * (u - 0.5) + 0.17 * (1 - v), 4.38 * (v - 0.5) + torn, fold)
      }
      flag.rotateY(yaw)
      flag.translate(p.x, y + 2.78, p.z)
      flags.push(flag)
      posts.box(0x422721, p.x, y + 5, p.z, 1.64, 0.09, 0.13, 0, 0, yaw)
      p.addScaledVector(right[index], side * 0.72)
      posts.box(0x382826, p.x, y + 2.47, p.z, 0.13, 5.45, 0.13)
      posts.box(0xa34219, p.x, y + 0.49, p.z, 0.21, 1.2, 0.2)
    }
  })
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  abrasion(ctx, canvas.width, canvas.height)
  posts.bake(scene, 'Gate poles', 0, 0, 0, 0)
  const markers = new Mesh(mergeGeometries(flags), new MeshBasicMaterial({ map, side: DoubleSide }))
  markers.castShadow = true
  scene.add(markers)
}
