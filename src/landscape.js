import * as T from 'three'
import { Form, place, shadow } from './forms.js'
import { blade, bush, fish, mangrove, MANGROVE_OFFSET, palm } from './jungle.js'
import { randomStream } from './course.js'

const PI = Math.PI

function sky(scene) {
  const skyDome = new T.Mesh(new T.SphereGeometry(165, 40, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        vec3 col=mix(vec3(.95,1.,.8),vec3(.23,.86,1.),smoothstep(-.05,.16,d.y));
        col=mix(col,vec3(.03,.405,1.),smoothstep(.04,.55,d.y));
        col+=vec3(1.,.66,.17)*.52*pow(max(0.,dot(d,normalize(vec3(-.42,.26,-1.)))),32.);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  }))
  skyDome.renderOrder = -2
  scene.add(skyDome)
  const rng = randomStream(13423)
  const clouds = new Form()
  const hills = new Form()
  for (let n = -5; n <= 5; n++) {
    const x = n * 14 + rng() * 7
    const y = 9 + rng() * 11
    for (let k = 0; k < 7; k++) {
      clouds.ball(k % 2 ? 0xf7fffc : 0xffffff, [x + k * 2.1, y + rng() * 2, -77],
        [4.85, 1.7 + rng() * 2.9, 3])
    }
  }
  for (let n = -12; n <= 12; n++) {
    const x = n * 5.7 + (n < 0 ? -12 : 12)
    const h = 4 + rng() * 10
    const z = -66 + rng() * 15 + Math.abs(x) * 0.42
    hills.cloud(0x21a497, [x, -2.3, z - 14], [9, h * 1.37, 10])
    hills.cloud(n % 2 ? 0x138568 : 0x35a650, [x, -1.1, z], [7.8, h * 0.8, 7.38])
    for (let i = 0; i < 5; i++) {
      hills.cloud(i % 2 ? 0x52bf40 : 0x128350, [x + rng() * 6, 0.5, z + 7], [3.3, 1.75 + rng() * 3, 3.2])
    }
  }
  const cloudMesh = clouds.mesh()
  cloudMesh.material = new T.MeshBasicMaterial({ vertexColors: true, fog: false })
  cloudMesh.castShadow = false
  hills.cloud(0x2ca493, [0, -1, -86], [17, 9, 8])
  const hillsMesh = hills.mesh()
  hillsMesh.castShadow = false
  scene.add(cloudMesh, hillsMesh)
  return cloudMesh
}

function ocean() {
  const water = new T.Mesh(new T.PlaneGeometry(180, 140), new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: { time: { value: 0 }, offset: { value: 0 }, deep: { value: 0 } },
    vertexShader: `
      varying vec3 p;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 p;
      uniform float time,offset,deep;
      void main(){
        vec2 q=vec2(p.x,p.z-offset);
        float a=sin(q.x*2.8+q.y*1.3+time)+sin(q.y*6.+q.x*1.2-time*1.6);
        float b=sin(q.y*9.-q.x*2.+time+.68*a)+sin(q.y*3.-time+q.x*.7);
        float glint=smoothstep(1.71,1.94,b)*smoothstep(-.1,1.5,a);
        float foam=smoothstep(1.84,1.94,a)*smoothstep(.24,1.,b);
        vec3 blue=mix(vec3(.012,.47,.88),vec3(.025,.861,.694),.42+.19*a+.08*b);
        blue=mix(blue,vec3(.55,.962,.985),clamp((-p.z-9.)*.027,0.,.85));
        blue+=vec3(.85)*glint+.58*foam;
        gl_FragColor=vec4(blue,mix(.67,.24,deep));
        #include <colorspace_fragment>
      }`,
  }))
  water.rotation.x = -PI / 2
  water.position.set(0, -0.04, -29)
  water.renderOrder = 1
  return water
}

function sand(seed, halfWidth = 4.38) {
  const rng = randomStream(seed)
  const f = new Form()
  const colors = [0xf2ad59, 0xffcb75, 0xffd783, 0xffd783, 0xffcb75, 0xf2ad59]
  const lines = [-1, -0.94, -0.6, 0.6, 0.94, 1]
  const points = lines.map(x => halfWidth * x)
  const geometry = new T.PlaneGeometry(1, 10, 5, 1).rotateX(-PI / 2)
  const shades = []
  for (let j = 0; j < 12; j++) {
    geometry.attributes.position.setX(j, points[j % 6])
    shades.push(...new T.Color(colors[j % 6]).toArray())
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  const base = new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true }))
  base.receiveShadow = true
  for (let i = 0; i < 130; i++) {
    const x = (rng() * 2 - 1) * (halfWidth - 0.08)
    const z = (rng() * 2 - 1) * 4.95
    const w = rng() ** 3 * 0.123 + 0.021
    const color = rng() < 0.6 ? 0xf9b95e : 0xffeb9e
    f.rock(color, [x, 0.004, z], [w * 1.55, 0.006, w * 0.77], [0, rng(), 0])
  }
  const speckles = f.mesh()
  speckles.castShadow = false
  base.add(speckles)
  return base
}

