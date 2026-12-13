import * as T from 'three'
import { Form, place } from './forms.js'
import { randomStream } from './course.js'

const tau = Math.PI * 2
const green = [0x1b9b49, 0x65bc23, 0x329a27, 0x90d42d, 0x56ba29, 0x1bb149]
const leaves = [0x087d55, 0x1da642, 0x80d824, 0x28ba56, 0x19ae86]
const wood = [0xa45e32, 0xce8140, 0xc77337, 0xaf612b]
const pastel = [0xff3756, 0xffb211, 0xff6843, 0xfff9d8]

// Curved blades with a raised spine and small notches in the palm fronds.
export function blade(form, origin, angle, length, width, rise, sag, color, split = false) {
  const [x, y, z] = origin
  const dx = Math.cos(angle), dz = Math.sin(angle)
  const n = split ? 20 : 6
  function vertex(t, side, cut) {
    const w = Math.sin(Math.PI * t ** 1.18) * width * side * (cut ? 0.21 : 1)
    const d = length * t - Math.abs(w) * 0.29
    return [x + d * dx - dz * w, y + rise * t - sag * t * t - Math.abs(w) * 0.45, z + d * dz + dx * w]
  }
  for (const side of [-1, 1]) {
    const shade = new T.Color(color).multiplyScalar(side === 1 ? 0.83 : 1.06)
    let a = origin, b = origin
    for (let i = 1; i <= n; i++) {
      const c = vertex(i / n, 0)
      const d = vertex(i / n, side, split && i > 3 && i % 4 === (side > 0 ? 0 : 2))
      form.triangle(a, b, c, shade)
      form.triangle(c, b, d, shade)
      a = c
      b = d
    }
  }
}

export function flower(form, x, y, z, size, color = 0xff4662) {
  for (let n = 0; n < 5; n++) {
    const a = n * tau / 5
    form.ball(color, [x + Math.cos(a) * size * 0.55, y + Math.sin(a) * size * 0.46, z - Math.sin(a) * size * 0.27],
      [size * 0.39, size * 0.61, size * 0.18], [-0.53, 0, a - Math.PI / 2])
  }
  form.ball(0xffd632, [x, y + size * 0.08, z + size * 0.15], [size * 0.36, size * 0.35, size * 0.24])
}

export function bush(f, x, y, z, s, seed, blooms = false) {
  const rng = randomStream(seed)
  for (let n = 0; n < 11; n++) {
    const l = (0.45 + rng() * 0.73) * s
    blade(f, [x, y, z], n * 2.4 + rng() * 0.5, l, (0.12 + rng() * 0.21) * s,
      (1.25 + rng()) * s, (0.69 + rng() * 0.46) * s, leaves[(seed + n) % leaves.length])
  }
  if (blooms) {
    flower(f, x + 0.14 * s, y + 0.85 * s, z + 0.46 * s, 0.31 * s, pastel[seed % 4])
    flower(f, x - 0.38 * s, y + 0.58 * s, z + 0.57 * s, 0.23 * s, pastel[(seed + 1) % 4])
  }
}

export function palm(banana = false, seed = 1) {
  const f = new Form()
  const rng = randomStream(seed)
  const h = banana ? 3.32 : 6.9
  const tilt = banana ? 0.16 : 1.24 + rng() * 1.1
  const layers = banana ? 8 : 15
  let prev = [0, -0.1, 0]
  for (let i = 1; i <= layers; i++) {
    const p = i / layers
    const next = [tilt * p ** 1.62, h * p, Math.sin(p * 4) * 0.2]
    const r = (banana ? 0.41 : 0.48) * (1.08 - p * 0.49)
    f.rod(banana ? (i % 2 ? 0xa5ad31 : 0x89a321) : wood[i % 4], prev, next, r, r * 0.88)
    prev = next
  }
  for (let i = 0; i < 13; i++) {
    const high = i > 7
    const l = (0.94 + rng() * 0.28) * (high ? 0.64 : 1) * (banana ? 2.0 : 3.9)
    blade(f, prev, i * 2.4 + seed, l, l * (banana ? 0.26 : 0.162),
      l * (high ? 1.65 : 0.91 + 0.12 * rng()), l * (high ? 1.03 : 1.29), green[(i + seed) % green.length], true)
  }
  if (banana) {
    for (let i = 0; i < 3; i++) {
      for (let k = -2; k <= 2; k++) {
        const x = tilt + 0.3 + k * 0.13
        const z = 0.53 - 0.055 * k * k
        f.ball(i === 2 ? 0xffb400 : 0xffda12, [x, h - 0.32 - i * 0.27, z],
          [0.082, 0.224, 0.096], [0.48, 0, k * -0.28])
      }
    }
    bush(f, 0, 0, 0, 0.62, seed)
  } else {
    for (let i = 0; i < 6; i++) {
      f.ball(i % 2 ? 0x935127 : 0x764126, [tilt + Math.cos(i * 1.047) * 0.42, h - 0.28 - 0.19 * (i % 2),
        prev[2] + Math.sin(i * 1.047) * 0.42], [0.34, 0.4, 0.32])
    }
  }
  return f.mesh()
}

