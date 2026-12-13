// Distances are in metres. The runner stays near z = 0 in the renderer.
export const LANE = 2.8
export const LANES = [-1, 0, 1]

export function randomStream(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let n = Math.imul(state ^ (state >>> 15), state | 1)
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296
  }
}

export class Course {
  constructor(seed) {
    this.random = randomStream(seed)
    this.rows = []
    this.lakes = []
    this.recent = []
    this.cursor = 22
    this.nextLake = this.integer(120, 155)
    this.nextCoffee = this.integer(58, 80)
    this.lastClear = 0
    this.serial = 0
    this.extend(0)
  }

  integer(min, max) {
    return min + Math.floor(this.random() * (max - min + 1))
  }

  pick(list) {
    return list[this.integer(0, list.length - 1)]
  }

  inWater(distance) {
    return this.lakes.some(lake => distance >= lake.start && distance < lake.end)
  }

  addRow(at, items) {
    this.rows.push({ at, items: items.map(item => ({ ...item, id: ++this.serial, at })) })
  }

  addLake() {
    const start = this.nextLake
    const end = start + this.integer(60, 96)
    this.lakes.push({ start, end })
    let side = this.pick([-1, 1])
    for (let at = start + this.integer(17, 21); at < end - 6; at += this.integer(18, 28)) {
      this.addRow(at, [{ type: 'mangrove', lane: side }])
      if (this.random() < 0.78) side *= -1
    }
    this.cursor = end + this.integer(16, 22)
    this.nextLake = end + this.integer(145, 235)
    this.nextCoffee = Math.max(this.nextCoffee, end + this.integer(25, 50))
    this.lastClear = 0
  }

  landRow() {
    const at = this.cursor
    const coffee = at >= this.nextCoffee
    const first = !this.serial
    let items, signature, clear
    // Choose a reachable opening before dressing the other two lanes.
    for (let tryIndex = 0; tryIndex < 24; tryIndex++) {
      clear = this.pick(LANES.filter(lane => Math.abs(lane - this.lastClear) <= 1))
      const other = LANES.filter(lane => lane !== clear)
      const lane = this.pick(other)
      const spare = other.find(value => value !== lane)
      const type = first ? 'rock' : this.pick(['rock', 'rock', 'banana', 'banana', 'cacao', 'cacao', 'hunter'])
      items = [{ type, lane }]
      if (type === 'banana') items[0].ambush = this.random() < 0.72
      if (type === 'cacao') {
        const neighbours = LANES.filter(value => Math.abs(lane - value) === 1)
        if (this.random() < 0.78) items[0].dropLane = this.pick(neighbours)
      }
      if (coffee) {
        items.push({ type: 'coffee', lane: clear })
        if (items[0].dropLane === clear) delete items[0].dropLane
      } else if (!first && this.random() < 0.42 && type !== 'hunter' && items[0].dropLane !== clear) {
        items.push({ type: type === 'rock' && this.random() < 0.4 ? 'banana' : 'rock', lane: spare })
      }
      signature = items.map(item => item.type + item.lane).sort().join('/')
      if (!this.recent.includes(signature)) break
    }
    this.lastClear = clear
    this.recent.push(signature)
    if (this.recent.length > 6) this.recent.shift()
    this.addRow(at, items)
    if (coffee) this.nextCoffee = at + this.integer(82, 124)
    this.cursor += this.integer(16, 23)
  }

  extend(distance) {
    while (this.cursor < distance + 125) {
      if (this.cursor > this.nextLake - 12) this.addLake()
      else this.landRow()
    }
    while (this.rows.length && this.rows[0].at < distance - 16) this.rows.shift()
    while (this.lakes.length && this.lakes[0].end < distance - 32) this.lakes.shift()
  }
}
