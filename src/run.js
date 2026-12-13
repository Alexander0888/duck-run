import { Course, LANE } from './course.js'

export const LIMIT = 3.8
export const STEP = 1 / 120
export const DIVE_SECONDS = 5
export const RECOVER_SECONDS = 5
export const FLIGHT_SECONDS = 5
export const REST_SECONDS = 5
const FLIGHT_HEIGHT = 2.65
export const SHOTS_PER_ENCOUNTER = 3
export const radius = { rock: 1.18, banana: 0.92, cacao: 1.05, hunter: 0.91 }
export const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value))
const approachZero = value => value < STEP + 1e-8 ? 0 : value - STEP

export class Run {
  constructor(seed, notify = () => {}) {
    this.course = new Course(seed)
    this.notify = notify
    this.distance = this.time = this.x = this.vx = 0
    this.dive = this.recovery = this.flash = this.bounce = 0
    this.flight = this.rest = 0
    this.overWater = false
    this.hearts = 3
    this.shots = []
  }

  get swimming() {
    return this.overWater && !this.flight
  }

  get runSpeed() {
    return 9 + 5 * (1 - Math.exp(-this.distance / 680))
  }

  get speed() {
    return this.runSpeed * (this.swimming ? 0.5 : 1)
  }

  get y() {
    // Count takeoff and the automatic descent inside the five-second limit.
    const t = Math.min(1, (FLIGHT_SECONDS - this.flight) / 0.27, this.flight / 0.22)
    return FLIGHT_HEIGHT * t * t * (3 - 2 * t)
  }

  action(key) {
    if (!this.hearts || (key !== 'up' && key !== 'down')) return
    // Exiting either mode always wins over starting a different one.
    if (this.dive) return this.surface()
    if (this.flight) return this.land()
    if (key === 'up' && !this.rest) {
      this.flight = FLIGHT_SECONDS
      this.notify('takeoff')
    } else if (key === 'down' && this.swimming && !this.recovery) {
      this.dive = DIVE_SECONDS
      this.notify('dive')
    }
  }

  land() {
    this.flight = 0
    this.rest = REST_SECONDS
    this.notify(this.overWater ? 'water' : 'land')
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
  }

  tick(direction = 0) {
    if (!this.hearts) return
    this.time += STEP
    this.flash = approachZero(this.flash)
    this.recovery = approachZero(this.recovery)
    this.rest = approachZero(this.rest)
    this.distance += this.speed * STEP
    this.course.extend(this.distance)
    const wet = this.course.inWater(this.distance)
    if (wet !== this.overWater) {
      this.overWater = wet
      if (!this.flight) this.notify(wet ? 'water' : 'shore')
    }
    if (this.flight) {
      this.flight = approachZero(this.flight)
      if (!this.flight) this.land()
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
        const fliesOver = (item.type === 'rock' && this.y > 0.94) ||
          (item.type === 'hunter' && this.y > 2.4)
        if (ahead > -0.35 && !fliesOver && Math.abs(dx) < (radius[item.type] || 0)) {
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
    if (ahead < 0.65) return
    if (!item.volley) {
      const sight = bank ? Math.max(12.5, this.speed * 1.4) : Math.max(17, this.speed * 1.8)
      if (ahead > sight || (bank && !this.overWater)) return
      // Keep all three shots inside this encounter, even at the maximum pace.
      const interval = Math.min(bank ? 0.58 : 0.48, (ahead - 3.5) / (2 * this.runSpeed))
      item.volley = { start: this.time, count: 0, interval: Math.max(0.15, interval) }
    }
    const volley = item.volley
    if (volley.count >= SHOTS_PER_ENCOUNTER || this.time < volley.start + volley.count * volley.interval) return
    volley.count++
    // Each shot aims once. Moving after launch still lets the duck dodge it.
    const x = hunterX(item)
    const speed = bank ? 5 : 6
    const at = item.at - 0.65
    const t = (at - this.distance) / (this.speed + speed)
    this.shots.push({ x, at, speed, vx: (this.x - x) / Math.max(0.1, t), bank })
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
