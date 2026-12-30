// Falling leaves and petals that drift down around the hero (Bruno-style "life"
// in the scene). A fixed pool of instanced quads is recycled around the camera,
// so the cost is the same whether the island is big or small.
import * as THREE from 'three'

export function createLeaves(count = 260) {
  const geo = new THREE.PlaneGeometry(0.22, 0.14)
  geo.translate(0.05, 0, 0)
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
  const mesh = new THREE.InstancedMesh(geo, mat, count)
  mesh.frustumCulled = false
  const colors = ['#7fbf3f', '#a7d65a', '#d9b84a', '#f2a7c7', '#e57f3a', '#5f9e35'].map((c) => new THREE.Color(c))
  const leaves = []
  for (let i = 0; i < count; i++) {
    leaves.push({ p: new THREE.Vector3(), v: 0.6 + Math.random() * 0.8, phase: Math.random() * 10, spin: new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(3) })
    mesh.setColorAt(i, colors[i % colors.length])
  }
  const dummy = new THREE.Object3D()
  let seeded = false
  const reset = (l, center, top) => {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 26
    l.p.set(center.x + Math.cos(a) * r, top ? center.y + 4 + Math.random() * 10 : center.y + Math.random() * 14, center.z + Math.sin(a) * r)
  }
  return {
    mesh,
    update(t, dt, center, wind = 0.5) {
      for (let i = 0; i < count; i++) {
        const l = leaves[i]
        if (!seeded) reset(l, center, false)
        l.p.y -= l.v * dt
        l.p.x += (Math.sin(t * 1.3 + l.phase) * 0.6 + wind) * dt
        l.p.z += Math.cos(t * 1.1 + l.phase) * 0.5 * dt
        if (l.p.y < center.y - 2 || l.p.distanceToSquared(center) > 34 * 34) reset(l, center, true)
        dummy.position.copy(l.p)
        dummy.rotation.set(t * l.spin.x + l.phase, t * l.spin.y, t * l.spin.z)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      }
      seeded = true
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}