export function pod(f, x, y, z, scale, color) {
  for (let i = 0; i < 7; i++) {
    const a = i * tau / 7
    f.ball(i % 2 ? color : new T.Color(color).multiplyScalar(0.74),
      [x + Math.cos(a) * 0.156 * scale, y, z + Math.sin(a) * 0.156 * scale],
      [0.145 * scale, 0.55 * scale, 0.145 * scale])
  }
  f.rod(0x584525, [x, y + scale * 0.44, z], [x + scale * 0.07, y + scale * 0.74, z], 0.052 * scale)
  return f
}

export function cacao() {
  const f = new Form()
  f.rod(0x85412b, [0, -0.04, 0], [-0.14, 2.6, 0], 0.64, 0.38)
  f.rod(0x9e5432, [-0.14, 2.53, 0], [0, 5.6, 0], 0.4, 0.23)
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8
    const x = Math.cos(a), z = Math.sin(a)
    f.rod(0x85412b, [0, 0.95, 0], [x * 0.92, 0.03, z * 0.92], 0.28, 0.1)
    f.rod(0x864129, [0, 2.9 + i % 2, 0], [2.86 * x, 5.25, 2.86 * z], 0.26, 0.11)
    f.cloud([0x166832, 0x237e2d, 0x438f27, 0x58ac29][i % 4],
      [2.25 * x, 5.96 + (i % 2) * 0.25, 2.25 * z], [1.98, 1.04, 1.8])
    f.cloud(green[(i + 2) % 6], [1.48 * x, 6.91, 1.44 * z], [1.86, 1.27, 1.76])
    if (i % 2) pod(f, x * 2.53, 4.78, z * 2.53, 0.83, 0xe56b17)
  }
  f.cloud(0x8cc82c, [0, 7.46, 0], [2.17, 1.16, 2.07])
  pod(f, -0.44, 2.1, 0.34, 0.92, 0xe9731f)
  pod(f, 0.35, 2.55, 0.26, 0.76, 0xffab10)
  return f.mesh()
}

export function coffee() {
  const f = new Form().rod(0x6c382a, [0, 0, 0], [0, 2.02, 0], 0.18, 0.09)
  for (let n = 0; n < 7; n++) {
    const a = n * 2.4
    const x = Math.cos(a) * 0.67, z = Math.sin(a) * 0.67, y = 0.78 + n * 0.19
    f.rod(0x744427, [0, y - 0.23, 0], [x, y, z], 0.072)
    f.cloud(n % 2 ? 0x1c9939 : 0x118841, [x * 0.71, y + 0.25, z * 0.71], [0.63, 0.44, 0.62])
    for (let k = -1; k <= 1; k++) {
      const dir = a + k * 0.67
      blade(f, [x, y + 0.31, z], dir, 0.69, 0.206, 0.49, 0.76, 0x8ecf22)
      f.ball(k === 0 ? 0xc41434 : 0xf92234, [x + 0.23 * Math.cos(dir), y - 0.02, z + 0.23 * Math.sin(dir)],
        [0.132, 0.151, 0.13])
    }
  }
  return f.mesh()
}

// Keep the crowns outside the camera's line of sight at either edge of the lake.
export const MANGROVE_OFFSET = 6.8

