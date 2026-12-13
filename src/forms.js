import * as T from 'three'

const sphere = new T.SphereGeometry(1, 12, 8)
const smooth = new T.SphereGeometry(1, 32, 22)
const stone = new T.DodecahedronGeometry(1, 0)
const clump = new T.IcosahedronGeometry(1, 1)
const box = new T.BoxGeometry(1, 1, 1)
const cylinder = new T.CylinderGeometry(1, 1, 1, 9)
const axisY = new T.Vector3(0, 1, 0)
const qa = new T.Quaternion()
const matrix = new T.Matrix4()
const normalMatrix = new T.Matrix3()
const point = new T.Vector3()
const normal = new T.Vector3()
const tint = new T.Color()
const paint = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
const polish = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 })

// Bake the static pieces of each object into a single vertex-coloured mesh.
export class Form {
  positions = []
  normals = []
  colors = []

  shape(geo, color, pos, size, rotation) {
    const r = rotation?.isQuaternion ? rotation : qa.setFromEuler(new T.Euler(...(rotation || [0, 0, 0])))
    matrix.compose(new T.Vector3(...pos), r, new T.Vector3(...size))
    normalMatrix.getNormalMatrix(matrix)
    const { position, normal: ns } = geo.attributes
    tint.set(color)
    const len = geo.index?.count || position.count
    for (let i = 0; i < len; i++) {
      const j = geo.index ? geo.index.getX(i) : i
      point.fromBufferAttribute(position, j).applyMatrix4(matrix)
      normal.fromBufferAttribute(ns, j).applyNormalMatrix(normalMatrix)
      this.positions.push(point.x, point.y, point.z)
      this.normals.push(normal.x, normal.y, normal.z)
      this.colors.push(tint.r, tint.g, tint.b)
    }
    return this
  }

  ball(c, p, s, r) { return this.shape(sphere, c, p, s, r) }
  soft(c, p, s, r) { return this.shape(smooth, c, p, s, r) }
  rock(c, p, s, r) { return this.shape(stone, c, p, s, r) }
  cloud(c, p, s, r) { return this.shape(clump, c, p, s, r) }
  box(c, p, s, r) { return this.shape(box, c, p, s, r) }

  rod(c, a, b, width, endWidth = width) {
    const dir = new T.Vector3(...b).sub(new T.Vector3(...a))
    const length = dir.length()
    const pivot = a.map((v, i) => (v + b[i]) * 0.5)
    const rotation = new T.Quaternion().setFromUnitVectors(axisY, dir.normalize())
    const geo = width === endWidth ? cylinder : new T.CylinderGeometry(endWidth / width, 1, 1, 9)
    return this.shape(geo, c, pivot, [width, length, width], rotation)
  }

  triangle(a, b, c, color) {
    normal.subVectors(new T.Vector3(...b), new T.Vector3(...a))
      .cross(point.subVectors(new T.Vector3(...c), new T.Vector3(...a))).normalize()
    tint.set(color)
    for (const v of [a, b, c]) {
      this.positions.push(...v)
      this.normals.push(normal.x, normal.y, normal.z)
      this.colors.push(tint.r, tint.g, tint.b)
    }
  }

  mesh(glossy = false) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    const mesh = new T.Mesh(geometry, glossy ? polish : paint)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}

export function place(parent, child, x = 0, y = 0, z = 0, scale = 1) {
  child.position.set(x, y, z)
  child.scale.setScalar(scale)
  parent.add(child)
  return child
}

let shade
export function shadow(parent, x, z, w, d, opacity = 0.38) {
  if (!shade) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, '#fff')
    gradient.addColorStop(0.55, '#ffffffa0')
    gradient.addColorStop(1, '#ffffff00')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
    shade = new T.CanvasTexture(canvas)
  }
  const mat = new T.MeshBasicMaterial({ color: 0x533325, map: shade, transparent: true, opacity, depthWrite: false })
  const mesh = new T.Mesh(new T.PlaneGeometry(w, d), mat)
  mesh.rotation.x = -Math.PI / 2
  return place(parent, mesh, x, 0.022, z)
}
