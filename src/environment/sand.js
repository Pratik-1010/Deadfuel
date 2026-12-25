import {
  CanvasTexture, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial,
  PlaneGeometry, RepeatWrapping, SRGBColorSpace,
} from 'three'

// The worn trail meanders past spawn, leaving room for free driving on either side.
export function trail(z) {
  return 16 * (1 - Math.cos(z / 37)) + 25 * (1 - Math.cos(z / 103))
}

function sandTexture(random) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')
  const image = ctx.createImageData(1024, 1024)
  for (let y = 0; y < 1024; y++) {
    for (let x = 0; x < 1024; x++) {
      const i = (y * 1024 + x) * 4
      const wave = Math.sin(x * Math.PI / 128) + Math.sin(x * Math.PI / 64)
      const ripple = Math.sin(y * Math.PI / 8 + wave * 1.6)
      const grain = 223 + 39 * (random() - 0.5) + 5 * ripple
      image.data[i] = image.data[i + 1] = image.data[i + 2] = grain
      image.data[i + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  for (let i = 0; i < 8000; i++) {
    const x = random() * 1024
    const y = random() * 1024
    const size = 0.6 + random() ** 4 * 3
    ctx.fillStyle = '#53302255'
    ctx.fillRect(x, y, size * 1.7, size)
    ctx.fillStyle = '#fff5ce88'
    ctx.fillRect(x + size, y - size * 0.3, size, size * 0.7)
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.wrapS = map.wrapT = RepeatWrapping
  map.anisotropy = 8
  map.repeat.set(80, 80)
  return map
}

export function addSand(scene, random) {
  const geometry = new PlaneGeometry(1600, 1600, 240, 240).rotateX(-Math.PI / 2)
  const positions = geometry.attributes.position
  const colors = []
  const color = new Color()
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i)
    const z = positions.getZ(i)
    const dune = Math.sin(x * 0.073 + Math.sin(z * 0.14)) * Math.cos(z * 0.085)
    const light = 1 + dune * 0.095 + (random() - 0.5) * 0.12
    color.setHex(0xf0aa68).multiplyScalar(light)
    colors.push(color.r, color.g, color.b)
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  const sand = new Mesh(geometry, new MeshStandardMaterial({
    map: sandTexture(random), vertexColors: true, roughness: 1,
  }))
  sand.receiveShadow = true
  scene.add(sand)

  const path = new PlaneGeometry(14, 1000, 80, 500).rotateX(-Math.PI / 2)
  const points = path.attributes.position
  const tint = []
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i)
    const z = points.getZ(i)
    points.setX(i, x + trail(z))
    const lateral = x + 0.14 * Math.sin(z * 0.63) + 0.28 * Math.sin(z * 0.15)
    const rut = Math.abs(Math.abs(lateral) - 1.08)
    const edge = Math.max(0, 1 - Math.abs(x) / 7)
    const wear = edge * (0.25 + random() * 0.45) + Math.max(0, 1 - rut * 2.7) * 0.36
    tint.push(1, 1, 1, wear)
  }
  path.setAttribute('color', new Float32BufferAttribute(tint, 4))
  const tracks = new Mesh(path, new MeshStandardMaterial({
    color: 0x9e532c, vertexColors: true, transparent: true,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }))
  tracks.receiveShadow = true
  scene.add(tracks)
}
