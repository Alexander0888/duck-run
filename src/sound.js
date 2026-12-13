// Original mallet tune, bird calls, rustling leaves and game sounds.
// Start the audio graph only from a user gesture.
const bars = [
  [72, 76, 79, 81, 79, 0, 76, 0],
  [74, 76, 0, 72, 0, 67, 69, 71],
  [72, 0, 76, 79, 81, 0, 84, 81],
  [79, 0, 74, 76, 0, 0, 0, 0],
  [69, 72, 76, 0, 79, 76, 0, 72],
  [71, 74, 0, 79, 0, 83, 81, 79],
  [76, 0, 79, 81, 84, 0, 81, 76],
  [74, 0, 71, 74, 72, 0, 0, 0]
]
const bass = [48, 43, 41, 43, 45, 43, 41, 43]
const hz = n => 440 * 2 ** ((n - 69) / 12)
const beat = 60 / 114 / 2

export class AudioTrack {
  open() {
    if (!window.AudioContext) return false
    if (!this.context) {
      const ctx = this.context = new AudioContext()
      this.main = ctx.createGain()
      this.main.gain.value = 0.36
      this.main.connect(ctx.destination)
      this.filter = ctx.createBiquadFilter()
      this.filter.frequency.value = 9500
      this.filter.connect(this.main)
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    if (this.context.state === 'suspended') this.context.resume().catch(() => {})
    return true
  }

  note(freq, duration, volume, offset = 0, end = freq, type = 'sine') {
    const ctx = this.context
    const t = ctx.currentTime + offset
    const tone = ctx.createOscillator()
    tone.type = type
    tone.frequency.setValueAtTime(freq, t)
    tone.frequency.exponentialRampToValueAtTime(end, t + duration)
    this.envelope(tone, t, duration, volume)
  }

  envelope(source, t, duration, volume) {
    const amp = this.context.createGain()
    source.connect(amp)
    amp.connect(this.filter)
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(volume, t + 0.009)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    source.start(t)
    source.stop(t + duration + 0.005)
  }

  rustle(freq, duration, volume, offset = 0) {
    const ctx = this.context
    const noise = ctx.createBufferSource()
    noise.buffer = this.noise
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = freq
    band.Q.value = 0.75
    const gain = ctx.createGain()
    const t = ctx.currentTime + offset
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume, t + Math.min(0.14, duration * 0.17))
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    noise.connect(band).connect(gain).connect(this.filter)
    noise.start(t)
    noise.stop(t + duration)
  }

  active(on) {
    clearInterval(this.timer)
    if (this.context) {
      this.main.gain.setTargetAtTime(on ? 0.36 : 0, this.context.currentTime, 0.025)
      this.filter.frequency.setTargetAtTime(9500, this.context.currentTime, 0.1)
    }
    if (!on || !this.open()) return
    this.next = this.context.currentTime + 0.24
    this.index = 0
    this.timer = setInterval(() => this.schedule(), 72)
  }

  schedule() {
    const now = this.context.currentTime
    if (this.next < now) this.next = now
    while (this.next < now + 0.19) {
      const bar = Math.floor(this.index / 8) % bars.length
      const i = this.index % 8
      const dt = this.next - now + (i % 2 ? 0.026 : 0)
      const pitch = bars[bar][i]
      if (pitch) {
        this.note(hz(pitch), 0.43, 0.115, dt)
        this.note(hz(pitch) * 3.01, 0.12, 0.027, dt)
      }
      if (i === 0 || i === 3 || i === 6) {
        this.note(hz(bass[bar] + (i === 3 ? 7 : 0)), 0.46, 0.113, dt, hz(bass[bar] + (i === 3 ? 7 : 0)), 'triangle')
      }
      if (i % 4 === 0) this.note(147, 0.17, 0.172, dt, 53)
      if (i % 2) this.rustle(6600, 0.118, 0.035, dt)
      if (i === 2 || i === 6) this.note(372, 0.081, 0.055, dt, 175)
      if (i === 0) this.rustle(1700, 1.95, 0.028, dt)
      if (i === 4 && bar % 3 === 1) {
        const f = 1470 + Math.random() * 380
        for (let k = 0; k < 3; k++) {
          this.note(f + 210 * k, 0.136, 0.047, dt + k * 0.158, f * (k === 2 ? 0.71 : 1.68))
        }
      }
      this.next += beat
      this.index++
    }
  }

  play(type) {
    if (!this.open()) return
    const ctx = this.context
    if (type === 'toggle' || type === 'over') this.main.gain.setTargetAtTime(0.36, ctx.currentTime, 0.015)
    switch (type) {
      case 'start': case 'toggle': case 'coffee': case 'over': {
        const notes = { start: [67, 72, 76], toggle: [76, 79], coffee: [79, 84, 88, 91], over: [76, 72, 67, 60] }
        notes[type].forEach((n, i) => this.note(hz(n), 0.49, 0.24, (type === 'over' ? 0.15 : 0.075) * i))
        break
      }
      case 'takeoff':
        this.note(310, 0.28, 0.18, 0, 1030, 'triangle')
        this.rustle(980, 0.28, 0.105)
        this.rustle(1250, 0.28, 0.075, 0.22)
        break
      case 'land': this.rustle(480, 0.13, 0.13); break
      case 'bump': this.note(205, 0.25, 0.25, 0, 72, 'triangle'); break
      case 'rustle': this.rustle(2300, 0.38, 0.1); break
      case 'shot': this.note(495, 0.25, 0.2, 0, 91, 'triangle'); this.rustle(610, 0.17, 0.14); break
      case 'hit': this.note(310, 0.4, 0.205, 0, 64, 'triangle'); this.rustle(840, 0.25, 0.2); break
      case 'dive': case 'surface': case 'water': case 'shore':
        this.filter.frequency.setTargetAtTime(type === 'dive' ? 640 : 9500, ctx.currentTime, 0.12)
        this.rustle(1200, 0.59, 0.22)
        for (let i = 0; i < 6; i++) this.note(240 + i * 46, 0.144, 0.101, i * 0.046, 680 + i * 94)
        break
    }
  }
}
