import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, RepeatWrapping } from 'three'
import { nearCircuit, right, route } from './circuit.js'
import { heightAt } from './elevation.js'

// Bake connected strata in regional batches. Metre UVs keep fissure size independent of cliff height.
export function addGeology(scene, random, obstacle, stone) {
  const material = new MeshStandardMaterial({
    map: stone.map, normalMap: stone.normalMap, vertexColors: true,
    flatShading: true, roughness: 0.99, side: DoubleSide,
  })
  material.map.wrapT = material.normalMap.wrapT = RepeatWrapping
  material.normalScale.setScalar(0.38)
  const positions = [], colors = [], uv = [], indices = [], outcrops = []
  const tint = new Color()

  function grid(columns, rows, vertex) {
    const start = positions.length / 3
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const [x, y, z, u, v, color, light] = vertex(i, j)
        positions.push(x, y, z)
        uv.push(u, v)
        tint.setHex(color).multiplyScalar(light).toArray(colors, colors.length)
        if (i && j) {
          const n = start + j * (columns + 1) + i
          indices.push(n - columns - 2, n - 1, n, n - columns - 2, n, n - columns - 1)
        }
      }
    }
  }

  function bake(name = 'Sandstone', cast = true) {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    geometry.setIndex(indices.slice())
    geometry.computeVertexNormals()
    const mesh = new Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = cast
    mesh.name = name
    scene.add(mesh)
    positions.length = colors.length = uv.length = indices.length = 0
  }

  // A lower, eroded rim in front of the high range. Gulleys flare towards the
  // valley floor while the narrow skyline breaks up into smaller fault lines.
  for (let ring = 0; ring < 2; ring++) {
    const count = 288
    const peaks = Array.from({ length: count }, (_, i) => {
      const a = 2 * Math.PI * i / count
      return 47 + 52 * ring + 24 * Math.cos(7 * a + ring * 2) + 11 * Math.sin(19 * a + ring)
        + 6 * Math.sin(43 * a + ring * 3) + 8 * random()
    })
    grid(count * 4, 12, (i, j) => {
      const a = 2 * Math.PI * i / (count * 4), f = j / 12
      const k = Math.floor(i / 4)
      const u = i / 4 - k
      const peak = peaks[k % count] * (1 - u) + peaks[(k + 1) % count] * u
      const fault = Math.sin(a * 119 + ring * 5.6 + 0.36 * Math.sin(a * 31 + f * 3))
      const gully = Math.abs(fault + 0.46 * Math.cos(77 * a + ring + f * 2))
      const ridge = Math.sin(a * 345 + 0.72 * Math.cos(192 * a - f * 4) + ring * 3)
      const rim = 495 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))
      const r = rim + 104 * ring + f * (107 + 32 * Math.sin(23 * a)) + 12 * Math.cos(10 * a + f)
        + 16 * gully * (1 - f) + 3 * ridge + 16 * Math.sin(27 * a + ring + f * 0.83)
      const y = (peak + 8 * Math.sin(39 * a + f * 3) + 4.5 * gully + ridge * 2) * f - 13 * (1 - f)
      return [r * Math.cos(a), y, r * Math.sin(a), i * 0.18, y / 21,
        ring ? 0x654951 : 0x99533d, 0.55 + 0.39 * gully + 0.12 * ridge + f * 0.21]
    })
  }
  bake('Basin rim', false)

  // Scree fan, undercut shelf, iron-rich beds and the hard cap.
  const strata = [
    [-0.17, 1.12, 0x9e4e2f], [0.05, 1, 0xea935a], [0.17, 0.84, 0xcc693b],
    [0.2, 0.79, 0x75372a], [0.23, 0.83, 0xdb7543], [0.36, 0.78, 0xed975d],
    [0.39, 0.69, 0x8b3926], [0.42, 0.73, 0xc55730], [0.65, 0.68, 0xc46943],
    [0.68, 0.64, 0x98402a], [0.7, 0.69, 0xf3a16e], [0.75, 0.63, 0xd46139],
    [0.91, 0.57, 0x9b482e], [0.93, 0.54, 0x703429], [0.96, 0.61, 0xcb6a43],
    [1, 0.55, 0xe49963], [1.01, 0, 0xb4603d],
  ]
  function tower(x, z, radius, height, taper = 0) {
    if (nearCircuit(x, z, radius * 1.22)) return
    const base = heightAt(x, z)
    outcrops.push({ x, z, radius })
    const sides = radius > 20 ? 52 : 28
    const slope = random() * 0.32
    const ledges = 0.24 + random() * 0.64
    const skew = random() * 0.22 - 0.11
    const bed = 0.68 + random() * 0.49
    const ribs = Array.from({ length: sides }, (_, k) => {
      const a = k / sides * Math.PI * 2
      const fault = Math.sin(a * 4 + x) + Math.sin(a * 7 + z)
      return Math.min(1.08, 0.9 + 0.096 * fault + random() * 0.13 - (random() < 0.23 ? 0.19 : 0))
    })
    grid(sides, strata.length - 1, (i, j) => {
      const [h, width, color] = strata[j]
      const a = i * Math.PI * 2 / sides
      const rib = ribs[i % sides]
      const cut = Math.max(0, Math.sin(3 * a + x + 0.7 * h)) ** 6
      const face = width * ledges + (1 - ledges) * (0.94 - slope * h)
      const r = width ? radius * face * (rib - h * (taper + cut * 0.26) + 0.04 * Math.sin(4 * a + j + x)) : 0
      const y = h * height * (1 - (width ? cut * slope * h : 0))
        + r * (skew * Math.sin(a + z) + 0.05 * Math.cos(3 * a) + 0.035 * Math.sin(7 * a + z + h * 4))
      const shade = (0.18 + rib * 0.8) * bed * (1 - 0.28 * cut)
      const px = x + r * Math.cos(a) + h * skew * radius, pz = z + r * Math.sin(a)
      const foot = Math.min(base + y, heightAt(px, pz) - 2)
      return [px, j === 0 ? foot : base + y, pz,
        i / sides * Math.ceil(radius * 0.74) + 0.12 * Math.sin(y * 0.27), y / 5 + 0.13 * Math.sin(a * 3), color, shade]
    })
    obstacle(x, z, radius * 0.89, height)
  }

  for (const cluster of [
    [[-38,-132,29,54], [-16,-117,10,45], [-54,-183,37,73], [33,-204,19,31], [82,-59,24,35], [95,-94,12,47]],
    [[-168,-41,82,108], [-102,-65,25,64], [138,67,39,65], [118,27,24,94], [100,54,12,58]],
    [[255,-396,68,108], [362,-334,39,75], [410,-201,32,57], [252,-166,48,96], [188,-176,29,58]],
    [[396,-34,53,109], [376,12,28,70], [174,-55,39,63], [198,-29,12,44], [183,4,18,34]],
    [[-330,176,73,117], [-271,258,44,66], [-268,146,18,89], [-193,48,34,32], [-111,38,27,52]],
    [[-99,408,74,78], [-27,392,19,54], [-46,344,16,32], [160,391,38,48], [206,416,43,51]],
  ]) {
    for (const p of cluster) tower(...p, random() * 0.32)
    bake()
  }

  // The cut between gates 2 and 4 closes around the road, then opens before the jump.
  for (const sign of [-1, 1]) {
    for (let i = sign < 0 ? 175 : 162; i < 269; i += 5 + Math.floor(random() * 4)) {
      const radius = 7 + random() * 9
      const p = route[i].clone().addScaledVector(right[i], sign * (radius * 1.23 + 10 + random() * 4))
      tower(p.x, p.z, radius, 15 + 29 * random(), 0.21 * random())
    }
  }
  bake()

  const center = route[213], axis = right[213]
  for (const side of [-1, 1]) {
    const p = center.clone().addScaledVector(axis, side * 21)
    tower(p.x, p.z, 10, side < 0 ? 31 : 24)
  }
  // Closed, uneven cross-sections span the opening with a scalloped underside.
  grid(14, 32, (i, j) => {
    const a = i * Math.PI / 7, u = (j - 16) / 16
    const span = 22 * u
    const thickness = 1 + u * u * 1.3 + 0.12 * Math.sin(a * 3 + j)
    const along = 4.2 * Math.cos(a) * thickness
    const y = 17.5 - u * u * 5 + 3.6 * Math.sin(a) * thickness + 0.7 * Math.sin(j * 0.53)
    return [center.x + span * axis.x + along * axis.z, y, center.z + span * axis.z - along * axis.x,
      span / 13, (y + along * 0.3) / 7, 0xc26842, 1.1 + Math.sin(a) * 0.36]
  })
  bake('Split Mountain')
  return outcrops
}
