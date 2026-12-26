import { BoxGeometry, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The abandoned transmission line marks one side of the valley.
export function addPowerLine(scene, obstacle) {
  const parts = []
  function beam(a, b, size) {
    const mid = a.clone().lerp(b, 0.5)
    const part = new BoxGeometry(size, size, a.distanceTo(b))
    part.lookAt(b.clone().sub(a))
    part.translate(mid.x, mid.y, mid.z)
    parts.push(part)
  }

  let previous
  for (const [x, z, lean] of [[-14, -47, -0.16], [-8, -82, 0.04], [4, -119, 0.17], [9, -177, 0], [22, -238, -0.21]]) {
    const point = (u, y, v = 0) => new Vector3(x + u + lean * y, y, z + v)
    obstacle(x, z, 1.65)
    const ends = []
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        const corner = (sign, level) => {
          const r = 1.65 - 0.27 * level
          return point(sign * r, level * 2.65, t * r)
        }
        beam(corner(s, 0), corner(s, 5), 0.14)
        for (let i = 0; i < 5; i++) {
          beam(corner(s, i), corner(-s, i + 1), 0.072)
          beam(corner(s, i + 1), corner(-s, i + 1), 0.067)
        }
      }
      for (const h of [9.8, 12.8]) {
        const arm = s * (h > 10 ? 3.1 : 4.6)
        beam(point(0, h), point(arm, h), 0.16)
        beam(point(0, h - 1.55), point(arm, h), 0.1)
        beam(point(arm, h), point(arm, h - 0.73), 0.18)
        ends.push(point(arm, h - 0.73))
      }
    }
    if (previous) {
      ends.forEach((end, i) => {
        let last = previous[i]
        for (let j = 1; j <= 16; j++) {
          const t = j / 16
          const p = previous[i].clone().lerp(end, t)
          p.y -= 11 * t * (1 - t)
          beam(last, p, 0.036)
          last = p
        }
      })
    }
    previous = ends
  }
  const line = new Mesh(mergeGeometries(parts), new MeshStandardMaterial({ color: 0x442f29 }))
  line.castShadow = true
  scene.add(line)
}
