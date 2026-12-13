import './style.css'
import { World } from './world.js'
import { Run, STEP, RECOVER_SECONDS, DIVE_SECONDS, FLIGHT_SECONDS, REST_SECONDS } from './run.js'
import { AudioTrack } from './sound.js'

const $ = selector => document.querySelector(selector)
const all = selector => document.querySelectorAll(selector)
const storage = {
  get(key, fallback) {
    try { return localStorage.getItem('duck-run-' + key) ?? fallback } catch { return fallback }
  },
  set(key, value) {
    try { localStorage.setItem('duck-run-' + key, String(value)) } catch { /* Private browsing */ }
  }
}

let world
try {
  world = new World($('#world'))
} catch (error) {
  $('#error').hidden = false
  throw error
}

const audio = new AudioTrack()
let muted = storage.get('mute', 'no') === 'yes'
let best = Number(storage.get('record', 0))
let mode = 'home', run = new Run(0), accumulator = 0, idleTime = 0
let last = performance.now(), lastMetre = -1
const held = new Map()
const up = $('[data-action="up"]'), down = $('[data-action="down"]')
const oxygenMeter = $('#oxygen')
const flightMeter = $('#flight')
const distances = metres => Math.floor(metres).toLocaleString('ru-RU') + ' м'

function record() {
  all('.best').forEach(label => { label.textContent = distances(best) })
}
function soundIcon() {
  $('#sound use').setAttribute('href', muted ? '#mute' : '#volume')
  $('#sound').setAttribute('aria-label', muted ? 'Включить звук' : 'Выключить звук')
}
function enter(next) {
  mode = document.body.dataset.mode = next
  held.clear()
  accumulator = 0
  last = performance.now()
  all('.pressed').forEach(button => button.classList.remove('pressed'))
  $('#overlay').hidden = mode === 'playing' || mode === 'home'
  $('#guide').hidden = mode !== 'guide'
  $('#result').hidden = mode === 'guide'
  $('#popup').className = ''
  $('#popup').textContent = ''
  $('#wash').className = ''
  flightMeter.hidden = oxygenMeter.hidden = true
  audio.active(mode === 'playing' && !muted)
  if (mode === 'paused' || mode === 'over') {
    $('#resultTitle').textContent = mode === 'paused' ? 'Пауза' : 'Забег окончен'
    $('.meters').textContent = distances(run.distance)
    $('#again').textContent = mode === 'paused' ? 'Продолжить' : 'Ещё раз'
    $('#again').focus({ preventScroll: true })
  }
  if (mode === 'guide') {
    render(0)
    $('#gotIt').focus({ preventScroll: true })
  }
  if (mode === 'playing') updateHUD()
  if (mode === 'home') {
    run = new Run(0)
    world.camX = world.depth = 0
  }
}

function animate(el, css) {
  el.classList.remove(css)
  void el.offsetWidth
  el.classList.add(css)
}

function onEvent(type, arg) {
  if (!muted && type !== 'over') audio.play(type)
  if (type === 'hit') animate($('#wash'), 'hit')
  if (type === 'coffee' && arg) {
    $('#popup').textContent = '+1 жизнь'
    animate($('#popup'), 'pop')
  }
  if (type === 'over') {
    enter('over')
    if (!muted) audio.play('over')
  }
}

function start() {
  run = new Run(crypto.getRandomValues(new Uint32Array(1))[0], onEvent)
  world.camX = world.depth = 0
  lastMetre = -1
  enter('playing')
  if (!muted) audio.play('start')
}

function showMeter(meter, label, seconds, limit, recovering) {
  meter.classList.toggle('cooldown', recovering)
  meter.querySelector('span').textContent = label
  const fraction = seconds / limit
  meter.querySelector('i').style.width = (recovering ? 1 - fraction : fraction) * 100 + '%'
  meter.querySelector('b').textContent = String(Math.ceil(seconds * 10) / 10).replace('.', ',') + ' с'
}

