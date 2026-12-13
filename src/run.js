import { Course, LANE } from './course.js'

export const LIMIT = 3.8
export const STEP = 1 / 120
export const DIVE_SECONDS = 5
export const RECOVER_SECONDS = 5
export const radius = { rock: 1.18, banana: 0.92, cacao: 1.05, hunter: 0.91 }
export const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value))
const approachZero = value => value < STEP + 1e-8 ? 0 : value - STEP

export class Run {
  constructor(seed, notify = () => {}) {
    this.course = new Course(seed)
    this.notify = notify
    this.distance = this.time = this.x = this.y = this.vx = this.vy = 0
    this.dive = this.recovery = this.flash = this.bounce = 0
    this.swimming = false
    this.hearts = 3
    this.shots = []
  }

  get speed() {
    return (9 + 5 * (1 - Math.exp(-this.distance / 680))) * (this.swimming ? 0.5 : 1)
  }

  action(key) {
    if (!this.hearts) return
    if (key === 'up' && !this.swimming && !this.y && !this.vy) {
      this.vy = 9.15
      this.notify('jump')
    }
    if (key === 'down' && this.swimming && !this.recovery) {
      if (this.dive) this.surface()
      else {
        this.dive = DIVE_SECONDS
        this.notify('dive')
      }
    }
  }

  surface() {
    this.dive = 0
    this.recovery = RECOVER_SECONDS
    this.notify('surface')
  }

  hit(source) {
    if (this.dive || !this.hearts) return
    this.hearts--
    this.flash = 0.61
    this.notify('hit', source)
    if (!this.hearts) this.notify('over', source)
  }

  // Push away from the nearest side of a solid object, without trapping
  // the runner against the track boundary or in the adjacent trunk.
  deflect(item, items) {
    const center = item.lane * LANE
    const width = radius[item.type]
    let side = Math.sign(this.x - center) || (center > 0 ? -1 : 1)
    const blocked = x => Math.abs(x) > LIMIT || items.some(other =>
      other !== item && Math.abs(x - other.lane * LANE) < (radius[other.type] || 0))
    if (blocked(center + side * (width + 0.3))) side *= -1
    if (item.type === 'hunter' && !item.touched) {
      item.touched = true
      this.hit('hunter')
      if (!this.hearts) return
    }
    this.bounceFrom = this.x
    this.bounceTo = clamp(center + side * (width + 0.36), -LIMIT, LIMIT)
    this.bounce = 0.18
    this.vx = 0
    this.notify('bump', side)
  }

  move(direction) {
    if (this.bounce) {
      this.bounce = approachZero(this.bounce)
      this.x = this.bounceTo + (this.bounceFrom - this.bounceTo) * (this.bounce / 0.18) ** 2
    } else {
      this.vx += (direction * (this.swimming ? 6.4 : 8.6) - this.vx) * (direction ? 0.18 : 0.32)
      this.x = clamp(this.x + this.vx * STEP, -LIMIT, LIMIT)
    }
    if (this.vy || this.y) {
      this.vy -= 22 * STEP
      this.y += this.vy * STEP
      if (this.y <= 0) {
        this.y = this.vy = 0
        this.notify('land')
      }
    }
  }

  tick(direction = 0) {
    if (!this.hearts) return
    this.time += STEP
    this.flash = approachZero(this.flash)
    this.recovery = approachZero(this.recovery)
    this.distance += this.speed * STEP
    this.course.extend(this.distance)
    const wet = this.course.inWater(this.distance)
    if (wet !== this.swimming) {
      this.swimming = wet
      this.y = this.vy = 0
      this.notify(wet ? 'water' : 'shore')
    }
    if (this.dive) {
      this.dive = approachZero(this.dive)
      if (!this.dive || !wet) this.surface()
    }
    this.move(direction)
    for (const row of this.course.rows) {
      const ahead = row.at - this.distance
      if (ahead > 30) break
      if (ahead < -2.6) continue
      for (const item of row.items) {
        if (item.type === 'hunter' || item.type === 'mangrove' || item.ambush) this.hunter(item, ahead)
        if (item.dropLane !== undefined) this.cacao(item, ahead)
        if (!this.hearts) return
        if (Math.abs(ahead) > 1.08 || this.bounce) continue
        const dx = this.x - item.lane * LANE
        if (item.type === 'coffee' && !item.collected && Math.abs(dx) < 1.22 && this.y < 1.35) {
          item.collected = true
          const healed = this.hearts < 3
          if (healed) this.hearts++
          this.notify('coffee', healed)
        }
        const clearsRock = item.type === 'rock' && this.y > 0.94
        if (ahead > -0.35 && !clearsRock && Math.abs(dx) < (radius[item.type] || 0)) {
          this.deflect(item, row.items)
          if (!this.hearts) return
        }
      }
    }
    this.shots = this.shots.filter(shot => {
      shot.x += shot.vx * STEP
      shot.at -= shot.speed * STEP
      const ahead = shot.at - this.distance
      if (Math.abs(ahead) < 0.55 && Math.abs(shot.x - this.x) < 0.63 && this.y < 0.86) {
        this.hit('shot')
        return false
      }
      return ahead > -5
    })
  }

  hunter(item, ahead) {
    const bank = item.type === 'mangrove'
    // No advance warning. A projectile keeps its original course after launch.
    const sight = bank ? 12.5 : Math.max(15, this.speed * 1.25)
    if (item.fired || ahead < 0 || ahead > sight || bank && !this.swimming) return
    item.fired = this.time
    const x = hunterX(item)
    const speed = bank ? 5 : 6
    const at = item.at - 0.65
    const t = (at - this.distance) / (this.speed + speed)
    this.shots.push({ x, at, speed, vx: (this.x - x) / Math.max(0.1, t) })
    this.notify('shot')
  }

  cacao(item, ahead) {
    if (ahead > this.speed * 1.35 || item.fallen) return
    if (item.warn === undefined) {
      item.warn = this.time
      this.notify('rustle')
    }
    const elapsed = this.time - item.warn
    item.height = 4.55 - 8.4 * Math.max(0, elapsed - 0.68) ** 2
    if (item.height < 1.65 + this.y && item.height > this.y - 0.18 &&
        Math.abs(ahead) < 1.25 && Math.abs(this.x - item.dropLane * LANE) < 0.94) {
      this.hit('bean')
      item.fallen = true
    }
    if (item.height < 0) item.fallen = true
  }
}

export function hunterX(item) {
  if (item.type === 'mangrove') return item.lane * 4.05
  if (item.ambush) return item.lane * LANE + (item.lane === 1 ? -1.02 : 1.02)
  return item.lane * LANE
}
