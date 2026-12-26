import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three'

// Pole first. All four cars face north (-Z) on the flat starting straight.
export const GRID = [
  { x: -3, z: -11 }, { x: 2.6, z: -9 },
  { x: -3, z: -2 }, { x: 2.6, z: 0 },
]

export function addGrid(scene) {
  // One transparent decal covers the four slots. Draw in metres, north at the top.
  const canvas = document.createElement('canvas')
  canvas.width = 12 * 64
  canvas.height = 20 * 64
  const ctx = canvas.getContext('2d')
  ctx.scale(64, 64)
  ctx.translate(6, 15)
  ctx.font = '1.9px Anton, Impact, sans-serif'
  ctx.textAlign = 'center'
  GRID.forEach(({ x, z }, i) => {
    ctx.fillStyle = '#4e2819'
    for (const side of [-1, 1]) {
      for (let j = 0; j < 45; j++) {
        ctx.fillRect(x + side * 1.07 - 0.2, z - 2 + j * 0.15, 0.4, 0.08)
      }
    }
    // Scratched into the sand behind the bumper.
    ctx.fillText(String(i + 1).padStart(2, '0'), x, z + 4.52)
  })
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const grid = new Mesh(new PlaneGeometry(12, 20), new MeshBasicMaterial({
    map, transparent: true, opacity: 0.53, depthWrite: false,
  }))
  grid.rotation.x = -Math.PI / 2
  grid.position.set(0, 0.014, -5)
  grid.renderOrder = 0.3
  scene.add(grid)
}