function updateHUD() {
  const metres = Math.floor(run.distance)
  if (metres !== lastMetre) {
    $('#distance').textContent = distances(metres)
    lastMetre = metres
    if (metres > best) {
      best = metres
      record()
      storage.set('record', best)
    }
  }
  all('#health svg').forEach((el, index) => el.classList.toggle('lost', index >= run.hearts))
  $('#health').setAttribute('aria-label', 'Осталось жизней ' + run.hearts)
  // An active dive or flight can be cancelled even while the other ability rests.
  up.disabled = !run.dive && run.rest > 0
  down.disabled = !run.flight && (!run.swimming || run.recovery > 0)
  up.ariaLabel = run.dive ? 'Всплыть' : run.flight ? 'Завершить полёт' : 'Взлететь'
  down.ariaLabel = run.flight ? 'Сесть' : run.dive ? 'Завершить нырок' : 'Нырнуть'
  up.classList.toggle('exit-mode', !!run.dive)
  down.classList.toggle('exit-mode', !!run.flight)
  flightMeter.hidden = !run.flight && !run.rest
  oxygenMeter.hidden = !run.swimming && !(run.overWater && run.recovery)
  $('#wash').classList.toggle('deep', !!run.dive)
  if (run.flight) showMeter(flightMeter, '↓ Сесть', run.flight, FLIGHT_SECONDS, false)
  else if (run.rest) showMeter(flightMeter, 'Отдых', run.rest, REST_SECONDS, true)
  if (!oxygenMeter.hidden) {
    if (run.recovery) showMeter(oxygenMeter, 'Вдох', run.recovery, RECOVER_SECONDS, true)
    else showMeter(oxygenMeter, run.dive ? '↑ Всплыть' : '↓ Нырнуть', run.dive || DIVE_SECONDS, DIVE_SECONDS, false)
  }
}

$('#start').onclick = start
$('#again').onclick = () => mode === 'paused' ? enter('playing') : start()
$('#pauseButton').onclick = () => enter('paused')
$('#exit').onclick = $('#gotIt').onclick = () => enter('home')
$('#help').onclick = () => enter('guide')
$('#sound').onclick = () => {
  muted = !muted
  storage.set('mute', muted ? 'yes' : 'no')
  soundIcon()
  audio.active(mode === 'playing' && !muted)
  if (!muted) audio.play('toggle')
}

const keys = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'up' }
function press(id, action) {
  if (mode !== 'playing') return
  if (action === 'left' || action === 'right') held.set(id, action)
  else run.action(action)
}
window.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey) return
  const action = keys[event.code]
  if (action) event.preventDefault()
  if (event.repeat) return
  if (action) press(event.code, action)
  if (event.code === 'Escape' || event.code === 'KeyP') {
    if (mode === 'playing') enter('paused')
    else if (mode === 'paused') enter('playing')
    else if (mode === 'guide') enter('home')
  }
  if (event.code === 'Space' || event.code === 'Enter') {
    if (event.target.closest('button') && event.target.matches(':focus-visible')) return
    event.preventDefault()
    if (mode === 'home' || mode === 'over') start()
    else if (mode === 'paused') enter('playing')
    else if (mode === 'playing') run.action('up')
  }
})
window.addEventListener('keyup', event => held.delete(event.code))
for (const btn of all('[data-action]')) {
  btn.onpointerdown = event => {
    event.preventDefault()
    btn.setPointerCapture(event.pointerId)
    btn.classList.add('pressed')
    press(event.pointerId, btn.dataset.action)
  }
  btn.onlostpointercapture = btn.onpointercancel = btn.onpointerup = event => {
    held.delete(event.pointerId)
    btn.classList.remove('pressed')
  }
  btn.oncontextmenu = event => event.preventDefault()
}
function autoPause() { if (mode === 'playing') enter('paused') }
window.addEventListener('blur', autoPause)
document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause() })
window.addEventListener('resize', () => { world.resize(); render(0) })

function render(dt) {
  const home = mode === 'home' || mode === 'guide'
  world.draw(run, home ? idleTime : run.time, dt, home)
}

function frame(now) {
  const dt = Math.min(0.15, Math.max(0, (now - last) / 1000))
  last = now
  if (mode === 'playing') {
    accumulator += dt
    const actions = Array.from(held.values())
    const direction = Number(actions.includes('right')) - Number(actions.includes('left'))
    while (accumulator >= STEP && mode === 'playing') {
      accumulator -= STEP
      run.tick(direction)
    }
    if (mode === 'playing') updateHUD()
    render(dt)
  } else if (mode === 'home') {
    idleTime += dt
    render(dt)
  }
  requestAnimationFrame(frame)
}

record()
soundIcon()
requestAnimationFrame(frame)
