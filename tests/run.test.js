import test from 'node:test'
import assert from 'node:assert/strict'
import { Run, STEP, LIMIT } from '../src/run.js'
import { LANE, Course } from '../src/course.js'

function scenario(items = [], at = 8, lake = false) {
  const run = new Run(4)
  run.course.rows = []
  run.course.lakes = lake ? [{ start: 0, end: 80 }] : []
  run.course.cursor = 500
  run.course.addRow(at, items)
  run.overWater = lake
  return run
}
function advance(run, seconds, direction = 0) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) run.tick(direction)
}

test('continuous steering, fixed bounds, positive forward acceleration', () => {
  const run = scenario()
  const start = run.speed
  advance(run, 0.18, 1)
  assert.ok(run.x > 0 && run.x < LANE)
  advance(run, 1, -1)
  assert.equal(run.x, -LIMIT)
  advance(run, 2, 1)
  assert.equal(run.x, LIMIT)
  assert.ok(run.speed > start && run.speed <= 14)
})

test('water halves speed, dive protects for five seconds and recharge blocks re-entry', () => {
  const run = scenario([], 0, true)
  assert.equal(run.speed, scenario().speed / 2)
  run.action('down')
  advance(run, 5 - STEP)
  run.hit('shot')
  assert.equal(run.hearts, 3)
  run.tick()
  assert.equal(run.dive, 0)
  assert.equal(run.recovery, 5)
  advance(run, 5 - STEP)
  run.action('down')
  assert.equal(run.dive, 0)
  run.tick()
  run.action('down')
  assert.equal(run.dive, 5)
  advance(run, 0.4)
  run.action('down')
  assert.equal(run.dive, 0)
  assert.equal(run.recovery, 5)
  run.hit('shot')
  assert.equal(run.hearts, 2)
})

test('leaving the lake surfaces automatically and starts recovery', () => {
  const run = scenario([], 0, true)
  run.distance = 79.99
  run.action('down')
  run.tick()
  assert.ok(!run.swimming && !run.dive && run.recovery === 5)
})

test('trunks and rocks deflect, hunter contact costs one heart', () => {
  for (const type of ['banana', 'cacao', 'rock', 'hunter']) {
    const run = scenario([{ type, lane: 0, volley: { count: 3 } }])
    advance(run, 1.2)
    assert.ok(Math.abs(run.x) > 1)
    assert.equal(run.hearts, type === 'hunter' ? 2 : 3)
  }
})

test('either vertical arrow surfaces immediately even while wings rest', () => {
  for (const key of ['up', 'down']) {
    const run = scenario([], 0, true)
    run.rest = 4
    run.action('down')
    advance(run, 0.2)
    run.action('left')
    assert.ok(run.dive > 0)
    run.action(key)
    assert.equal(run.dive, 0)
    assert.equal(run.recovery, 5)
    assert.equal(run.flight, 0)
    run.action('down')
    assert.equal(run.dive, 0)
  }
})

test('flight lasts five seconds and is followed by five seconds of rest', () => {
  for (const lake of [false, true]) {
    const run = scenario([], 0, lake)
    run.action('up')
    advance(run, 1)
    assert.ok(run.y > 2.4 && !run.swimming)
    advance(run, 4 - STEP, 1)
    assert.ok(run.flight > 0 && run.x === LIMIT)
    run.tick()
    assert.equal(run.flight, 0)
    assert.equal(run.rest, 5)
    assert.equal(run.y, 0)
    assert.equal(run.swimming, lake)
    advance(run, 5 - STEP)
    run.action('up')
    assert.equal(run.flight, 0)
    run.tick()
    run.action('up')
    assert.equal(run.flight, 5)
  }
})

test('either vertical arrow lands early, without diving or waiting for oxygen', () => {
  for (const key of ['up', 'down']) {
    const run = scenario([], 0, true)
    run.action('down')
    run.action('up')
    run.action('up')
    assert.ok(run.flight && run.recovery)
    advance(run, 0.5)
    run.action(key)
    assert.equal(run.flight, 0)
    assert.equal(run.dive, 0)
    assert.equal(run.rest, 5)
    assert.equal(run.swimming, true)
    run.action('up')
    assert.equal(run.flight, 0)
    advance(run, 4.5)
    run.action('down')
    assert.equal(run.dive, 5)
  }
})

test('flight crosses both shores at full speed, landing on water halves speed', () => {
  const run = scenario()
  run.course.lakes = [{ start: 5, end: 16 }, { start: 22, end: 100 }]
  run.action('up')
  for (const overWater of [true, false, true]) {
    advance(run, 1)
    assert.equal(run.overWater, overWater)
    assert.equal(run.swimming, false)
    assert.equal(run.speed, run.runSpeed)
    assert.ok(run.flight > 0)
  }
  run.action('down')
  assert.equal(run.speed, run.runSpeed / 2)
  run.action('down')
  assert.equal(run.dive, 5)
})

