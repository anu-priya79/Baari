// A tiny generative "vibe" synth built on Web Audio.
// energy (0 calm → 1 lively) drives tempo, brightness and drums.
// the second value (era: 0 retro → 1 latest) drives harmony: major pentatonic → dorian with odd leaps.

const FAMILIAR = [0, 2, 4, 7, 9, 12, 14, 16]
const DISCOVERY = [0, 2, 3, 6, 7, 10, 13, 15]

class VibeSynth {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private filter!: BiquadFilterNode
  private timer: number | null = null
  private nextTime = 0
  private step = 0
  energy = 0.5
  discovery = 0.3
  playing = false
  muted = false

  private ensure() {
    if (this.ctx) return this.ctx
    const ctx = new AudioContext()
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.filter = ctx.createBiquadFilter()
    this.filter.type = 'lowpass'
    this.filter.connect(this.master)
    this.master.connect(ctx.destination)
    this.ctx = ctx
    return ctx
  }

  setVibe(energy: number, discovery: number) {
    this.energy = energy
    this.discovery = discovery
    if (this.ctx) {
      this.filter.frequency.setTargetAtTime(500 + energy * 4500, this.ctx.currentTime, 0.1)
    }
  }

  start(fadeIn = 0.4) {
    if (this.muted) return
    const ctx = this.ensure()
    if (ctx.state === 'suspended') ctx.resume()
    this.filter.frequency.value = 500 + this.energy * 4500
    this.master.gain.cancelScheduledValues(ctx.currentTime)
    this.master.gain.setTargetAtTime(0.5, ctx.currentTime, fadeIn / 3)
    if (this.playing) return
    this.playing = true
    this.nextTime = ctx.currentTime + 0.05
    this.timer = window.setInterval(() => this.schedule(), 25)
  }

  stop(fadeOut = 0.6) {
    if (!this.ctx || !this.playing) return
    const ctx = this.ctx
    this.master.gain.cancelScheduledValues(ctx.currentTime)
    this.master.gain.setTargetAtTime(0, ctx.currentTime, fadeOut / 3)
    this.playing = false
    window.setTimeout(() => {
      if (!this.playing && this.timer !== null) {
        clearInterval(this.timer)
        this.timer = null
      }
    }, fadeOut * 1000 + 100)
  }

  setMuted(m: boolean) {
    this.muted = m
    if (m) this.stop(0.2)
  }

  private schedule() {
    const ctx = this.ctx!
    const bpm = 72 + this.energy * 64
    const sixteenth = 60 / bpm / 4
    while (this.nextTime < ctx.currentTime + 0.12) {
      this.tick(this.nextTime, this.step, sixteenth)
      this.nextTime += sixteenth
      this.step = (this.step + 1) % 32
    }
  }

  private tick(t: number, s: number, len: number) {
    const e = this.energy
    const scale = this.discovery > 0.5 ? DISCOVERY : FAMILIAR
    const root = 57 // A3

    // pad chord every bar
    if (s % 16 === 0) {
      const bar = Math.floor(s / 16)
      const shift = bar === 0 ? 0 : this.discovery > 0.5 ? 3 : 5
      for (const deg of [0, 2, 4]) {
        this.note(root - 12 + shift + scale[deg], t, len * 16, 'triangle', 0.05)
      }
    }
    // melody: denser when lively
    const density = 0.18 + e * 0.5
    const rand = pseudo(s + Math.floor(this.discovery * 10) * 7)
    if ((s % 2 === 0 || e > 0.6) && rand < density) {
      const deg = Math.floor(pseudo(s * 3 + 1) * scale.length)
      this.note(root + scale[deg], t, len * (e > 0.6 ? 1.5 : 3), e > 0.5 ? 'sawtooth' : 'sine', 0.07)
    }
    // drums appear past "mellow"
    if (e > 0.35 && s % 4 === 0) this.kick(t, 0.5 + e * 0.4)
    if (e > 0.55 && s % 8 === 4) this.hat(t, 0.15, 0.12)
    if (e > 0.7 && s % 2 === 1) this.hat(t, 0.05, 0.03)
  }

  private note(midi: number, t: number, dur: number, type: OscillatorType, vol: number) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(this.filter)
    o.start(t)
    o.stop(t + dur + 0.05)
  }

  private kick(t: number, vol: number) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.setValueAtTime(140, t)
    o.frequency.exponentialRampToValueAtTime(45, t + 0.15)
    g.gain.setValueAtTime(vol * 0.5, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25)
    o.connect(g).connect(this.master)
    o.start(t)
    o.stop(t + 0.3)
  }

  private hat(t: number, dur: number, vol: number) {
    const ctx = this.ctx!
    const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = buf
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 7000
    const g = ctx.createGain()
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(hp).connect(g).connect(this.master)
    src.start(t)
  }
}

function pseudo(n: number) {
  const x = Math.sin(n * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

export const synth = new VibeSynth()
/** a second voice for hearing a song before it plays, on the host's phone only */
export const previewSynth = new VibeSynth()
