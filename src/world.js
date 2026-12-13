import * as T from 'three'
import { Form, place, shadow } from './forms.js'
import { Landscape } from './landscape.js'
import { Duck } from './duck.js'
import { LANE } from './course.js'
import { clamp, hunterX } from './run.js'
import { boulder, cacao, coffee, hunter, mangrove, MANGROVE_OFFSET, palm, pod } from './jungle.js'

function heart() {
  const path = new T.Shape()
  path.moveTo(0, 0.23)
  path.bezierCurveTo(-0.18, 0.54, -0.54, 0.32, -0.41, -0.02)
  path.bezierCurveTo(-0.37, -0.16, -0.16, -0.31, 0, -0.45)
  path.bezierCurveTo(0.16, -0.31, 0.37, -0.16, 0.41, -0.02)
  path.bezierCurveTo(0.54, 0.32, 0.18, 0.54, 0, 0.23)
  return new T.Mesh(new T.ExtrudeGeometry(path, { depth: 0.1, bevelSize: 0.06, bevelThickness: 0.07, bevelSegments: 3 }),
    new T.MeshStandardMaterial({ color: 0xff1649, emissive: 0xb90018, roughness: 0.36 }))
}

function obstacles() {
  const rock = boulder(), banana = palm(true), bean = pod(new Form(), 0, 0, 0, 1.15, 0xff6513).mesh()
  const plant = coffee(), tree = cacao(), man = hunter(), roots = mangrove()
  const boost = heart()
  const projectile = new Form().ball(0xff381d, [0, 0, 0], [0.24, 0.24, 0.24])
    .ball(0xffd821, [0, 0, 0.114], [0.17, 0.17, 0.167])
    .rod(0xff7420, [0, 0, -0.12], [0, 0, -1.34], 0.145, 0.02).mesh()
  projectile.material = new T.MeshBasicMaterial({ vertexColors: true })
  return { rock, banana, cacao: tree, coffee: plant, hunter: man, mangrove: roots, bean, heart: boost, projectile }
}

class Actors {
  constructor(scene) {
    this.scene = scene
    this.pool = {}
    this.models = obstacles()
    this.models.shade = shadow(new T.Group(), 0, 0, 2.85, 2.21)
  }
  add(kind, x, y, z, scale = 1) {
    const group = this.pool[kind] ??= { children: [], count: 0 }
    const i = group.count++
    if (i === group.children.length) {
      group.children.push(place(this.scene, this.models[kind].clone()))
    }
    const model = group.children[i]
    model.visible = true
    model.position.set(x, y, z)
    model.scale.setScalar(scale)
    return model
  }
  draw(run, time, home) {
    for (const pool of Object.values(this.pool)) pool.count = 0
    if (!home) {
      for (const row of run.course.rows) {
        const z = run.distance - row.at
        if (z < -65 || z > 3.6) continue
        const scale = clamp((3.6 - z) / 2.4, 0, 1)
        for (const item of row.items) {
          const { type, lane, collected, dropLane, volley } = item
          const bank = type === 'mangrove'
          const x = lane * (bank ? MANGROVE_OFFSET : LANE)
          if (!collected) {
            if (!bank) this.add('shade', x, 0.024, z, scale)
            const thing = this.add(type, x, 0, z, scale)
            if (type === 'hunter') thing.rotation.y = Math.atan2(run.x - x, Math.max(2, -z))
            if (type === 'coffee') {
              const bonus = this.add('heart', x, 3.12 + Math.cos(time * 3) * 0.16, z, scale)
              bonus.rotation.y = Math.sin(time * 2.1) * 0.67
            }
            if (type === 'rock') thing.rotation.y = item.id * 2.15
          }
          if (dropLane !== undefined && !item.fallen) {
            const shake = item.warn && item.height > 4.46 ? Math.sin(time * 45) : 0
            const pod = this.add('bean', dropLane * LANE + shake * 0.15, item.height ?? 4.55, z, 1.12)
            pod.rotation.z = shake * 0.32
          }
          if ((item.ambush || bank) && volley) {
            const age = time - volley.start
            const amount = Math.min(1, age * 9) * clamp((-z - 1.2) * 0.67, 0, 1)
            if (amount > 0) {
              const xx = T.MathUtils.lerp(x, hunterX(item), amount)
              const ambush = this.add('hunter', xx, Math.sin(amount * Math.PI) * 0.32, z - 0.74 + amount * 1.08, scale * Math.min(1, amount * 3))
              ambush.rotation.y = Math.atan2(run.x - xx, Math.max(1, -z))
            }
          }
        }
      }
      for (const shot of run.shots) {
        const bullet = this.add('projectile', shot.x, shot.bank ? 0.59 : 0.87, run.distance - shot.at)
        bullet.rotation.y = Math.atan2(shot.vx, shot.speed)
      }
    }
    for (const { children, count } of Object.values(this.pool)) {
      for (let i = count; i < children.length; i++) children[i].visible = false
    }
  }
}