export function mangrove() {
  const f = new Form()
  for (let i = 0; i < 8; i++) {
    const x = Math.cos(i * 2.4), z = Math.sin(i * 2.4)
    f.rod(0x753d25, [x * 2.22, -0.28, z * 1.45], [x * 0.83, 1.12, z * 0.83], 0.09, 0.17)
    f.rod(0x864632, [x * 0.83, 1.12, z * 0.83], [0, 1.74, 0], 0.16, 0.194)
    f.cloud(i % 3 ? 0x187e43 : 0x4baa30, [x, 2.34, z], [1.2, 0.73, 1.18])
  }
  f.rod(0x6e4232, [0, 1.47, 0], [-0.24, 3, 0], 0.32, 0.27)
  f.cloud(0x65b628, [0, 2.98, 0], [1.48, 0.96, 1.43])
  return f.mesh()
}

export function boulder() {
  return new Form().rock(0x747783, [0, 0.37, 0], [0.98, 0.76, 0.84], [0.1, -0.22, 0.32])
    .rock(0x99959a, [-0.6, 0.15, 0.41], [0.46, 0.48, 0.5])
    .rock(0x877f82, [0.68, 0.17, 0.43], [0.48, 0.38, 0.39])
    .rock(0x81b62a, [-0.13, 0.94, -0.09], [0.68, 0.23, 0.63], [0, 0, 0.17]).mesh()
}

export function fish() {
  const f = new Form().ball(0xff721c, [0, 0, 0], [0.45, 0.24, 0.174])
    .ball(0xfff7dc, [0.14, 0, 0], [0.074, 0.24, 0.179])
    .ball(0xfff7dc, [-0.19, 0, 0], [0.062, 0.225, 0.159])
  for (const side of [-1, 1]) {
    f.ball(0xffb809, [-0.47, 0.08 * side, 0], [0.18, 0.106, 0.054], [0, 0, side * -0.56])
    f.ball(0x271828, [0.31, 0.035, side * 0.129], [0.043, 0.053, 0.032])
  }
  return f.mesh()
}

// Stylised safari character with a brightly coloured toy popper.
export function hunter() {
  const f = new Form()
  for (const side of [-1, 1]) {
    f.ball(0x47342d, [side * 0.216, 0.15, 0.086], [0.224, 0.17, 0.29])
    f.rod(0x556638, [side * 0.205, 0.21, 0], [side * 0.17, 0.76, 0], 0.167, 0.213)
    f.rod(0x999447, [side * 0.39, 1.26, 0], [side * 0.18, 1.12, 0.47], 0.166, 0.15)
    f.ball(0xe79153, [side * 0.18, 1.13, 0.48], [0.137, 0.15, 0.142])
  }
  f.ball(0x828638, [0, 0.99, 0], [0.49, 0.56, 0.38])
    .rod(0x533528, [0, 0.66, 0], [0, 0.79, 0], 0.45)
    .ball(0x743821, [0, 1.63, -0.03], [0.46, 0.46, 0.433])
    .ball(0xf7a869, [0, 1.77, 0.014], [0.445, 0.44, 0.42])
    .ball(0xe6a537, [0, 2.04, 0], [0.669, 0.084, 0.593])
    .ball(0xffcb58, [0, 2.094, 0], [0.456, 0.36, 0.455])
    .rod(0xa65a22, [0, 2.07, 0], [0, 2.17, 0], 0.469)
  for (const side of [-1, 1]) {
    f.ball(0x302429, [side * 0.17, 1.83, 0.396], [0.051, 0.077, 0.04])
    f.ball(0x632c17, [side * 0.159, 1.94, 0.381], [0.113, 0.036, 0.036], [0, 0, side * 0.31])
    f.ball(0x633721, [side * 0.14, 1.59, 0.401], [0.193, 0.091, 0.089], [0, 0, -side * 0.32])
  }
  f.ball(0xef854e, [0, 1.703, 0.447], [0.133, 0.112, 0.12])
    .rod(0x404f62, [0, 1.14, 0.4], [0, 1.13, 0.92], 0.161)
    .rod(0xff5116, [0, 1.13, 0.85], [0, 1.13, 1.02], 0.215)
    .ball(0x2e2333, [0, 1.13, 1.018], [0.141, 0.14, 0.01])
  return f.mesh()
}
