import {
  BoxGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group,
  LatheGeometry, Mesh, MeshStandardMaterial, Vector2,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { chrome } from './metal.js'

export const RADIUS = 0.56
const TAU = Math.PI * 2

// Sweep each lug around the axle so even the outer corners follow the tyre radius.
function lug(side, angle, shoulder) {
  const block = new BoxGeometry(1, 1, 1, 1, 1, 2)
  const points = block.attributes.position
  for (let i = 0; i < points.count; i++) {
    const t = side * points.getX(i) + 0.5
    const x = shoulder ? 0.135 + t * 0.135 : 0.006 + t * 0.113
    const radius = points.getY(i) > 0
      ? RADIUS - (shoulder ? t * 0.022 : 0)
      : shoulder ? 0.47 - t * 0.06 : 0.47
    const a = angle + points.getZ(i) * 0.18 + (shoulder ? 0.05 - t * 0.075 : t * 0.095)
    points.setXYZ(i, side * x, radius * Math.cos(a), radius * Math.sin(a))
  }
  block.computeVertexNormals()
  return block
}

// Outside face points along +X. Clone and mirror the assembly for the left wheels.
export function createWheel() {
  const rubber = []
  const metal = []
  function add(parts, geometry, tint) {
    const colors = new Float32Array(geometry.attributes.position.count * 3)
    const color = new Color(tint)
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i)
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
    parts.push(geometry)
  }

  function profile(points) {
    return new LatheGeometry(points.map(([r, x]) => new Vector2(r, x)), 48).rotateZ(-Math.PI / 2)
  }
  function disc(tint, x, radius, width, segments = 32, y = 0, z = 0) {
    const shape = new CylinderGeometry(radius, radius, width, segments)
    add(metal, shape.rotateZ(-Math.PI / 2).translate(x, y, z), tint)
  }

  add(rubber, profile([
    [0.27, -0.21], [0.315, -0.245], [0.415, -0.25], [0.475, -0.224],
    [0.498, -0.166], [0.498, 0.166], [0.475, 0.224], [0.415, 0.25],
    [0.345, 0.251], [0.335, 0.242], [0.327, 0.251], [0.27, 0.234],
  ]), 0x211f1e)
  for (let i = 0; i < 24; i++) {
    for (const side of [-1, 1]) {
      const angle = (i + (side < 0 ? 0.5 : 0)) * TAU / 24
      add(rubber, lug(side, angle, false), i % 3 ? 0x413a35 : 0x483f37)
      add(rubber, lug(side, angle, true), 0x38322f)
    }
  }

  // The recessed barrel shows through the gaps between the eight spokes.
  disc(0x131415, -0.04, 0.279, 0.36)
  add(metal, profile([[0.29, 0.21], [0.292, 0.25], [0.231, 0.25], [0.216, 0.14]]), 0x56504b)
  add(metal, profile([[0.292, 0.243], [0.292, 0.26], [0.249, 0.26], [0.249, 0.246]]), 0xcb5925)
  disc(0x544f49, 0.19, 0.132, 0.106, 16)
  disc(0x211f1d, 0.245, 0.078, 0.04, 8)
  disc(0xb49770, 0.267, 0.047, 0.015, 6)
  for (let i = 0; i < 16; i++) {
    const a = TAU * i / 16
    const y = Math.cos(a)
    const z = Math.sin(a)
    disc(0xd7c7af, 0.264, 0.012, 0.012, 6, y * 0.27, z * 0.27)
    if (i % 2) continue
    disc(0xcdbca4, 0.248, 0.016, 0.023, 6, y * 0.102, z * 0.102)
    const spoke = new BoxGeometry(0.06, 0.15, 0.064)
    add(metal, spoke.translate(0.194, 0.18, 0).rotateX(a), 0x514c48)
  }

  const group = new Group()
  for (const parts of [rubber, metal]) {
    const material = new MeshStandardMaterial({ vertexColors: true, ...(parts === metal ? chrome : {}) })
    const mesh = new Mesh(mergeGeometries(parts), material)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  return group
}