function banks(seed) {
  const group = new T.Group()
  const rng = randomStream(61 * seed + 51)
  const f = new Form()
  for (const side of [-1, 1]) {
    f.box(0x8dcf29, [side * 7.46, -0.32, 0], [6.35, 0.83, 10.005])
    for (let k = 0; k < 11; k++) {
      const z = -5 + k + rng() * 0.55
      const x = side * (4.56 + rng() * 0.29)
      f.rock(k % 2 ? 0x91ca2c : 0xb1dc32, [x, 0.028, z], [0.5 + rng() * 0.42, 0.17 + rng() * 0.13, 1.11])
      if (k % 3 === 0) {
        f.rock(k % 2 ? 0x968d73 : 0x8e8876, [x, 0.13, z], [0.4, 0.325, 0.45])
        bush(f, x, 0.07, z + 0.43, 0.55 + rng() * 0.45, k + seed, k % 2 === 0)
      } else {
        for (let i = 0; i < 4; i++) {
          blade(f, [x, 0.1, z], i * 1.7, 0.44, 0.078, 0.6 + rng() * 0.45, 0.52, 0x6bbb25)
        }
      }
      f.cloud(k % 3 ? 0x218f36 : 0x6eb823, [side * (7.1 + rng() * 2), 0.65, z],
        [1.35 + rng(), 1.1 + rng(), 1.8])
      if (k % 3 === 2) bush(f, side * (5.6 + rng()), 0, z, 1.68, seed + k, k === 5)
    }
  }
  group.add(f.mesh())
  return group
}

function island(palms) {
  const island = new T.Group()
  const f = new Form()
  place(island, sand(44, 3.9), 0, 0, 2.1)
  f.box(0xc79049, [0, -0.23, -2.79], [7.8, 0.47, 0.19])
  // A footbridge leads away from the starting island.
  for (let i = 0; i < 27; i++) {
    const z = -3.15 - i * 0.67
    f.box(i % 2 ? 0xcc8648 : 0xe09950, [0, 0.005, z], [3.39, 0.13, 0.636], [0, Math.sin(i) * 0.017, 0])
    if (i % 4 === 0) {
      for (const side of [-1, 1]) {
        const x = side * 1.66
        f.rod(0x895132, [x, -0.22, z], [x, 0.84, z], 0.101)
        f.rod(0xffd080, [x, 0.54, z], [x, 0.68, z], 0.116)
        f.rod(0x81522c, [x, 0.61, z], [x, 0.46, z - 1.34], 0.038)
        f.rod(0x81522c, [x, 0.46, z - 1.34], [x, 0.61, z - 2.68], 0.038)
      }
    }
  }
  const rng = randomStream(123)
  for (const side of [-1, 1]) {
    for (let k = 0; k < 14; k++) {
      const x = 3.68 + rng() * 0.61, z = -2.6 + k * 0.49
      f.cloud(k % 2 ? 0x77c924 : 0x9dd633, [x * side, -0.14, z], [1.34, 0.57, 1.16])
      const w = 2.66 + rng() * 0.65
      f.rock(k % 3 ? 0x8f9084 : 0xbbb29c, [w * side, 0.025, z], [0.29, 0.17, 0.33])
      bush(f, (w + 0.37) * side, 0.14, z, 0.6 + rng() * 0.98, k + (side + 2) * 5, k % 3 === 0)
    }
    for (let k = 0; k < 8; k++) {
      const x = (6.4 + k * 3.65) * side, z = -19 + rng() * 10
      f.cloud(0x76c62d, [x, -0.24, z], [3.7, 1.14, 3.87])
      f.cloud(k % 2 ? 0x159b41 : 0x61bd24, [x + 1.1, 1.15, z - 1], [2.8, 1.76, 2.86])
      const tree = place(island, palms[k % 3].clone(), x, 0.56, z, 0.71 + rng() * 0.85)
      tree.rotation.y = (side > 0 ? PI : 0) + rng() * 1.84 - 0.8
    }
    const tree = place(island, palms[side + 1].clone(), side * 4.21, 0.05, -1.87, 0.635)
    tree.rotation.y = side > 0 ? PI - 0.13 : 0.3
    bush(f, side * 2.67, 0, -1.91, 1.02, side + 5, true)
    bush(f, side * 2.39, -0.08, 2.03, 1.27, side + 7, true)
    for (let i = 0; i < 16; i++) {
      const x = side * (1.76 + rng() * 1.6), z = -2.45 + rng() * 5.2
      f.rock(i % 2 ? 0xe59652 : 0xffebab, [x, 0, z], [0.1, 0.044, 0.073])
    }
  }
  island.add(f.mesh())
  return island
}

