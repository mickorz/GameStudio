// «Afterimage» — original 32-bar score. Samples are synthesized locally, once per pitch.
// The sixteenth-note clock is independent of render rate and the runner's speed.
export const tempo = 126
const pulse = 15 / tempo,
  tau = 2 * Math.PI
const bass = [38, 34, 41, 36, 38, 34, 43, 33]
const keys = [
  [53, 57, 60, 64],
  [53, 57, 62, 65],
  [52, 57, 60, 67],
  [52, 55, 58, 62],
  [53, 60, 64, 69],
  [53, 57, 62, 69],
  [53, 59, 62, 69],
  [55, 58, 61, 64],
]
// D minor. Offset, MIDI note, length, in sixteenths.
const hook = [
  [
    [2, 69, 2],
    [5, 72, 1],
    [7, 74, 4],
    [13, 77, 1],
    [15, 76, 2],
  ],
  [
    [3, 74, 2],
    [6, 69, 1],
    [8, 65, 3],
    [14, 69, 1],
  ],
  [
    [0, 72, 2],
    [3, 76, 3],
    [7, 79, 3],
    [11, 76, 1],
    [13, 72, 1],
  ],
  [
    [2, 67, 2],
    [6, 70, 2],
    [9, 69, 1],
    [11, 67, 3],
  ],
  [
    [2, 69, 2],
    [5, 72, 1],
    [7, 74, 2],
    [10, 81, 2],
    [14, 79, 1],
  ],
  [
    [0, 77, 4],
    [6, 74, 2],
    [9, 72, 1],
    [11, 69, 3],
  ],
  [
    [2, 71, 1],
    [4, 74, 1],
    [7, 77, 3],
    [11, 76, 1],
    [13, 74, 2],
  ],
  [
    [0, 73, 3],
    [5, 69, 1],
    [7, 67, 1],
    [10, 64, 1],
    [12, 67, 1],
    [14, 73, 2],
  ],
]
const bassLine = [
  [
    [0, 0, 2],
    [3, 12, 1],
    [5, 0, 2],
    [7, 7, 1],
    [9, 0, 2],
    [12, 12, 1],
    [14, 7, 1],
  ],
  [
    [0, 0, 3],
    [4, 7, 1],
    [6, 12, 2],
    [9, 0, 1],
    [11, 7, 2],
    [14, 12, 1],
    [15, 7, 1],
  ],
]
function instruments(ctx) {
  const cache = new Map()
  let seed = 2046
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  return (voice, midi) => {
    const key = voice + ':' + midi
    if (cache.has(key)) return cache.get(key)
    const rate = ctx.sampleRate,
      hz = 440 * 2 ** ((midi - 69) / 12)
    const duration = { kick: 0.32, hat: 0.21, clap: 0.23, sub: 0.48, chop: 0.53, vowel: 0.64, pluck: 0.42 }[
      voice
    ]
    const clip = ctx.createBuffer(1, Math.ceil(duration * rate), rate),
      out = clip.getChannelData(0)
    const { sin, exp, tanh } = Math
    let mem = 0,
      band = 0
    for (let j = 0; j < out.length; j++) {
      const t = j / rate,
        p = hz * t * tau,
        n = noise(),
        high = n - mem
      mem = n
      band += 0.29 * (n - band)
      let v = 0
      switch (voice) {
        case 'kick':
          v =
            tanh(1.8 * sin(tau * (50 * t + 2.71 * (1 - exp(-47 * t)) + 0.25 * (1 - exp(-360 * t))))) *
              exp(-11 * t) +
            high * 0.19 * exp(-360 * t)
          break
        case 'hat':
          v = (0.62 * high + 0.12 * sin(47645 * t) * sin(22740 * t)) * exp(-24 * t)
          break
        case 'clap':
          v =
            (band * 0.95 + n * 0.31) * (t < 0.027 ? exp(-200 * (t % 0.009)) : exp(-21 * (t - 0.027))) +
            0.12 * sin(1221 * t) * exp(-28 * t)
          break
        case 'sub': {
          const a = p + 0.4 * (1 - exp(-150 * t))
          v =
            tanh(
              1.65 * sin(a) +
                0.55 * sin(2 * a) +
                exp(-15 * t) * (0.49 * sin(3 * a) + 0.32 * sin(4 * a) + 0.21 * sin(6 * a)),
            ) * exp(-2.5 * t)
          break
        }
        case 'chop': {
          const a = p * 1.0038,
            b = p * 0.9961
          v =
            (0.42 * sin(a) +
              0.45 * sin(b) +
              exp(-4 * t) * (0.25 * sin(a * 2) + 0.17 * sin(b * 3) + 0.13 * sin(a * 4) + 0.11 * sin(b * 6))) *
            exp(-3.4 * t)
          break
        }
        case 'pluck':
          v = sin(p + exp(-32 * t) * 1.65 * sin(2 * p)) * 0.74 * exp(-11 * t)
          break
        case 'vowel': {
          const a = p - 0.84 * (1 - exp(-92 * t)) + 0.097 * sin(t * 34),
            wah = exp(-10 * t)
          v =
            (0.62 * sin(a) +
              0.27 * sin(2 * a) +
              0.13 * sin(3 * a) +
              0.24 * sin((midi < 72 ? 4 : 3) * a + 0.64 * sin(a)) * (1 - wah) +
              0.16 * sin(5 * a) * wah) *
            exp(-1.1 * t)
          break
        }
      }
      out[j] = v * Math.min(1, t * (voice === 'kick' ? 2200 : 550), (duration - t) * 95)
    }
    cache.set(key, clip)
    return clip
  }
}
export function score(ctx, output) {
  const sample = instruments(ctx)
  let mix,
    filter,
    next = 0,
    epoch = 0,
    playhead = 0,
    lastColor = -1
  function stop(reset = false) {
    if (mix) {
      const t = ctx.currentTime
      playhead = Math.max(0, t - epoch)
      mix.gain.cancelScheduledValues(t)
      mix.gain.setTargetAtTime(0, t, 0.006)
      // Every source is one-shot. Once the last scheduled tail ends this graph is collectible.
      mix = null
    }
    if (reset) playhead = 0
  }
  function tick(r) {
    const now = ctx.currentTime
    if (!mix) {
      mix = ctx.createGain()
      mix.connect(output)
      mix.gain.setValueAtTime(0.93, now)
      filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.Q.value = 1.9
      filter.connect(mix)
      lastColor = -1
      epoch = now + 0.023 - playhead
      next = Math.ceil(playhead / pulse)
    }
    if (now - epoch - next * pulse > 0.1) next = Math.ceil((now - epoch) / pulse)
    // Open the synth bus in the air, draw it back through the shoulder contact.
    let color = r.rollPhase >= 0 ? 1 : r.y > 0.6 ? 3 : r.release > 0.08 ? 4 : 2
    if (color !== lastColor) {
      filter.frequency.setTargetAtTime([0, 1150, 3100, 6100, 7900][color], now, 0.064)
      lastColor = color
    }
    while (epoch + next * pulse < now + 0.16) {
      const i = next++,
        step = i % 16,
        bar = Math.floor(i / 16) % 32,
        k = bar % 8
      const time = Math.max(now + 0.001, epoch + i * pulse + (step % 2 ? 0.009 : 0))
      const bridge = bar >= 16 && bar < 20,
        breakbeat = bridge || (bar % 8 === 7 && step >= 12)
      const melody = (bar >= 4 && bar < 16) || bar >= 20
      function play(inst, n, vol, len, pan = 0, offset = 0, bright = false) {
        const source = ctx.createBufferSource(),
          env = ctx.createGain(),
          start = time + offset
        source.buffer = sample(inst, n)
        const d = Math.min(len * pulse, source.buffer.duration)
        env.gain.setValueAtTime(vol, start)
        env.gain.setValueAtTime(vol, start + Math.max(0.002, d - 0.029))
        env.gain.linearRampToValueAtTime(0, start + d)
        const out = bright ? filter : mix
        source.connect(env)
        if (pan) {
          const p = ctx.createStereoPanner()
          p.pan.value = pan
          env.connect(p).connect(out)
        } else env.connect(out)
        source.start(start)
        source.stop(start + d + 0.001)
      }
      if (!breakbeat && step % 4 === 0) play('kick', 0, 0.235, 2.6)
      if (step % 8 === 4 && (!bridge || bar >= 18)) {
        play('clap', 0, 0.176, 1.8, -0.16)
        play('clap', 0, 0.087, 1.5, 0.39, 0.013)
      }
      if (step % 4 === 2 && !bridge) play('hat', 0, 0.067, 1.48, 0.28)
      if (step % 2 && bar % 16 >= 2) play('hat', 0, 0.022 + (step % 4 === 3 ? 0.01 : 0), 0.36, -0.48)
      if (bar % 8 === 7 && step >= 12)
        play('clap', 0, 0.038 + 0.021 * (step - 12), 0.74, (step - 13.5) * 0.34)
      if (!breakbeat)
        for (const [at, oct, len] of bassLine[bar % 2]) {
          if (step === at) play('sub', bass[k] + oct, step % 4 ? 0.134 : 0.095, len - 0.06, 0, 0.009)
        }
      if ((bridge ? [0, 6, 11] : bar % 2 ? [2, 6, 9, 14] : [2, 5, 10, 13]).includes(step)) {
        const vol = bridge ? 0.031 : bar < 2 ? 0.038 : 0.03
        keys[k].forEach((n, j) =>
          play(
            'chop',
            n,
            vol,
            bridge ? 4 : step % 4 === 2 ? 1.93 : 1.03,
            [-0.55, 0.34, -0.25, 0.59][j],
            j * 0.004,
            true,
          ),
        )
      }
      if (melody)
        for (const [at, n, len] of hook[k]) {
          if (at !== step) continue
          play('vowel', n, 0.075, len - 0.055, -0.08, 0, true)
          play('pluck', n, 0.031, 1.75, 0.58, pulse * 3, true)
          if (bar >= 24) play('pluck', n - 12, 0.041, 1.6, -0.56, 0.011, true)
        }
      if (bridge || (bar % 16 >= 8 && step % 4 === 3)) {
        const note = keys[k][(step + (step >> 2)) % 4]
        if (!bridge || step % 2 === 0) play('pluck', note + 12, 0.041, 2.41, step % 3 ? 0.48 : -0.57, 0, true)
      }
    }
  }
  return { tick, stop }
}
