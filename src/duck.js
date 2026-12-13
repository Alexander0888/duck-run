import * as T from 'three'
import { Form, place } from './forms.js'

const yellow = 0xffcc15, light = 0xffdc21, orange = 0xff7908, red = 0xf72a36

export class Duck extends T.Group {
  constructor() {
    super()
    this.turn = place(this, new T.Group())
    this.body = place(this.turn, new T.Group())
    const body = new Form()
      .soft(yellow, [0, 0.68, -0.06], [0.58, 0.53, 0.63])
      .soft(0xffee96, [0, 0.64, 0.18], [0.49, 0.445, 0.422])
      .soft(yellow, [0, 0.69, -0.61], [0.24, 0.175, 0.34], [0.44, 0, 0])
      .soft(red, [0, 1, 0], [0.595, 0.16, 0.602], [0, 0, 0.08])
      .soft(0xe41930, [0, 0.955, 0], [0.576, 0.107, 0.61], [0.07, 0, -0.12])
      .soft(0xff3342, [-0.48, 1.015, -0.26], [0.18, 0.15, 0.18])
    this.body.add(body.mesh(true))
    this.ribbons = [0, 1].map(i => {
      const tail = new Form().soft(i ? 0xd90b26 : red, [-0.32, 0, -0.31], [0.49, 0.066, 0.16], [0, -0.73, 0])
        .soft(i ? 0xf42332 : 0xff3444, [-0.64, 0.018, -0.61], [0.31, 0.063, 0.16], [0, -0.7, 0.08])
      return place(this.body, tail.mesh(true), -0.5, 1.03 - i * 0.06, -0.27)
    })
    this.head = place(this.body, new T.Group(), 0, 1.46, 0.074)
    const face = new Form()
      .soft(light, [0, 0, 0], [0.743, 0.683, 0.688])
      .soft(yellow, [-0.07, 0.639, -0.045], [0.115, 0.257, 0.11], [-0.65, 0, 0.38])
      .soft(0xffda24, [0.07, 0.653, 0.03], [0.094, 0.194, 0.11], [-0.26, 0, -0.43])
      .soft(0xef5807, [0, -0.263, 0.677], [0.352, 0.137, 0.304], [0.16, 0, 0])
      .soft(0x791c1d, [0, -0.214, 0.712], [0.347, 0.113, 0.302], [0.15, 0, 0])
      .soft(0xff6663, [0, -0.251, 0.86], [0.215, 0.049, 0.171])
      .soft(orange, [0, -0.123, 0.733], [0.406, 0.125, 0.345], [0.055, 0, 0])
      .soft(0xff9211, [0, -0.084, 0.708], [0.29, 0.115, 0.265])
    this.eyes = []
    this.wings = []
    this.feet = []
    for (const side of [-1, 1]) {
      face.soft(0xa5420c, [0.11 * side, 0.012, 0.826], [0.029, 0.012, 0.04])
      face.soft(0xff9850, [0.49 * side, -0.138, 0.488], [0.13, 0.068, 0.032], [0, side * 0.78, 0])
      const eye = new Form()
        .soft(0x261c28, [0, 0, 0], [0.106, 0.147, 0.068])
        .soft(0x614031, [0.008, -0.064, 0.043], [0.066, 0.052, 0.014])
        .soft(0xffffff, [-0.028, 0.05, 0.059], [0.04, 0.046, 0.021])
        .soft(0xffffff, [0.038, -0.028, 0.064], [0.018, 0.018, 0.012])
      const pupil = place(this.head, eye.mesh(true), side * 0.36, 0.082, 0.598)
      pupil.rotation.y = side * 0.44
      this.eyes.push(pupil)
      const wing = new Form()
        .soft(0xffd822, [0.065 * side, -0.132, -0.02], [0.173, 0.29, 0.386], [0.44, 0, 0])
        .soft(0xffdf39, [0.075 * side, -0.16, -0.24], [0.136, 0.17, 0.285], [-0.21, 0, 0])
      this.wings.push(place(this.body, wing.mesh(true), side * 0.484, 0.77, -0.03))
      const foot = new Form().rod(orange, [0, 0, 0], [0, -0.26, 0.016], 0.07)
        .soft(orange, [0, -0.29, 0.096], [0.175, 0.08, 0.229])
      for (let toe = -1; toe <= 1; toe++) {
        foot.soft(orange, [toe * 0.125, -0.289, 0.221], [0.087, 0.073, 0.174], [0, toe * 0.24, 0])
      }
      this.feet.push(place(this.turn, foot.mesh(true), side * 0.24, 0.367, 0))
    }
    this.head.add(face.mesh(true))
  }

  pose(time, run, home) {
    const wet = !home && run.swimming
    const flying = !home && run.flight > 0
    const phase = time * (home ? 4.6 : wet ? 5.8 : flying ? 18 : 15 + run.speed * 0.5)
    const stride = Math.sin(phase)
    const lean = home ? 0 : run.vx * 0.019
    this.turn.rotation.y = home ? 0.32 + 0.05 * Math.sin(time * 1.35) : Math.PI - lean * 1.8
    this.turn.rotation.z = lean + (home ? 0.055 : 0.033) * stride + run.bounce * 1.5
    this.body.position.y = flying ? -0.065 * Math.cos(phase) : Math.abs(stride) * (home ? 0.052 : wet ? 0.045 : 0.095)
    this.body.rotation.x = home ? 0 : wet ? 0.065 : flying ? 0.39 + 0.034 * stride : 0.13
    this.head.rotation.set(home ? -0.058 : -0.082, home ? -0.14 : 0.05 * stride, home ? -0.086 + 0.045 * stride : 0.026 * stride)
    const blink = (time + 0.75) % 3.7
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1
      this.eyes[i].scale.y = blink < 0.14 ? 0.1 + 0.9 * Math.abs(blink / 0.07 - 1) : 1
      this.wings[i].scale.set(1, flying ? 1.95 : 1, flying ? 1.32 : 1)
      this.wings[i].rotation.z = side * (flying ? 1.47 + stride * 0.84 :
        home ? 1.06 + Math.sin(time * 5.6) * 0.2 : wet ? 0.35 : 0.52 + side * stride * 0.28)
      this.wings[i].rotation.x = flying ? -0.32 : wet ? side * stride * 0.8 : 0.1
      this.feet[i].rotation.x = flying ? 1.3 : wet ? 1.06 + side * stride * 0.3 :
        side * (home ? 0.78 * Math.sin(time * 2.3 + 1.25) : 0.99 * stride)
      this.ribbons[i].rotation.set(0.28 + 0.24 * Math.sin(phase * 0.8 + i), home ? -0.3 + i * 0.34 : 0.2 + i * 0.46, i * 0.45)
    }
  }
}
