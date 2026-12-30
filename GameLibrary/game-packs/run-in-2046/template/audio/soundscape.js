import { stride } from '../player/stride.js'
// Synthesised movement foley. A shared air bed changes filter and pitch with the route.
export function soundscape(ctx, output = ctx.destination) {
  let bus = ctx.createGain(),
    bed = ctx.createGain(),
    wind = ctx.createBiquadFilter()
  bus.gain.value = 0
  bed.gain.value = 0.0001
  bus.connect(output)
  let noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
    data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  let air = ctx.createBufferSource()
  air.loop = true
  air.buffer = noise
  air.connect(wind).connect(bed).connect(bus)
  wind.type = 'bandpass'
  wind.Q.value = 0.83
  wind.frequency.value = 520
  air.start()
  let foot = -1,
    last = '',
    wheel = -1,
    contact = -1
  function hit(hz, len, gain, pan = 0, delay = 0, Q = 1.35) {
    const when = ctx.currentTime + delay
    let src = ctx.createBufferSource(),
      eq = ctx.createBiquadFilter(),
      volume = ctx.createGain(),
      stereo = ctx.createStereoPanner()
    src.buffer = noise
    eq.type = 'bandpass'
    eq.frequency.value = hz
    eq.Q.value = Q
    volume.gain.setValueAtTime(gain, when)
    volume.gain.exponentialRampToValueAtTime(0.0001, when + len)
    stereo.pan.value = pan
    src.connect(eq).connect(volume).connect(stereo).connect(bus)
    src.start(when, Math.random())
    src.stop(when + len + 0.005)
  }
  function switchOn(active) {
    bus.gain.setTargetAtTime(active ? 0.89 : 0, ctx.currentTime, 0.018)
  }
  function move(r) {
    const a = r.act,
      t = ctx.currentTime,
      phase = Math.floor((r.s * 2) / stride)
    let glide = a === 'zip' || a === 'wall' || a === 'slide'
    wind.frequency.setTargetAtTime(
      (a === 'slide' ? 1650 : a === 'wall' ? 1180 : 380) + 112 * r.y + 100 * r.idx,
      t,
      0.055,
    )
    bed.gain.setTargetAtTime((glide ? 0.095 : 0.032) + r.y * 0.015, t, 0.072)
    const roll = r.rollPhase
    const hitPhase = roll < 0 ? -1 : roll < 0.27 ? 0 : roll < 0.47 ? 1 : roll < 0.75 ? 2 : 3
    if (hitPhase !== contact) {
      const pan = 0.29 * r.rollSide
      if (hitPhase === 0) {
        hit(163, 0.16, 0.59, pan)
        hit(1590, 0.071, 0.16, pan)
      }
      if (hitPhase === 1) hit(720, 0.139, 0.23, -pan)
      if (hitPhase === 2) {
        hit(255, 0.22, 0.47, -pan)
        hit(1370, 0.25, 0.14, pan, 0.02, 0.7)
      }
      if (hitPhase === 3) hit(440, 0.091, 0.35, pan)
      contact = hitPhase
    }
    if (roll < 0 && phase !== foot && (a === 'run' || a === 'wall') && !r.kick) {
      let pan = a === 'wall' ? r.side * 0.68 : phase % 2 ? 0.34 : -0.34
      hit(136 + r.idx * 41, 0.103, 0.51, pan, 0, 1)
      hit(2020 + r.idx * 640, 0.064, 0.104, pan, 0.009)
      if (r.idx === 1) hit(860, 0.19, 0.12, pan, 0.016, 5)
    }
    if (a !== last) {
      if (a === 'run' && last && roll < 0) hit(285, 0.2, 0.52)
      if (a === 'bar' || a === 'zip') {
        hit(1755, 0.26, 0.32, 0, 0, 5)
        hit(375, 0.13, 0.37)
      }
      if (a === 'slide' || a === 'jump' || a === 'spring') hit(880, 0.32, 0.159, r.tilt * 0.3)
    }
    if (a === 'zip' && wheel !== Math.floor(r.s * 1.53)) hit(2700, 0.085, 0.18, r.side * 0.41, 0, 3.8)
    wheel = Math.floor(r.s * 1.53)
    foot = phase
    last = a
  }
  return { move, switchOn }
}