export class World {
  constructor(canvas) {
    const renderer = this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    const scene = this.scene = new T.Scene()
    scene.background = new T.Color(0x83e3ff)
    scene.fog = new T.Fog(0xb7eff4, 16, 80)
    this.camera = new T.PerspectiveCamera(54, 1, 0.08, 210)
    const sun = new T.DirectionalLight(0xfff0ca, 2.12)
    sun.position.set(-8, 14, 5)
    sun.target.position.set(0, 0, -4)
    sun.castShadow = true
    const size = 13
    Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.1, far: 46 })
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.bias = -0.00038
    sun.shadow.normalBias = 0.033
    sun.shadow.radius = 2.6
    scene.add(sun, sun.target, new T.HemisphereLight(0xfffffe, 0xffdab9, 1.76))
    const rim = new T.DirectionalLight(0xfff6c8, 1.2)
    rim.position.set(4, 5, -8)
    scene.add(rim)
    this.landscape = new Landscape(scene)
    this.duck = place(scene, new Duck())
    this.shade = shadow(scene, 0, 0, 1.78, 1.62)
    this.actors = new Actors(scene)
    this.depth = this.camX = this.altitude = 0
    this.dust = []
    const grain = new Form().cloud(0xffffff, [0, 0, 0], [1, 1, 1]).mesh()
    grain.castShadow = false
    for (let i = 0; i < 32; i++) this.dust.push(place(scene, grain.clone()))
    this.resize()
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight
    this.camera.aspect = w / h
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(2350000 / (w * h))))
    this.renderer.setSize(w, h, false)
  }

  draw(run, time, dt, home) {
    const camera = this.camera
    const portrait = clamp((1.32 - camera.aspect) / 0.83, 0, 1)
    this.depth = run.swimming ? T.MathUtils.damp(this.depth, run.dive ? 1 : 0, 14, dt) : 0
    this.altitude = home ? 0 : T.MathUtils.damp(this.altitude, run.y, 24, dt)
    this.camX = home ? 0 : T.MathUtils.damp(this.camX, run.x * (0.33 + portrait * 0.35), 9, dt)
    const depth = home ? 0 : this.depth
    if (home) {
      camera.position.set(0, 2.12, 6.54 + portrait * 0.66)
      camera.rotation.x = -0.082 + portrait * 0.008
      camera.fov = 47
    } else {
      camera.position.set(this.camX, 4.56 + portrait * 0.93 + this.altitude * 0.55 - depth * 1.34, 7.49 + portrait * 2.26)
      camera.rotation.x = -0.285 + portrait * 0.073 - this.altitude * 0.014
      camera.fov = 54 + portrait * 10
    }
    camera.updateProjectionMatrix()
    const wet = !home && run.swimming
    this.duck.position.set(home ? 0 : run.x, this.altitude - (wet ? 0.55 : 0) - depth * 1.67, 0)
    const s = home ? 1 : 0.763 + portrait * 0.104
    this.duck.scale.setScalar(s)
    this.duck.visible = home || !run.hearts || !run.flash || Math.cos(run.flash * 31) < 0.72
    this.duck.pose(time, run, home)
    this.shade.visible = !home && !wet
    this.shade.position.x = run.x
    this.shade.material.opacity = 0.41 - this.altitude * 0.07
    this.landscape.draw(run, time, home, depth)
    this.actors.draw(run, time, home)
    this.dust.forEach((m, i) => {
      m.visible = !home && !run.flight && (wet || i < 13)
      if (!m.visible) return
      const q = (time * (wet ? 1.4 : 2.5) + i * 0.31235) % 1
      const side = i % 2 ? -1 : 1
      m.position.set(run.x + side * (0.26 + q * (wet ? 0.92 : 0.45)),
        (wet ? 0.015 : 0.055) + Math.sin(q * Math.PI) * (0.105 + 0.09 * Math.cos(i)) - (1 - q) * depth,
        0.11 + q * (wet ? 1.87 : 1.19))
      const size = (1 - q) * (wet ? 0.096 : 0.064) + 0.013
      m.scale.set(size, size, wet && !depth ? size * 1.87 : size)
    })
    this.renderer.render(this.scene, camera)
  }
}