test('flight clears rocks, hunters and shots but tree trunks still deflect', () => {
  for (const type of ['rock', 'hunter', 'banana', 'cacao']) {
    const run = scenario([{ type, lane: 0 }], 12)
    run.shots.push({ x: 0, at: 6, vx: 0, speed: 6 })
    run.action('up')
    advance(run, 1.7)
    assert.equal(run.x === 0, type === 'rock' || type === 'hunter')
    assert.equal(run.hearts, 3)
    assert.ok(run.y > 0)
  }
})

test('all three hunter types fire three separate shots at normal and maximum speed', () => {
  for (const type of ['banana', 'hunter', 'mangrove']) {
    for (const start of [0, 10000]) {
      const bank = type === 'mangrove'
      const run = scenario([{ type, lane: 1, ambush: type === 'banana' }], start + 24)
      run.distance = start
      run.course.cursor = start + 500
      run.course.lakes = bank ? [{ start, end: start + 80 }] : []
      run.overWater = bank
      const fired = []
      run.notify = type => { if (type === 'shot') fired.push(run.time) }
      if (bank) run.action('down')
      else run.action('up')
      advance(run, 4.8)
      assert.equal(fired.length, 3)
      assert.ok(fired[1] - fired[0] >= 0.3 && fired[2] - fired[1] >= 0.3)
      assert.equal(run.hearts, 3)
      assert.equal(run.shots.length, 0)
    }
  }
})

test('shots keep their trajectory, later shots target the new position', () => {
  const run = scenario([{ type: 'hunter', lane: 1 }], 17)
  run.tick()
  const first = run.shots[0]
  const vx = first.vx
  advance(run, 0.55, -1)
  assert.equal(first.vx, vx)
  assert.equal(run.shots.length, 2)
  assert.ok(run.shots[1].vx < vx)
  advance(run, 1.6, 1)
  assert.ok(run.hearts > 0)
})

test('cacao shakes before falling, coffee heals once up to three hearts', () => {
  const run = scenario([{ type: 'cacao', lane: -1, dropLane: 0 }], 15)
  advance(run, 0.8)
  const bean = run.course.rows[0].items[0]
  assert.ok(bean.warn && bean.height === 4.55)
  advance(run, 1)
  assert.ok(bean.fallen)
  assert.equal(run.hearts, 2)
  for (const at of [19, 23]) run.course.addRow(at, [{ type: 'coffee', lane: 0 }])
  advance(run, 1.3)
  assert.equal(run.hearts, 3)
  assert.equal(run.x, 0)
})

test('third hit ends the run', () => {
  const run = scenario()
  for (let i = 0; i < 3; i++) {
    run.hit('shot')
    advance(run, 1.5)
  }
  const end = run.distance
  run.tick(1)
  assert.equal(run.distance, end)
  assert.equal(run.hearts, 0)
})

test('long courses keep memory bounded, open a path and vary land patterns', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const course = new Course(seed)
    const patterns = new Set()
    const recent = []
    let last = 0
    for (let d = 0; d < 10000; d += 10) {
      course.extend(d)
      assert.ok(course.rows.length < 18 && course.lakes.length < 4)
      for (const row of course.rows) {
        if (row.at <= last) continue
        last = row.at
        assert.ok(row.items.length < 3)
        if (course.inWater(row.at)) assert.equal(row.items[0].type, 'mangrove')
        else {
          const blocked = row.items.filter(item => item.type !== 'coffee')
            .flatMap(item => [item.lane, item.dropLane])
          assert.ok([-1, 0, 1].some(lane => !blocked.includes(lane)))
          const key = row.items.map(i => i.type + i.lane).sort().join('/')
          assert.ok(!recent.includes(key), 'repeated land pattern ' + key)
          patterns.add(key)
          recent.push(key)
          if (recent.length > 6) recent.shift()
        }
      }
    }
    assert.ok(patterns.size > 25)
  }
})

test('each projectile costs exactly one heart, including rapid consecutive hits', () => {
  const run = scenario()
  run.shots = [3, 7].map(at => ({ at, x: 0, vx: 0, speed: 6 }))
  advance(run, 0.75)
  assert.equal(run.hearts, 1)
  assert.equal(run.shots.length, 0)
})

test('one coffee plant can only replace one missing heart', () => {
  const run = scenario([{ type: 'coffee', lane: 0 }], 5)
  run.hearts = 1
  advance(run, 1)
  assert.equal(run.hearts, 2)
  assert.equal(run.x, 0)
})

test('trunks at the track edges always deflect back inside', () => {
  for (const lane of [-1, 1]) {
    const run = scenario([{ type: 'cacao', lane }], 5)
    run.x = LIMIT * lane
    advance(run, 0.7)
    assert.ok(Math.abs(run.x) < LANE)
    assert.equal(run.hearts, 3)
  }
})
