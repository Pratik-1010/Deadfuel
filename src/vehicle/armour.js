// All finishes use chassis coordinates so adjacent panels buckle together.
export function createArmour({ geometry, material }, limits) {
  const { position, normal } = geometry.attributes
  const original = position.array.slice()
  const normals = normal.array.slice()
  const paint = material.color.clone()

  return health => {
    const limit = limits.find(stage => health <= stage.health)
    geometry.setDrawRange(0, limit?.vertices ?? position.count)
    const damage = 1 - health / 100
    material.color.copy(paint).multiplyScalar(1 - damage * 0.88)
    for (let i = 0; i < original.length; i += 3) {
      const x = original[i]
      const y = original[i + 1]
      const z = original[i + 2]
      const crush = damage * Math.max(0, Math.abs(z) - 1.45)
      const corner = z > 0 ? 0.5 - x * 0.32 : 0.5 + x * 0.32
      position.setXYZ(i / 3,
        x * (1 - crush * 0.09),
        y + crush * (0.10 * Math.sin(5 * x) - 0.16 * corner),
        z - Math.sign(z) * crush * corner * 0.39)
    }
    position.needsUpdate = true
    if (damage) geometry.computeVertexNormals()
    else {
      normal.array.set(normals)
      normal.needsUpdate = true
    }
  }
}
