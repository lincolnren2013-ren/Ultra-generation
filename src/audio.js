export function createAudio() {
  let ctx = null
  let noise = null
  let muted = localStorage.getItem('ug-mute') === '1'
  let master = 0.8

  function context() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return null
      ctx = new AC()
      const len = ctx.sampleRate * 0.5
      noise = ctx.createBuffer(1, len, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended') ctx.resume()
    return ctx
  }

  function envGain(duration, peak) {
    const audio = context()
    if (!audio || muted) return null
    const gain = audio.createGain()
    gain.connect(audio.destination)
    const now = audio.currentTime
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak * master), now + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    return { audio, gain, now }
  }

  function burst(duration, type, freq, peak, q = 0.8) {
    const node = envGain(duration, peak)
    if (!node) return
    const src = node.audio.createBufferSource()
    src.buffer = noise
    const filter = node.audio.createBiquadFilter()
    filter.type = type
    filter.frequency.value = freq
    filter.Q.value = q
    src.connect(filter)
    filter.connect(node.gain)
    src.start(node.now)
    src.stop(node.now + duration + 0.02)
  }

  function tone(freq, duration, peak, type = 'sine') {
    const node = envGain(duration, peak)
    if (!node) return
    const osc = node.audio.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(freq, node.now)
    osc.connect(node.gain)
    osc.start(node.now)
    osc.stop(node.now + duration + 0.02)
  }

  return {
    unlock() { context() },
    get muted() { return muted },
    toggle() {
      muted = !muted
      localStorage.setItem('ug-mute', muted ? '1' : '0')
      return muted
    },
    ui() { tone(520, 0.06, 0.05, 'triangle') },
    shot(kind) {
      if (kind === 'shot') burst(0.16, 'lowpass', 420, 0.42, 0.6)
      else if (kind === 'dmr') {
        burst(0.09, 'highpass', 1400, 0.22, 0.7)
        tone(180, 0.08, 0.08, 'square')
      } else if (kind === 'heavy') {
        burst(0.14, 'lowpass', 240, 0.36, 0.5)
        tone(90, 0.08, 0.06, 'square')
      } else if (kind === 'side') burst(0.05, 'bandpass', 1600, 0.12, 0.8)
      else if (kind === 'rifle' || kind === 'ar') burst(0.07, 'bandpass', 900, 0.2, 0.9)
      else burst(0.045, 'highpass', 2000, 0.14, 0.6)
    },
    hit(head) { tone(head ? 1400 : 980, 0.05, 0.07, 'square') },
    hurt() { burst(0.12, 'lowpass', 180, 0.28, 0.5) },
    kill() {
      tone(440, 0.1, 0.06, 'triangle')
      setTimeout(() => tone(660, 0.12, 0.05, 'triangle'), 70)
    },
    pickup() {
      tone(520, 0.08, 0.05, 'sine')
      setTimeout(() => tone(780, 0.1, 0.05, 'sine'), 60)
    },
    ability() { burst(0.18, 'bandpass', 700, 0.16, 0.4) },
    super() { tone(196, 0.22, 0.08, 'sawtooth') },
    melee() { burst(0.08, 'lowpass', 300, 0.2, 0.4) },
    dry() { tone(140, 0.04, 0.04, 'square') },
    announce() { tone(660, 0.12, 0.05, 'triangle') },
  }
}
