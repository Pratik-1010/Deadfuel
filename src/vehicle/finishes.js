import { CanvasTexture, MeshStandardMaterial, SRGBColorSpace } from 'three'
import { chrome, rust } from './metal.js'

export const paints = [
  { name: 'Ember', body: '#485056', accent: '#ed6323' },
  { name: 'Glacier', body: '#2589a6', accent: '#e2f4eb' },
  { name: 'Outlaw', body: '#b42124', accent: '#26252a' },
  { name: 'Hornet', body: '#efab23', accent: '#242226' },
]

function paint(canvas, base, seed, lettering = '', wear) {
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 512, 512)
  if (lettering) {
    ctx.fillStyle = '#ffdfa4'
    ctx.textAlign = 'center'
    ctx.font = '330px Anton, Impact, sans-serif'
    ctx.fillText(lettering, 256, 399, 430)
  }
  for (let i = 0; i < 90; i++) {
    const x = random() * 512
    const y = random() * 512
    const r = 25 + random() * 110
    const stain = ctx.createRadialGradient(x, y, 0, x, y, r)
    stain.addColorStop(0, i % 3 ? '#150d0c28' : '#ffdbae25')
    stain.addColorStop(1, '#48271000')
    ctx.fillStyle = stain
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  for (let i = 0; i < 11000; i++) {
    const x = random() * 512
    const y = random() * 512
    ctx.fillStyle = i % 2 ? '#150e0a42' : '#f9d6aa42'
    ctx.fillRect(x, y, 1 + random() * 3, 1 + random() * 2)
  }
  // The chip pattern is seeded, so repainting only needs to refresh the colour map.
  if (wear) {
    wear.scale(0.5, 0.5)
    wear.fillStyle = '#ff9630'
    wear.fillRect(0, 0, 512, 512)
  }
  for (let edge = 0; edge < 4; edge++) {
    for (let i = 0; i < 235; i++) {
      const x = random() * 512
      const y = random() ** 4 * 45
      const width = 2 + random() ** 3 * 38
      const height = 1 + random() * 5
      ctx.fillStyle = '#542514b0'
      ctx.fillRect(x, y, width, height)
      ctx.fillStyle = '#d4b68a9c'
      ctx.fillRect(x, y + height, width * 0.8, 1.6)
      if (wear) {
        wear.fillStyle = '#9cee08' // Rust in the chip
        wear.fillRect(x, y, width, height)
        wear.fillStyle = '#ff48ef' // Bare metal along its rim
        wear.fillRect(x, y + height, width * 0.8, 1.6)
      }
    }
    ctx.translate(512, 0)
    ctx.rotate(Math.PI / 2)
    wear?.translate(512, 0)
    wear?.rotate(Math.PI / 2)
  }
  ctx.strokeStyle = '#fce7ca88'
  for (let i = 0; i < 64; i++) {
    const x = random() * 512
    const y = random() * 512
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + random() ** 3 * 95, y - random() * 27)
    ctx.stroke()
  }
}

function finish(base, seed, lettering) {
  const canvas = document.createElement('canvas')
  const wear = document.createElement('canvas')
  wear.width = wear.height = 256
  paint(canvas, base, seed, lettering, wear.getContext('2d'))
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  const packed = new CanvasTexture(wear)
  return new MeshStandardMaterial({ map, metalness: 1, roughnessMap: packed, metalnessMap: packed, aoMap: packed })
}

export function createFinishes(raceNumber, selected = 0) {
  const armour = finish(paints[selected].body, 18)
  const ember = finish(paints[selected].accent, 82)
  const number = finish(raceNumber ? '#251e1a' : '#ae401a', 33, raceNumber ?? '07')
  const ivory = finish('#f6dbad', 51)

  // Reuse the textures so damage shading and merged geometry remain intact.
  function setPaint(index, stripes) {
    if (index !== selected) {
      const { body, accent } = paints[index]
      paint(armour.map.image, body, 18)
      paint(ember.map.image, accent, 82)
      if (!raceNumber) paint(number.map.image, index === 0 ? '#ae401a' : body, 33, '07')
      for (const material of [armour, ember, number]) material.map.needsUpdate = true
      selected = index
    }
    ivory.visible = stripes
  }

  return {
    armour, ember, ivory, number, setPaint,
    plate: raceNumber ? number : finish('#251e1a', 98, 'DEADFUEL'),
    black: new MeshStandardMaterial({ color: 0x161a1d }),
    glass: new MeshStandardMaterial({ color: 0x203641, metalness: 0.32, roughness: 0.18 }),
    steel: new MeshStandardMaterial(chrome),
    oxide: new MeshStandardMaterial(rust),
  }
}

