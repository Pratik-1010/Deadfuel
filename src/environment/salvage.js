import {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { weatheredIron } from './patina.js'

export function stencil(parent, text, x, y, z, w, h, yaw = 0) {
  if (typeof document === 'undefined') return
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#e4cda0'
  ctx.font = '101px Anton, Impact, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(text, 384, 108, 750)
  for (let i = 0; i < 700; i++) ctx.clearRect(i * 101 % 768, i * i * 37 % 129, 1 + i % 13, 1 + i % 3)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  // Share the start-grid decal shader so the first distant stencil can't stall a lap.
  const sign = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
  sign.position.set(x, y, z)
  sign.rotation.y = yaw
  parent.add(sign)
}

// Build once in local metres, then submit one mesh per roadside assembly.
export function salvage() {
  const parts = []
  const pennants = []
  function add(geometry, color, x, y, z) {
    const tint = new Color(color)
    const colors = new Float32Array(geometry.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
    geometry.translate(x, y, z)
    const { position, normal, uv } = geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const u = Math.abs(normal.getX(i)) > 0.7 ? position.getZ(i) : position.getX(i)
      const v = Math.abs(normal.getY(i)) > 0.7 ? position.getZ(i) : position.getY(i)
      uv.setXY(i, u / 4, v / 4)
    }
    parts.push(geometry)
  }
  function box(color, x, y, z, w, h, d, roll = 0, pitch = 0, yaw = 0) {
    const g = new BoxGeometry(w, h, d)
    if (roll) g.rotateZ(roll)
    if (pitch) g.rotateX(pitch)
    if (yaw) g.rotateY(yaw)
    add(g, color, x, y, z)
  }
  function drum(color, x, y, z, radius, length, axis = 'y', sides = 12, top = radius) {
    const g = new CylinderGeometry(top, radius, length, sides)
    if (axis === 'z') g.rotateX(Math.PI / 2)
    if (axis === 'x') g.rotateZ(Math.PI / 2)
    add(g, color, x, y, z)
  }
  function beam(color, a, b, width, height = width) {
    const direction = new Vector3(...b).sub(new Vector3(...a))
    const g = new BoxGeometry(width, height, direction.length())
    g.lookAt(direction)
    add(g, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
  }
  function fabric(cloth, color, x, y, z) {
    cloth.computeVertexNormals()
    const back = cloth.clone()
    back.index.array.reverse()
    back.computeVertexNormals()
    add(cloth, color, x, y, z)
    add(back, color, x, y, z)
  }
  function pennant(x, y, z, size, color = 0xb62713) {
    pennants.push({ anchor: new Vector3(x, y, z), size, color })
  }
  function canopy(color, x, y, z, width, depth, drop) {
    const g = new PlaneGeometry(width, depth, 8, 5).rotateX(-Math.PI / 2)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / width, v = p.getZ(i) / depth + 0.5
      p.setY(i, -drop * v - 1.45 * v * (1 - v) - 0.5 * (0.25 - u * u) + 0.09 * Math.sin(u * 22 + v))
    }
    fabric(g, color, x, y, z)
  }
  function bake(scene, name, x, y, z, yaw) {
    const mesh = new Mesh(mergeGeometries(parts), weatheredIron())
    mesh.name = name
    mesh.rotation.y = yaw
    mesh.position.set(x, y, z)
    if (pennants.length) mesh.userData.pennants = pennants
    mesh.receiveShadow = mesh.castShadow = true
    scene.add(mesh)
    return mesh
  }
  return { box, drum, beam, pennant, canopy, bake }
}

// Batch the loose fabric separately so the supporting steel stays static.
export function raisePennants(scene) {
  const flags = []
  for (const mesh of scene.children) {
    for (const { anchor, size, color } of mesh.userData.pennants ?? []) {
      const { x, y, z } = mesh.localToWorld(anchor.clone())
      const flag = new PlaneGeometry(1, 1, 8, 6)
      const { position, uv } = flag.attributes
      const tint = new Color(color), colors = []
      for (let i = 0; i < position.count; i++) {
        const t = uv.getX(i), v = uv.getY(i) - 1
        const length = t * (1.9 - t ** 3 * (0.44 + 0.37 * Math.sin(29 * v + x)))
        position.setXYZ(i, x + size * length, y + size * (v - 0.22 * t), z)
        tint.toArray(colors, colors.length)
      }
      flag.setAttribute('color', new Float32BufferAttribute(colors, 3))
      flags.push(flag)
    }
  }
  const cloth = mergeGeometries(flags)
  const material = new MeshStandardMaterial({ vertexColors: true, map: weatheredIron().map, side: DoubleSide })
  const mesh = new Mesh(cloth, material)
  mesh.name = 'Wind pennants'
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
  const { position, uv } = cloth.attributes
  const rest = position.array.slice()
  let frame
  return time => {
    const tick = Math.floor(time * 30)
    if (frame === tick) return
    frame = tick
    for (let i = 0; i < position.count; i++) {
      const t = uv.getX(i)
      const phase = 9 * t + uv.getY(i) + rest[3 * i + 2] - 0.37 * tick
      position.setY(i, rest[3 * i + 1] + t * 0.11 * Math.sin(phase * 0.67))
      position.setZ(i, rest[3 * i + 2] + t * 0.31 * Math.sin(phase))
    }
    position.needsUpdate = true
    cloth.computeVertexNormals()
  }
}
