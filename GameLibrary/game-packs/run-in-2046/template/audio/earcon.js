// Small stereo glass-and-air sounds. Pitch and direction follow the transition.
export function interfaceSound(ctx, output = ctx.destination) {
  const bus = ctx.createGain(),
    lowpass = ctx.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.frequency.value = 4100
  lowpass.connect(bus).connect(output)
  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.41), ctx.sampleRate)
  let samples = noise.getChannelData(0),
    seed = 2941
  for (let i = 0; i < samples.length; i++) samples[i] = (seed = (seed * 16807) % 2147483647) / 1073741824 - 1
  function chime(start, f, d, amp, pan, end = f) {
    const a = ctx.createOscillator(),
      g = ctx.createGain(),
      p = ctx.createStereoPanner()
    a.frequency.setValueAtTime(f * 1.038, start)
    a.frequency.exponentialRampToValueAtTime(f, start + 0.018)
    a.frequency.exponentialRampToValueAtTime(end, start + d)
    g.gain.setValueAtTime(0.00001, start)
    g.gain.linearRampToValueAtTime(amp, start + 0.007)
    g.gain.exponentialRampToValueAtTime(0.00001, start + d)
    p.pan.value = pan
    a.connect(g).connect(p).connect(lowpass)
    a.start(start)
    a.stop(start + d + 0.01)
  }
  const pitches = {
    guide: [587, 880, 1175],
    home: [880, 587],
    pause: [660, 494, 330],
    resume: [494, 660],
    run: [294, 440, 587, 880],
    lose: [330, 277, 220],
    win: [587, 880, 1175, 1318, 1760],
    sound: [784, 1175],
    over: [987],
  }
  let last = -1
  function play(event) {
    const t = ctx.currentTime,
      keys = pitches[event]
    if (!keys || (event === 'over' && t - last < 0.158)) return
    last = t
    if (event === 'over') {
      chime(t, keys[0], 0.098, 0.014, 0.07)
      return
    }
    const dir = keys.at(-1) > keys[0] ? 1 : -1
    const d = event === 'win' ? 0.64 : 0.35
    chime(t, dir > 0 ? 189 : 157, 0.212, 0.077, 0, dir > 0 ? 81 : 62)
    keys.forEach((f, i) => {
      const at = t + i * (event === 'win' ? 0.084 : 0.049),
        p = dir * (i / (keys.length - 1) - 0.5)
      chime(at, f, d, 0.046, p)
      chime(at + 0.01, f * 2.006, d * 0.54, 0.009, -p)
      chime(at + 0.081, f * 0.501, d * 0.78, 0.013, -p)
    })
    const src = ctx.createBufferSource(),
      bp = ctx.createBiquadFilter(),
      env = ctx.createGain(),
      pan = ctx.createStereoPanner()
    src.buffer = noise
    bp.type = 'bandpass'
    bp.Q.value = 0.68
    bp.frequency.setValueAtTime(dir > 0 ? 413 : 2040, t)
    bp.frequency.exponentialRampToValueAtTime(dir > 0 ? 2940 : 298, t + 0.194)
    pan.pan.setValueAtTime(dir * -0.68, t)
    pan.pan.linearRampToValueAtTime(dir * 0.71, t + 0.251)
    env.gain.setValueAtTime(0.0001, t)
    env.gain.linearRampToValueAtTime(event === 'run' ? 0.086 : 0.042, t + 0.053)
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.26)
    src.connect(bp).connect(env).connect(pan).connect(lowpass)
    src.start(t)
    src.stop(t + 0.28)
  }
  return {
    play,
    mute(v) {
      bus.gain.setTargetAtTime(v ? 0 : 1, ctx.currentTime, 0.011)
    },
  }
}