export class Landscape {
  constructor(scene) {
    this.clouds = sky(scene)
    this.water = ocean()
    scene.add(this.water)
    const bed = new T.Mesh(new T.PlaneGeometry(185, 146), new T.MeshBasicMaterial({color: 0x008db7}))
    bed.rotation.x = -Math.PI / 2
    bed.position.set(0, -2.85, -30)
    scene.add(bed)
    const palms = [palm(false, 2), palm(false, 4), palm(false, 9)]
    this.island = island(palms)
    this.course = new T.Group()
    scene.add(this.island, this.course)
    this.fish = []
    const nemo = fish()
    for (let i = 0; i < 24; i++) this.fish.push(place(this.course, nemo.clone(), 0, -0.41, 0, 0.7 + (i % 4) * 0.14))
    const roots = mangrove()
    this.trees = []
    this.banks = []
    this.sand = []
    const floor = [sand(3), sand(11), sand(24)]
    const edges = [banks(1), banks(2), banks(3)]
    for (let i = 0; i < 12; i++) {
      const trees = new T.Group()
      for (const side of [-1, 1]) {
        const rng = randomStream(i * 15 + side)
        for (let n = 0; n < 2; n++) {
          const tree = place(trees, palms[(i + n) % 3].clone(), side * (5.4 + n * 2.7 + rng()), 0, n * 5 + rng() * 3.5 - 4, 0.82 + rng() * 0.55)
          tree.rotation.y = (side > 0 ? PI : 0) + rng() * 2.1 - 1
        }
      }
      const swamps = new T.Group()
      for (const side of [-1, 1]) {
        for (let n = 0; n < 3; n++) {
          place(swamps, roots.clone(), side * (MANGROVE_OFFSET + (i + n) % 2), 0, n * 3.4 - 3.6, 0.88 + n * 0.12)
        }
      }
      this.trees.push({ trees, swamps })
      this.course.add(trees, swamps)
      this.banks.push(place(this.course, edges[i % 3].clone()))
      this.sand.push(place(this.course, floor[i % 3].clone()))
    }
    
    this.heroShade = shadow(this.island, 0, 0, 2.5, 1.54, 0.48)
  }

  draw(run, time, home, depth) {
    const d = home ? 0 : run.distance
    this.island.visible = home
    this.course.visible = !home
    this.clouds.position.x = 2 * Math.sin(time * 0.12)
    this.water.material.uniforms.offset.value = d % (2000 * Math.PI)
    this.water.material.uniforms.time.value = time
    this.water.material.uniforms.deep.value = depth
    if (home) return
    for (let i = 0; i < this.banks.length; i++) {
      const start = Math.floor((d - 10) / 10) * 10 + 10 * i
      const j = ((start / 10) % 12 + 12) % 12
      const wet = run.course.inWater(start + 5)
      const z = d - start - 5
      this.banks[j].position.z = z
      const { trees, swamps } = this.trees[j]
      trees.position.z = swamps.position.z = z
      trees.visible = !wet
      swamps.visible = wet
      let from = start, to = start + 10
      for (const lake of run.course.lakes) {
        if (lake.start < to && lake.end > from) {
          if (lake.start > from) to = lake.start
          else from = Math.max(from, lake.end)
        }
      }
      // Clear the bank behind the camera line when diving at the water's edge.
      if (run.swimming && to <= d && depth > 0) to = Math.min(to, d - 4.6 * depth)
      if (to > from) {
        const tile = this.sand[j]
        tile.visible = true
        tile.position.z = d - (from + to) / 2
        tile.scale.z = (to - from) / 10
      } else this.sand[j].visible = false
    }
    for (const [i, fish] of this.fish.entries()) {
      const at = Math.floor((d - 4 - i * 2.5) / 60 + 1) * 60 + i * 2.5
      fish.visible = run.course.inWater(at)
      if (!fish.visible) continue
      const dir = i % 2 ? 1 : -1
      fish.position.set(dir * (((time * 1.24 + i * 13.3) % 9.6) - 4.8), -0.36 - 0.17 * (i % 3),
        d - at + Math.sin(i + time * 1.7) * 0.34)
      fish.rotation.y = (dir === 1 ? 0 : PI) + Math.sin(time * 6 + i) * 0.29
    }
  }
}
